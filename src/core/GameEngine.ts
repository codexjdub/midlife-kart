import * as THREE from 'three';
import { RACERS, RacerConfig } from '../data/racers';
import { TRACKS, TrackConfig } from '../data/tracks';
import { TrackSpline } from '../track/TrackSpline';
import { buildTrackScene, BuiltTrack } from '../track/TrackBuilder';
import { buildKartMesh } from '../entities/KartMesh';
import { Kart } from '../entities/KartPhysics';
import { AIController } from '../entities/AIController';
import { ItemManager } from '../entities/ItemManager';
import { ParticleSystem } from '../effects/ParticleSystem';
import { ChaseCamera } from '../effects/ChaseCamera';
import { InputManager, ControlInput } from './InputManager';
import { AudioEngine } from './AudioEngine';

export type RacePhase = 'DEMO' | 'COUNTDOWN' | 'RACING' | 'FINISHED';

export interface RaceResultEntry {
  racer: RacerConfig;
  isPlayer: boolean;
  rank: number;
  finishTime: number;
  pointsAwarded: number;
}

export interface RaceSnapshot {
  phase: RacePhase;
  countdownText: string;
  announcement: string;
  raceTime: number;
  track: TrackConfig;
  spline: TrackSpline;
  player: Kart;
  karts: Kart[];
  lightningFlash: number;
  blueShellWarning: boolean;
}

const GP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

export class GameEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly chaseCam: ChaseCamera;
  private readonly input: InputManager;
  public readonly audio: AudioEngine;

  private spline!: TrackSpline;
  private builtTrack: BuiltTrack | null = null;
  private itemManager: ItemManager | null = null;
  private particles: ParticleSystem | null = null;
  private karts: Kart[] = [];
  private aiControllers: Map<number, AIController> = new Map();
  private playerKart!: Kart;
  private kartGroup = new THREE.Group();

  private phase: RacePhase = 'DEMO';
  private raceTime = 0;
  private countdownTimer = 0;
  private lastCountdownStep = 4;
  private rocketStartWindowPressed = false;
  private rocketStartTooEarly = false;
  private announcement = '';
  private announcementTimer = 0;
  private finishDelayTimer = 0;
  private paused = false;

  private accum = 0;
  private lastFrameMs = 0;
  private animId = 0;

  private onHudUpdate: (snap: RaceSnapshot) => void;
  private onRaceComplete: (results: RaceResultEntry[], bestLap: number) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: RaceSnapshot) => void,
    onRaceComplete: (results: RaceResultEntry[], bestLap: number) => void,
  ) {
    this.onHudUpdate = onHudUpdate;
    this.onRaceComplete = onRaceComplete;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.3, 1400);
    this.chaseCam = new ChaseCamera(this.camera);
    this.input = new InputManager();
    this.audio = new AudioEngine();

    // Global lighting
    const hemi = new THREE.HemisphereLight(0xdff4ff, 0x3b6e22, 0.72);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7e6, 1.35);
    sun.position.set(160, 220, 120);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 700;
    const d = 260;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    this.scene.add(this.kartGroup);

    window.addEventListener('resize', this.onResize);
    this.startDemoScene();

    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private onResize = () => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  public setPaused(p: boolean) {
    this.paused = p;
    if (p) {
      this.audio.updateEngine(0, false, false, false);
    }
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getPhase(): RacePhase {
    return this.phase;
  }

  private clearRaceEntities() {
    if (this.builtTrack) {
      this.builtTrack.dispose();
      this.builtTrack = null;
    }
    if (this.itemManager) {
      this.itemManager.dispose();
      this.itemManager = null;
    }
    if (this.particles) {
      this.particles.dispose();
      this.particles = null;
    }
    while (this.kartGroup.children.length > 0) {
      this.kartGroup.remove(this.kartGroup.children[0]);
    }
    this.karts = [];
    this.aiControllers.clear();
  }

  public startDemoScene() {
    this.audio.stopMusic();
    this.audio.updateEngine(0, false, false, false);
    this.setupTrackAndKarts(TRACKS[0], RACERS[0], 100);
    this.phase = 'DEMO';
    this.paused = false;
    this.raceTime = 0;
  }

  public startRace(track: TrackConfig, playerRacer: RacerConfig, cc: 50 | 100 | 150) {
    this.audio.unlock();
    this.audio.stopMusic();
    this.setupTrackAndKarts(track, playerRacer, cc);
    this.phase = 'COUNTDOWN';
    this.paused = false;
    this.raceTime = 0;
    this.countdownTimer = 3.6;
    this.lastCountdownStep = 4;
    this.rocketStartWindowPressed = false;
    this.rocketStartTooEarly = false;
    this.announcement = '';
    this.announcementTimer = 0;
    this.finishDelayTimer = 0;
    this.chaseCam.reset(this.playerKart);
  }

  private setupTrackAndKarts(track: TrackConfig, playerRacer: RacerConfig, cc: 50 | 100 | 150) {
    this.clearRaceEntities();

    this.spline = new TrackSpline(track);
    this.builtTrack = buildTrackScene(this.spline, this.scene);
    this.itemManager = new ItemManager(this.spline, this.scene);
    this.particles = new ParticleSystem(this.scene);

    // Order roster: 7 AI racers + player starting at grid position 8 (classic Mario Kart!) or 6th for quick action
    const others = RACERS.filter((r) => r.id !== playerRacer.id);
    const lineup: RacerConfig[] = [...others.slice(0, 6), playerRacer, others[6]];

    lineup.forEach((racer, idx) => {
      const isPlayer = racer.id === playerRacer.id;
      const rig = buildKartMesh(racer, !isPlayer);
      this.kartGroup.add(rig.root);
      const kart = new Kart(idx, racer, isPlayer, cc, rig);
      kart.placeAtStartGrid(this.spline, idx);
      this.karts.push(kart);
      if (isPlayer) {
        this.playerKart = kart;
      }
      // Give every kart an AI controller (also drives player in DEMO / post-finish cruise!)
      this.aiControllers.set(kart.id, new AIController(idx));
    });

    this.updateRankings();
    this.chaseCam.reset(this.playerKart);
  }

  private showAnnouncement(text: string, duration = 1.9) {
    this.announcement = text;
    this.announcementTimer = duration;
  }

  private loop = (nowMs: number) => {
    this.animId = requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (!this.paused) {
      const fixedDt = 1 / 60;
      this.accum += rawDt;
      let steps = 0;
      while (this.accum >= fixedDt && steps < 4) {
        this.stepSimulation(fixedDt);
        this.accum -= fixedDt;
        steps++;
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  private stepSimulation(dt: number) {
    if (!this.builtTrack || !this.itemManager || !this.particles) return;

    this.raceTime += dt;
    if (this.announcementTimer > 0) {
      this.announcementTimer = Math.max(0, this.announcementTimer - dt);
      if (this.announcementTimer === 0) this.announcement = '';
    }

    const playerInput = this.input.poll();

    // Update gantry countdown lights & phase transitions
    let countdownText = '';
    if (this.phase === 'COUNTDOWN') {
      this.countdownTimer -= dt;
      const step = Math.ceil(this.countdownTimer);

      // Rocket Start timing detection (hold gas after "2" appears!)
      if (this.countdownTimer > 1.85 && playerInput.accelerate) {
        this.rocketStartTooEarly = true;
      } else if (this.countdownTimer <= 1.85 && this.countdownTimer > 0.05) {
        if (playerInput.accelerate && !this.rocketStartTooEarly) {
          this.rocketStartWindowPressed = true;
        } else if (!playerInput.accelerate) {
          this.rocketStartTooEarly = false;
        }
      }

      if (step !== this.lastCountdownStep && step >= 1 && step <= 3) {
        this.lastCountdownStep = step;
        this.audio.playCountdown(false);
      }

      // Light up gantry bulbs
      this.builtTrack.startLights.forEach((mat, idx) => {
        const lit = 3 - step >= idx;
        mat.emissive.setHex(lit ? 0xef4444 : 0x000000);
        mat.emissiveIntensity = lit ? 1.8 : 0;
      });

      countdownText = step <= 3 && step >= 1 ? String(step) : 'READY';

      // Revving animation during countdown
      if (playerInput.accelerate) {
        this.audio.updateEngine(0.55, false, false, true);
        if (Math.random() < 0.35) {
          this.particles.emit(
            this.playerKart.position.clone().add(new THREE.Vector3(0, 0.7, 0)),
            new THREE.Vector3((Math.random() - 0.5) * 4, 2, (Math.random() - 0.5) * 4),
            this.rocketStartTooEarly ? 0x334155 : 0xfacc15,
            0.7,
            0.35,
          );
        }
      } else {
        this.audio.updateEngine(0.1, false, false, true);
      }

      if (this.countdownTimer <= 0) {
        this.phase = 'RACING';
        this.raceTime = 0;
        this.audio.playCountdown(true);
        this.audio.startMusic(false);
        this.builtTrack.startLights.forEach((mat) => {
          mat.emissive.setHex(0x22c55e);
          mat.emissiveIntensity = 2.2;
        });

        if (this.rocketStartWindowPressed) {
          this.playerKart.triggerBoost(1.45, 1.48);
          this.showAnnouncement('ROCKET START!!', 1.7);
          this.particles.burst(this.playerKart.position, 0xf97316, 18, 12, 1.1);
        } else if (this.rocketStartTooEarly) {
          this.playerKart.stallTimer = 1.15;
          this.audio.playHit();
          this.showAnnouncement('ENGINE STALL!', 1.5);
        } else {
          this.showAnnouncement('GO!!', 1.1);
        }
      }

      this.builtTrack.updateVisuals(this.raceTime, dt);
      this.particles.update(dt);
      this.chaseCam.update(dt, this.playerKart, false, false, this.raceTime);
      this.emitHudSnapshot(countdownText);
      return;
    }

    // Active racing or background demo
    const hazards = this.itemManager.getHazardPositions();

    for (const kart of this.karts) {
      let ctrl: ControlInput;
      let speedMult = 1.0;

      if (kart.isPlayer && this.phase === 'RACING' && !kart.finished) {
        ctrl = playerInput;
      } else {
        const ai = this.aiControllers.get(kart.id)!;
        const res = ai.computeInput(dt, kart, this.playerKart, this.karts, hazards, this.spline);
        ctrl = res.input;
        speedMult = this.phase === 'DEMO' ? 0.85 : res.rubberBandMult;
      }

      // Item activation
      if (ctrl.useItemPressed && this.phase !== 'DEMO') {
        const itemEvs = this.itemManager.useItem(kart, this.karts, this.spline);
        this.handleItemEvents(itemEvs);
      }

      kart.step(dt, this.raceTime, ctrl, this.spline, this.builtTrack, speedMult);

      // Process physics events for audio & particles
      if (this.phase !== 'DEMO') {
        for (const ev of kart.events) {
          if (kart.isPlayer) {
            if (ev === 'boost') {
              this.audio.playBoost();
              this.particles.burst(kart.position, 0x38bdf8, 10, 9, 0.9);
            } else if (ev === 'hop') {
              this.audio.playHop();
            } else if (ev === 'coin') {
              this.audio.playCoin();
              this.particles.burst(kart.position, 0xfacc15, 6, 8, 0.7);
            } else if (ev === 'hit') {
              this.audio.playHit();
              this.chaseCam.addShake(0.85, 0.35);
            } else if (ev === 'lap') {
              this.audio.playLap(false);
              this.showAnnouncement(`LAP ${kart.lap} / ${this.spline.config.laps}`, 1.7);
            } else if (ev === 'final_lap') {
              this.audio.playLap(true);
              this.audio.setFinalLapMusic();
              this.showAnnouncement('FINAL LAP!!', 2.2);
            } else if (ev === 'finish') {
              this.audio.playFinish();
              this.audio.stopMusic();
              this.phase = 'FINISHED';
              this.finishDelayTimer = 2.6;
              this.showAnnouncement(`FINISH! #${kart.rank}`, 3.0);
            } else if (ev === 'fall') {
              this.audio.playSlip();
              this.showAnnouncement('LAKITU RESCUE!', 1.3);
            }
          }
        }
      }

      // Emit drift sparks & off-road dust particles
      if (kart.driftTier > 0 && kart.isGrounded && Math.random() < 0.45) {
        const col = kart.driftTier === 1 ? 0x38bdf8 : kart.driftTier === 2 ? 0xf97316 : 0xf472b6;
        const backX = kart.position.x - Math.sin(kart.heading) * 1.6;
        const backZ = kart.position.z - Math.cos(kart.heading) * 1.6;
        this.particles.emit(
          new THREE.Vector3(backX, kart.position.y + 0.35, backZ),
          new THREE.Vector3((Math.random() - 0.5) * 6, 3 + Math.random() * 3, (Math.random() - 0.5) * 6),
          col,
          0.65,
          0.28,
        );
      }
    }

    // Kart-to-Kart collisions (weighted by character weight class + Star knockback!)
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i];
        const b = this.karts[j];
        if (a.towTimer > 0 || b.towTimer > 0) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const distSq = dx * dx + dz * dz;
        const minDist = 2.65;
        if (distSq < minDist * minDist && distSq > 0.0001 && Math.abs(a.position.y - b.position.y) < 2.2) {
          const dist = Math.sqrt(distSq);
          const overlap = minDist - dist;
          const nx = dx / dist;
          const nz = dz / dist;
          const totalW = a.tuning.weight + b.tuning.weight;
          const pushA = overlap * (b.tuning.weight / totalW);
          const pushB = overlap * (a.tuning.weight / totalW);

          a.position.x -= nx * pushA;
          a.position.z -= nz * pushA;
          b.position.x += nx * pushB;
          b.position.z += nz * pushB;

          if (a.starTimer > 0 && b.starTimer <= 0) {
            b.triggerSpinout(1.2, true);
            if (a.isPlayer || b.isPlayer) this.audio.playHit();
          } else if (b.starTimer > 0 && a.starTimer <= 0) {
            a.triggerSpinout(1.2, true);
            if (a.isPlayer || b.isPlayer) this.audio.playHit();
          }
        }
      }
    }

    // Update items & projectiles
    if (this.phase !== 'DEMO') {
      const itemEvents = this.itemManager.update(dt, this.raceTime, this.karts, this.spline);
      this.handleItemEvents(itemEvents);
    }

    this.updateRankings();
    this.builtTrack.updateVisuals(this.raceTime, dt);
    this.particles.update(dt);

    // Engine & Star music audio sync
    if (this.phase === 'RACING') {
      this.audio.updateEngine(
        this.playerKart.speed / this.playerKart.tuning.maxSpeed,
        this.playerKart.driftDir !== 0,
        this.playerKart.boostTimer > 0 || this.playerKart.starTimer > 0,
        true,
      );
      this.audio.setStarMusic(this.playerKart.starTimer > 0);
    } else {
      this.audio.updateEngine(0, false, false, false);
    }

    // Camera update
    this.chaseCam.update(
      dt,
      this.playerKart,
      this.phase === 'RACING' && playerInput.rearView,
      this.phase === 'DEMO' || this.phase === 'FINISHED',
      this.raceTime,
    );

    // Handle post-finish transition to Results screen
    if (this.phase === 'FINISHED') {
      this.finishDelayTimer -= dt;
      if (this.finishDelayTimer <= 0) {
        this.finishDelayTimer = 9999; // trigger once
        const results = this.buildFinalResults();
        this.onRaceComplete(results, this.playerKart.bestLapTime);
      }
    }

    if (this.phase !== 'DEMO') {
      this.emitHudSnapshot('');
    }
  }

  private handleItemEvents(events: ReturnType<ItemManager['update']>) {
    if (!this.particles) return;
    for (const ev of events) {
      if (ev.type === 'pickup' && ev.position) {
        this.particles.burst(ev.position, 0xfacc15, 10, 10, 0.9);
        if (ev.isPlayer) this.audio.playCoin();
      } else if (ev.type === 'roulette_tick' && ev.isPlayer) {
        this.audio.playItemTick();
      } else if (ev.type === 'roulette_done' && ev.isPlayer) {
        this.audio.playItemReady();
      } else if (ev.type === 'shell_throw' && ev.isPlayer) {
        this.audio.playShellThrow();
      } else if (ev.type === 'banana_drop' && ev.isPlayer) {
        this.audio.playHop();
      } else if (ev.type === 'hit') {
        if (ev.position) this.particles.burst(ev.position, ev.color ?? 0xef4444, 16, 14, 1.2);
        if (ev.isPlayer) {
          this.audio.playHit();
          this.chaseCam.addShake(0.95, 0.35);
        }
      } else if (ev.type === 'slip') {
        if (ev.position) this.particles.burst(ev.position, 0xfacc15, 12, 10, 1.0);
        if (ev.isPlayer) {
          this.audio.playSlip();
          this.chaseCam.addShake(0.5, 0.25);
        }
      } else if (ev.type === 'lightning') {
        this.audio.playLightning();
        this.chaseCam.addShake(1.2, 0.5);
        this.showAnnouncement('⚡ LIGHTNING STRIKE! ⚡', 1.8);
      } else if (ev.type === 'blue_explosion') {
        if (ev.position) this.particles.burst(ev.position, 0x3b82f6, 36, 22, 1.9);
        this.audio.playHit();
        this.chaseCam.addShake(1.5, 0.55);
        this.showAnnouncement('💥 BLUE SHELL BLAST! 💥', 1.8);
      } else if (ev.type === 'star' && ev.isPlayer) {
        this.audio.playBoost();
        this.showAnnouncement('⭐ STAR POWER! ⭐', 1.6);
      } else if (ev.type === 'blooper' && this.playerKart.blooperTimer > 0) {
        this.audio.playSlip();
      }
    }
  }

  private updateRankings() {
    const sorted = [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.getProgressScore() - a.getProgressScore();
    });
    sorted.forEach((k, idx) => {
      k.rank = idx + 1;
    });
  }

  private buildFinalResults(): RaceResultEntry[] {
    const sorted = [...this.karts].sort((a, b) => a.rank - b.rank);
    const playerTime = this.playerKart.finishTime || this.raceTime;
    return sorted.map((k, idx) => {
      const estTime = k.finished
        ? k.finishTime
        : playerTime + Math.max(0.4, (this.playerKart.getProgressScore() - k.getProgressScore()) * 22);
      return {
        racer: k.racer,
        isPlayer: k.isPlayer,
        rank: idx + 1,
        finishTime: estTime,
        pointsAwarded: GP_POINTS[idx] ?? 1,
      };
    });
  }

  private emitHudSnapshot(countdownText: string) {
    const blueShellWarning =
      this.playerKart.rank === 1 &&
      Boolean(this.itemManager?.projectiles.some((p) => p.type === 'blue_shell'));

    this.onHudUpdate({
      phase: this.phase,
      countdownText,
      announcement: this.announcement,
      raceTime: this.raceTime,
      track: this.spline.config,
      spline: this.spline,
      player: this.playerKart,
      karts: this.karts,
      lightningFlash: this.itemManager?.lightningFlash ?? 0,
      blueShellWarning,
    });
  }

  public dispose() {
    cancelAnimationFrame(this.animId);
    window.removeEventListener('resize', this.onResize);
    this.input.dispose();
    this.audio.stopMusic();
    this.clearRaceEntities();
    this.renderer.dispose();
  }
}
