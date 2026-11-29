import * as THREE from 'three';
import { RACERS, RacerConfig, EngineClass } from '../data/racers';
import { TRACKS, TrackConfig } from '../data/tracks';
import { TrackSpline } from '../track/TrackSpline';
import { buildTrackScene, BuiltTrack } from '../track/TrackBuilder';
import {
  request3DTrackPreviews,
  stepPendingTrackPreview,
  getLoadedTrackPreviewCount,
  hasPendingTrackPreviews,
} from '../track/TrackPreviewStudio';
import { buildKartMesh, KartVisualRig } from '../entities/KartMesh';
import { warmupDriverTextures } from '../entities/DriverMesh';
import {
  seedPortraitPlaceholders,
  start3DRacerPortraits,
  stepPendingRacerPortrait,
  getLoaded3DPortraitCount,
} from '../entities/RacerPortraitStudio';
import { SpotlightStudio } from '../entities/SpotlightStudio';
import { ItemType } from '../data/items';
import { Kart } from '../entities/KartPhysics';
import { AIController } from '../entities/AIController';
import { ItemManager } from '../entities/ItemManager';
import { ParticleSystem } from '../effects/ParticleSystem';
import { SkidMarkSystem } from '../effects/SkidMarkSystem';
import { createEnvCubeTexture } from '../effects/WorldShaders';
import { ChaseCamera } from '../effects/ChaseCamera';
import { InputManager, ControlInput } from './InputManager';
import { AudioEngine } from './AudioEngine';
import { GameSettings, loadSettings } from './Settings';
import { GhostRecorder, GhostPlayer, loadGhost, saveGhostIfFaster } from './GhostRecorder';
import { disposeObjectTree } from '../utils/dispose';

const _ambientSpawnPos = new THREE.Vector3();
const _ambientSpawnVel = new THREE.Vector3();
const _tirePos = new THREE.Vector3();
const _tireVel = new THREE.Vector3();

export type RacePhase = 'DEMO' | 'COUNTDOWN' | 'RACING' | 'FINISHED' | 'PODIUM';

export interface RaceResultEntry {
  racer: RacerConfig;
  isPlayer: boolean;
  rank: number;
  finishTime: number;
  pointsAwarded: number;
}

export interface RaceSnapshot {
  phase: RacePhase;
  timeTrial: boolean;
  countdownText: string;
  rocketStartState: 'none' | 'wait' | 'ready' | 'early';
  announcement: string;
  raceTime: number;
  track: TrackConfig;
  spline: TrackSpline;
  player: Kart;
  karts: Kart[];
  lightningFlash: number;
  incomingThreat: 'blue' | 'red' | null;
  firstPlaceBurst: boolean;
  hasGhost: boolean;
  ghostPos: THREE.Vector3 | null;
  mowerPositions: THREE.Vector3[];
}

const GP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

export class GameEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly chaseCam: ChaseCamera;
  private readonly spotlight: SpotlightStudio;
  public readonly input: InputManager;
  public readonly audio: AudioEngine;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;

  private spline!: TrackSpline;
  private envCube: THREE.CubeTexture | null = null;
  private builtTrack: BuiltTrack | null = null;
  private itemManager: ItemManager | null = null;
  private particles: ParticleSystem | null = null;
  private skidMarks: SkidMarkSystem | null = null;
  private karts: Kart[] = [];
  private aiControllers: Map<number, AIController> = new Map();
  private playerKart!: Kart;
  private kartGroup = new THREE.Group();
  private podiumGroup: THREE.Group | null = null;
  private podiumRigs: KartVisualRig[] = [];
  private podiumCenter = new THREE.Vector3();

  // Time Trial Ghost Replay state
  private ghostRecorder = new GhostRecorder();
  private ghostPlayer: GhostPlayer | null = null;
  private ghostRig: KartVisualRig | null = null;
  private ghostPosTmp = new THREE.Vector3();

  // Game Settings & Dynamic Resolution Scaling
  private settings: GameSettings = loadSettings();
  private currentDpr = Math.min(window.devicePixelRatio || 1, 2);
  private maxDprCap = Math.min(window.devicePixelRatio || 1, 2);
  private smoothedFps = 60;
  private lowFpsAccum = 0;
  private highFpsAccum = 0;

  private phase: RacePhase = 'DEMO';
  private isTimeTrial = false;
  private raceTime = 0;
  private countdownTimer = 0;
  private lastCountdownStep = 4;
  private rocketStartWindowPressed = false;
  private rocketStartTooEarly = false;
  private announcement = '';
  private announcementTimer = 0;
  private finishDelayTimer = 0;
  private hitStopTimer = 0;
  private firstPlaceBurstTimer = 0;
  private prevPlayerRank = 8;
  private paused = false;
  private skidTick = 0;
  private lastPreviewedRacerId = '';
  private debugBrakeForced = false;

  private accum = 0;
  private lastFrameMs = 0;
  private animId = 0;

  private onHudUpdate: (snap: RaceSnapshot) => void;
  private onRaceComplete: (results: RaceResultEntry[], bestLap: number, totalTime: number) => void;
  private onPortraitReady?: (racer: RacerConfig) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: RaceSnapshot) => void,
    onRaceComplete: (results: RaceResultEntry[], bestLap: number, totalTime: number) => void,
    onPortraitReady?: (racer: RacerConfig) => void,
  ) {
    this.onHudUpdate = onHudUpdate;
    this.onRaceComplete = onRaceComplete;
    this.onPortraitReady = onPortraitReady;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.3, 1500);
    this.chaseCam = new ChaseCamera(this.camera);
    this.spotlight = new SpotlightStudio();
    this.input = new InputManager();
    this.audio = new AudioEngine();
    this.applySettings(this.settings);

    // 3-Point Nintendo-style Lighting: Sky/Ground Hemisphere + Crisp Shadow Sun + Cool Rim Backlight!
    this.hemiLight = new THREE.HemisphereLight(0xe0f5ff, 0x3b6e22, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7e6, 1.65);
    this.sunLight.position.set(55, 88, 42);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const d = 52;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Secondary rim backlight for crisp specular highlights on rounded karts, chrome & pipes!
    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.72);
    this.rimLight.position.set(-70, 55, -60);
    this.scene.add(this.rimLight);

    this.scene.add(this.kartGroup);

    window.addEventListener('resize', this.onResize);

    this.scene.background = new THREE.Color(0x38bdf8);

    // Non-blocking boot: seed placeholder silhouettes (<1ms) so Menus mount immediately,
    // then restore cached/progressive 3D portraits before spinning up the background demo!
    seedPortraitPlaceholders();
    start3DRacerPortraits((racer) => {
      this.onPortraitReady?.(racer);
    });

    const tryStartDemo = () => {
      if (this.phase !== 'DEMO' || this.builtTrack) return;
      if (getLoaded3DPortraitCount() < RACERS.length || this.spotlight.isActive() || hasPendingTrackPreviews()) {
        window.setTimeout(tryStartDemo, 600);
        return;
      }
      this.startDemoScene();
    };
    window.setTimeout(tryStartDemo, 4000);

    // Defer off-screen driver face texture upload so Title Screen paints immediately
    window.setTimeout(() => warmupDriverTextures(this.renderer), 5000);

    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  public getTrackPreviews(onReady?: (trackId: string, dataUrl: string) => void): Map<string, string> {
    return request3DTrackPreviews(onReady);
  }

  public attachSpotlight(canvas: HTMLCanvasElement, racer: RacerConfig, resetAngle = false) {
    this.spotlight.attach(canvas, racer, resetAngle);
  }

  public detachSpotlight() {
    this.spotlight.detach();
  }

  public setSpotlightDragging(dragging: boolean) {
    this.spotlight.setDragging(dragging);
  }

  public spinPreview(deltaYaw: number) {
    this.spotlight.addSpin(deltaYaw);
    if (this.phase === 'DEMO') {
      this.chaseCam.addPreviewSpin(deltaYaw);
    }
  }

  private onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public setPaused(p: boolean) {
    this.paused = p;
    this.audio.setPauseDuck(p);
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

  public applySettings(next: GameSettings) {
    this.settings = { ...next };
    const nativeDpr = window.devicePixelRatio || 1;
    this.maxDprCap =
      next.graphics === 'low'
        ? Math.min(nativeDpr, 1.0)
        : next.graphics === 'medium'
          ? Math.min(nativeDpr, 1.5)
          : Math.min(nativeDpr, 2.0);
    this.currentDpr = this.maxDprCap;
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.shadowMap.enabled = next.graphics !== 'low';
    this.audio.setMusicVolume(next.musicVolume);
    this.audio.setSfxVolume(next.sfxVolume);
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public previewRacer(racer: RacerConfig, playCheer = false) {
    const changed = this.lastPreviewedRacerId !== racer.id;
    this.lastPreviewedRacerId = racer.id;
    this.spotlight.setRacer(racer, false);
    if (playCheer && changed) {
      this.spotlight.triggerCheer();
      if (this.audio.isUnlocked()) {
        this.audio.playCharacterBark(racer.voicePitch, 'cheer');
      }
    }
    if (this.phase !== 'DEMO') return;
    const found = this.karts.find((k) => k.racer.id === racer.id);
    if (found) {
      this.playerKart = found;
      if (playCheer && changed) {
        found.trickTimer = 0.85;
      }
    }
  }

  private clearRaceEntities() {
    if (this.envCube) {
      this.envCube.dispose();
      this.envCube = null;
    }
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
    if (this.skidMarks) {
      this.skidMarks.dispose();
      this.skidMarks = null;
    }
    for (const r of this.podiumRigs) {
      r.root.parent?.remove(r.root);
      r.dispose();
    }
    this.podiumRigs = [];
    if (this.podiumGroup) {
      disposeObjectTree(this.podiumGroup);
      this.scene.remove(this.podiumGroup);
      this.podiumGroup = null;
    }
    if (this.ghostRig) {
      this.kartGroup.remove(this.ghostRig.root);
      this.ghostRig.dispose();
      this.ghostRig = null;
    }
    this.ghostPlayer = null;
    for (const k of this.karts) {
      this.kartGroup.remove(k.rig.root);
      k.rig.dispose();
    }
    while (this.kartGroup.children.length > 0) {
      this.kartGroup.remove(this.kartGroup.children[0]);
    }
    this.karts = [];
    this.aiControllers.clear();
  }

  public startDemoScene() {
    this.audio.setPauseDuck(false);
    this.audio.stopMusic();
    this.audio.updateEngine(0, false, false, false);
    this.isTimeTrial = false;
    this.chaseCam.resetPreviewSpin();
    this.setupTrackAndKarts(TRACKS[0], RACERS[0], 100, false, true);
    this.phase = 'DEMO';
    this.paused = false;
    this.raceTime = 0;
  }

  public startPodiumScene(top3: RacerConfig[]) {
    this.audio.setPauseDuck(false);
    this.audio.stopMusic();
    this.audio.updateEngine(0, false, false, false);
    this.audio.playFinish();
    this.clearRaceEntities();

    const track = TRACKS[0];
    this.hemiLight.color.setHex(track.ambientLight);
    this.hemiLight.groundColor.setHex(0x627864);
    this.hemiLight.intensity = 1.05;
    this.sunLight.color.setHex(0xfff9e6);
    this.sunLight.intensity = 1.65;
    this.rimLight.color.setHex(0xfde68a);
    this.rimLight.intensity = 0.85;

    const envCube = createEnvCubeTexture(track.id);
    this.envCube = envCube;
    this.spline = new TrackSpline(track);
    this.builtTrack = buildTrackScene(this.spline, this.scene, envCube);
    this.particles = new ParticleSystem(this.scene);

    // Build 3D stepped Mario Kart Award Ceremony Podium right near the start/finish gantry!
    const podium = new THREE.Group();
    const basePos = new THREE.Vector3(0, 0.06, -16);
    podium.position.copy(basePos);
    this.podiumCenter.copy(basePos);

    // Royal red carpet stage platform
    const carpetMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72, metalness: 0.06 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.65 });
    const stageBase = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.35, 9.2), carpetMat);
    stageBase.position.y = 0.175;
    stageBase.receiveShadow = true;
    const stageTrim = new THREE.Mesh(new THREE.BoxGeometry(17.9, 0.16, 9.6), trimMat);
    stageTrim.position.y = 0.08;
    podium.add(stageBase, stageTrim);

    const makeNumberTexture = (num: string, bg: string, fg: string) => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, 112, 112);
      ctx.fillStyle = fg;
      ctx.font = '900 84px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(num, 64, 68);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const specs = [
      { idx: 0, x: 0, h: 2.35, col: 0xfacc15, bg: '#ca8a04', num: '1' },
      { idx: 1, x: -4.9, h: 1.65, col: 0xcbd5e1, bg: '#475569', num: '2' },
      { idx: 2, x: 4.9, h: 1.15, col: 0xf97316, bg: '#b45309', num: '3' },
    ];

    for (const s of specs) {
      const racer = top3[s.idx] ?? RACERS[s.idx];
      const pedMat = new THREE.MeshStandardMaterial({ color: s.col, roughness: 0.32, metalness: 0.42 });
      const ped = new THREE.Mesh(new THREE.BoxGeometry(4.2, s.h, 4.4), pedMat);
      ped.position.set(s.x, 0.35 + s.h * 0.5, 0);
      ped.castShadow = true;
      ped.receiveShadow = true;
      podium.add(ped);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.16, 4.65), trimMat);
      cap.position.set(s.x, 0.35 + s.h + 0.05, 0);
      podium.add(cap);

      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(1.45, 1.45),
        new THREE.MeshBasicMaterial({ map: makeNumberTexture(s.num, s.bg, '#ffffff') }),
      );
      plaque.position.set(s.x, 0.35 + Math.max(0.75, s.h * 0.5), 2.23);
      podium.add(plaque);

      const rig = buildKartMesh(racer, false, s.idx + 1, envCube);
      rig.root.position.set(s.x, 0.35 + s.h + 0.14, 0.1);
      rig.root.rotation.y = s.idx === 1 ? 0.24 : s.idx === 2 ? -0.24 : 0;
      podium.add(rig.root);
      this.podiumRigs.push(rig);
    }

    this.podiumGroup = podium;
    this.scene.add(podium);

    this.sunLight.position.set(basePos.x + 35, basePos.y + 65, basePos.z + 42);
    this.sunLight.target.position.copy(basePos);
    this.sunLight.target.updateMatrixWorld();
    this.chaseCam.snapPodium(basePos);

    this.phase = 'PODIUM';
    this.paused = false;
    this.raceTime = 0;
  }

  public startRace(track: TrackConfig, playerRacer: RacerConfig, cc: EngineClass, timeTrial = false) {
    (document.activeElement as HTMLElement | null)?.blur();
    this.audio.unlock();
    this.audio.setPauseDuck(false);
    this.audio.stopMusic();
    this.isTimeTrial = timeTrial;
    this.setupTrackAndKarts(track, playerRacer, cc, timeTrial);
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

  private setupTrackAndKarts(
    track: TrackConfig,
    playerRacer: RacerConfig,
    cc: EngineClass,
    timeTrial: boolean,
    isDemo = false,
  ) {
    this.clearRaceEntities();

    // Sync 3-point lighting per track theme with natural realistic ground bounce
    this.hemiLight.color.setHex(track.ambientLight);
    this.hemiLight.groundColor.setHex(
      track.id === 'mario_circuit' || track.id === 'hoa_cul_de_sac'
        ? 0x5c7f5a
        : track.id === 'koopa_beach'
          ? 0xcbb892
          : track.id === 'bowsers_castle'
            ? 0x9a3412
            : 0x3b2f7a,
    );
    this.hemiLight.intensity = track.id === 'bowsers_castle' ? 1.2 : 0.96;
    this.sunLight.color.setHex(track.sunColor);
    this.sunLight.intensity = track.sunIntensity * 1.15;
    this.rimLight.color.setHex(
      track.id === 'bowsers_castle'
        ? 0xf97316
        : track.id === 'rainbow_road'
          ? 0xf472b6
          : 0xbae6fd,
    );
    this.rimLight.intensity = track.id === 'bowsers_castle' ? 0.95 : 0.72;

    const envCube = createEnvCubeTexture(track.id);
    this.envCube = envCube;
    this.spline = new TrackSpline(track);
    this.builtTrack = buildTrackScene(this.spline, this.scene, envCube);
    this.itemManager = new ItemManager(this.spline, this.scene, !timeTrial);
    this.particles = new ParticleSystem(this.scene);
    this.skidMarks = new SkidMarkSystem(this.scene, track.id === 'rainbow_road');

    this.ghostRecorder.reset();
    this.prevPlayerRank = timeTrial ? 1 : 7;
    this.firstPlaceBurstTimer = 0;
    this.hitStopTimer = 0;

    if (timeTrial) {
      const rig = buildKartMesh(playerRacer, false, 1, envCube);
      this.kartGroup.add(rig.root);
      const kart = new Kart(0, playerRacer, true, cc, rig);
      kart.placeAtStartGrid(this.spline, 0);
      kart.heldItem = { type: 'triple_mushroom', uses: 3 };
      this.karts.push(kart);
      this.playerKart = kart;
      this.aiControllers.set(kart.id, new AIController(0));

      // Spawn translucent cyan Hologram Ghost Kart of personal best Time Trial run!
      const savedGhost = loadGhost(track.id);
      if (savedGhost) {
        const ghostRacer = RACERS.find((r) => r.id === savedGhost.racerId) ?? playerRacer;
        const gRig = buildKartMesh(ghostRacer, false, 0, envCube);
        gRig.root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh && mesh.material) {
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => {
              const std = m as THREE.MeshStandardMaterial;
              std.transparent = true;
              std.opacity = 0.42;
              std.depthWrite = false;
              if ('emissive' in std && std.emissive) {
                std.emissive.setHex(0x38bdf8);
                std.emissiveIntensity = 0.45;
              }
            });
          }
        });
        gRig.root.position.copy(kart.position);
        gRig.root.rotation.y = kart.heading;
        this.kartGroup.add(gRig.root);
        this.ghostRig = gRig;
        this.ghostPlayer = new GhostPlayer(savedGhost);
      }
    } else {
      const others = RACERS.filter((r) => r.id !== playerRacer.id);
      const lineup: RacerConfig[] = [...others.slice(0, 6), playerRacer, others[6]];

      lineup.forEach((racer, idx) => {
        const isPlayer = racer.id === playerRacer.id;
        const rig = buildKartMesh(racer, !isPlayer, idx + 1, envCube);
        this.kartGroup.add(rig.root);
        const kart = new Kart(idx, racer, isPlayer, cc, rig);
        kart.placeAtStartGrid(this.spline, idx);
        this.karts.push(kart);
        if (isPlayer) {
          this.playerKart = kart;
        }
        this.aiControllers.set(kart.id, new AIController(idx));
      });
    }

    this.updateRankings();
    this.updateDynamicLights();
    this.chaseCam.reset(this.playerKart);

    if (!isDemo) {
      // Pre-compile all WebGL shader programs (including hidden FX) so zero shader-compile stutters happen mid-race!
      const pRig = this.playerKart.rig;
      pRig.sparkLeft.visible = true;
      pRig.flameLeft.visible = true;
      pRig.bulletBillGroup.visible = true;
      this.renderer.compile(this.scene, this.camera);
      pRig.sparkLeft.visible = false;
      pRig.flameLeft.visible = false;
      pRig.bulletBillGroup.visible = false;
    }
  }

  private updateDynamicLights() {
    if (!this.playerKart) return;
    const p = this.playerKart.position;
    this.sunLight.position.set(p.x + 55, p.y + 88, p.z + 42);
    this.sunLight.target.position.set(p.x, p.y, p.z);
    this.sunLight.target.updateMatrixWorld();
  }

  private emitAmbientWorldParticles() {
    if (!this.particles || !this.playerKart || !this.spline) return;
    if (Math.random() > 0.42) return;
    const theme = this.spline.config.id;
    const p = this.playerKart.position;
    const fwdX = Math.sin(this.playerKart.heading);
    const fwdZ = Math.cos(this.playerKart.heading);
    const rx = (Math.random() - 0.5) * 44;
    const rz = 6 + Math.random() * 44;
    _ambientSpawnPos.set(
      p.x + fwdX * rz - fwdZ * rx,
      p.y + 1.5 + Math.random() * 14,
      p.z + fwdZ * rz + fwdX * rx,
    );

    if (theme === 'bowsers_castle') {
      // Glowing volcanic embers drifting upward from the lava sea!
      const col = Math.random() > 0.35 ? 0xff7b00 : 0xfef08a;
      _ambientSpawnVel.set((Math.random() - 0.5) * 3, 2.8 + Math.random() * 3.5, (Math.random() - 0.5) * 3);
      this.particles.emit(
        _ambientSpawnPos,
        _ambientSpawnVel,
        col,
        0.55 + Math.random() * 0.45,
        1.6,
        -0.08,
      );
    } else if (theme === 'rainbow_road') {
      // Sparkling cosmic stardust floating past!
      const cols = [0xfef08a, 0x38bdf8, 0xf472b6, 0xffffff];
      _ambientSpawnVel.set((Math.random() - 0.5) * 2.5, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 2.5);
      this.particles.emit(
        _ambientSpawnPos,
        _ambientSpawnVel,
        cols[Math.floor(Math.random() * cols.length)],
        0.5 + Math.random() * 0.4,
        1.8,
        0.0,
      );
    } else if (theme === 'mario_circuit' || theme === 'hoa_cul_de_sac') {
      // Drifting sunlit cherry blossom petals / backyard dandelion seeds & golden pollen
      const col =
        theme === 'hoa_cul_de_sac'
          ? (Math.random() > 0.35 ? 0xffffff : 0xfef08a)
          : (Math.random() > 0.45 ? 0xfbcfe8 : 0xfef9c3);
      _ambientSpawnVel.set(1.8 + Math.random() * 2, -0.8 - Math.random() * 1.2, (Math.random() - 0.5) * 2);
      this.particles.emit(
        _ambientSpawnPos,
        _ambientSpawnVel,
        col,
        0.48 + Math.random() * 0.32,
        2.1,
        0.02,
      );
    } else {
      // Koopa Beach sunlit sea mist & golden sand shimmer
      _ambientSpawnVel.set(2.2, 0.5 + Math.random() * 1.2, (Math.random() - 0.5) * 2);
      this.particles.emit(
        _ambientSpawnPos,
        _ambientSpawnVel,
        0xe0f2fe,
        0.45 + Math.random() * 0.3,
        1.6,
        0.02,
      );
    }
  }

  private emitSurfaceTireSpray(
    kart: Kart,
    proj: { t: number; lateral: number; groundY: number; frame: { halfWidth: number } },
  ) {
    if (!this.particles || !kart.isGrounded || Math.abs(kart.speed) < 12) return;
    // Emit rich spray for player always, and selectively for nearby AI
    if (!kart.isPlayer && Math.random() > 0.32) return;

    const theme = this.spline.config.id;
    const isOffroad = Math.abs(proj.lateral) > proj.frame.halfWidth + 0.5;
    const isDrifting = kart.driftDir !== 0;
    const isBoosting = kart.boostTimer > 0 || kart.starTimer > 0;
    const inKoopaLagoon = theme === 'koopa_beach' && proj.t >= 0.43 && proj.t <= 0.59;

    const fwdX = Math.sin(kart.heading);
    const fwdZ = Math.cos(kart.heading);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const side = Math.random() < 0.5 ? -0.95 : 0.95;
    _tirePos.set(
      kart.position.x - fwdX * 1.25 + rightX * side,
      proj.groundY + 0.25,
      kart.position.z - fwdZ * 1.25 + rightZ * side,
    );

    if (inKoopaLagoon) {
      // Shimmering turquoise & frothy white shallow-water lagoon splash!
      if (Math.random() < (kart.isPlayer ? 0.85 : 0.45)) {
        const col = Math.random() < 0.45 ? 0xffffff : Math.random() < 0.5 ? 0x22d3ee : 0x38bdf8;
        _tireVel.set(
          -fwdX * 5 + rightX * side * (2.6 + Math.random() * 2.5),
          3.6 + Math.random() * 3.8,
          -fwdZ * 5 + rightZ * side * (2.6 + Math.random() * 2.5),
        );
        this.particles.emit(
          _tirePos,
          _tireVel,
          col,
          0.58 + Math.random() * 0.42,
          0.42,
          1.15,
        );
      }
      return;
    }

    if (theme === 'mario_circuit' || theme === 'hoa_cul_de_sac') {
      if (isOffroad && Math.random() < 0.65) {
        const col = Math.random() < 0.5 ? 0x4ade80 : 0x16a34a;
        _tireVel.set(-fwdX * 4 + (Math.random() - 0.5) * 4, 2.8 + Math.random() * 2.4, -fwdZ * 4 + (Math.random() - 0.5) * 4);
        this.particles.emit(
          _tirePos,
          _tireVel,
          col,
          0.48 + Math.random() * 0.28,
          0.38,
          1.1,
        );
      } else if (isDrifting && Math.random() < 0.52) {
        _tireVel.set(-fwdX * 2.5 + (Math.random() - 0.5) * 2.5, 1.4 + Math.random() * 1.2, -fwdZ * 2.5 + (Math.random() - 0.5) * 2.5);
        this.particles.emit(
          _tirePos,
          _tireVel,
          0xf1f5f9,
          0.62 + Math.random() * 0.35,
          0.34,
          0.15,
        );
      }
    } else if (theme === 'koopa_beach') {
      if ((isDrifting || isOffroad) && Math.random() < 0.62) {
        const col = Math.random() < 0.5 ? 0xfde68a : 0xd97706;
        _tireVel.set(-fwdX * 4 + (Math.random() - 0.5) * 3.5, 2.4 + Math.random() * 2.2, -fwdZ * 4 + (Math.random() - 0.5) * 3.5);
        this.particles.emit(
          _tirePos,
          _tireVel,
          col,
          0.55 + Math.random() * 0.3,
          0.36,
          0.95,
        );
      }
    } else if (theme === 'bowsers_castle') {
      if ((isDrifting || isBoosting) && Math.random() < 0.58) {
        const col = Math.random() < 0.55 ? 0xf97316 : 0xfef08a;
        _tireVel.set(-fwdX * 4 + (Math.random() - 0.5) * 4, 2.6 + Math.random() * 2.8, -fwdZ * 4 + (Math.random() - 0.5) * 4);
        this.particles.emit(
          _tirePos,
          _tireVel,
          col,
          0.5 + Math.random() * 0.32,
          0.35,
          0.25,
        );
      }
    } else if (theme === 'rainbow_road') {
      if ((isDrifting || isBoosting) && Math.random() < 0.68) {
        const rainbow = [0xf43f5e, 0xfacc15, 0x22c55e, 0x38bdf8, 0xc084fc];
        const col = rainbow[Math.floor((this.raceTime * 12 + Math.random() * 2) % rainbow.length)];
        _tireVel.set(-fwdX * 5 + (Math.random() - 0.5) * 3, 1.8 + Math.random() * 2.2, -fwdZ * 5 + (Math.random() - 0.5) * 3);
        this.particles.emit(
          _tirePos,
          _tireVel,
          col,
          0.56 + Math.random() * 0.3,
          0.42,
          0.08,
        );
      }
    }
  }

  private showAnnouncement(text: string, duration = 1.9) {
    this.announcement = text;
    this.announcementTimer = duration;
  }

  private lastCountdownText = '';

  private loop = (nowMs: number) => {
    this.animId = requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    // Dynamic Resolution Scaling during active races when FPS dips below 48
    if (this.phase === 'RACING' && !this.paused && this.settings.dynamicResolution) {
      const instFps = 1 / Math.max(0.004, rawDt);
      this.smoothedFps = this.smoothedFps * 0.92 + instFps * 0.08;
      if (this.smoothedFps < 48) {
        this.lowFpsAccum += rawDt;
        this.highFpsAccum = 0;
        if (this.lowFpsAccum > 1.5 && this.currentDpr > 0.75) {
          this.lowFpsAccum = 0;
          this.currentDpr = Math.max(0.75, Math.round((this.currentDpr - 0.15) * 100) / 100);
          this.renderer.setPixelRatio(this.currentDpr);
        }
      } else if (this.smoothedFps > 57) {
        this.highFpsAccum += rawDt;
        this.lowFpsAccum = 0;
        if (this.highFpsAccum > 3.0 && this.currentDpr < this.maxDprCap) {
          this.highFpsAccum = 0;
          this.currentDpr = Math.min(this.maxDprCap, Math.round((this.currentDpr + 0.15) * 100) / 100);
          this.renderer.setPixelRatio(this.currentDpr);
        }
      }
    }

    if (!this.paused) {
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      } else {
        const fixedDt = 1 / 60;
        this.accum += rawDt;
        let steps = 0;
        while (this.accum >= fixedDt && steps < 4) {
          this.stepSimulation(fixedDt);
          this.accum -= fixedDt;
          steps++;
        }
      }
      if (this.phase !== 'DEMO' && this.phase !== 'PODIUM') {
        this.emitHudSnapshot(this.lastCountdownText);
      }
    }

    const didPortrait = stepPendingRacerPortrait(this.renderer);
    const didTrack = !didPortrait && stepPendingTrackPreview(this.renderer);
    const spotlightActive = this.spotlight.isActive();
    if (spotlightActive) {
      this.spotlight.renderToTarget(this.renderer, rawDt);
    }

    if (this.phase === 'DEMO' && (didPortrait || didTrack || spotlightActive)) {
      this.renderer.setClearColor(0x38bdf8, 1);
      this.renderer.clear();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  private updateLakitu(step: number, isGo: boolean) {
    if (!this.builtTrack) return;
    const lakitu = this.builtTrack.lakitu;
    if (this.phase === 'COUNTDOWN') {
      lakitu.setVisible(true);
      const fwdX = Math.sin(this.playerKart.heading);
      const fwdZ = Math.cos(this.playerKart.heading);
      const rightX = -fwdZ;
      const rightZ = fwdX;
      lakitu.group.position.set(
        this.playerKart.position.x + fwdX * 8.2 + rightX * 4.4,
        this.playerKart.position.y + 5.7 + Math.sin(this.raceTime * 5) * 0.25,
        this.playerKart.position.z + fwdZ * 8.2 + rightZ * 4.4,
      );
      lakitu.group.rotation.y = this.playerKart.heading + Math.PI;
      lakitu.lights.forEach((mat, idx) => {
        if (isGo) {
          mat.emissive.setHex(0x22c55e);
          mat.emissiveIntensity = 2.6;
        } else {
          const lit = 3 - step >= idx;
          mat.emissive.setHex(lit ? 0xef4444 : 0x000000);
          mat.emissiveIntensity = lit ? 2.2 : 0;
        }
      });
    } else if (this.playerKart.towTimer > 0) {
      lakitu.setVisible(true);
      lakitu.group.position.set(
        this.playerKart.position.x,
        this.playerKart.position.y + 5.2,
        this.playerKart.position.z,
      );
      lakitu.group.rotation.y = this.playerKart.heading;
      lakitu.lights.forEach((mat) => {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      });
    } else {
      lakitu.setVisible(false);
    }
  }

  private stepSimulation(dt: number) {
    if (!this.builtTrack || !this.particles) return;

    this.raceTime += dt;

    // Live 3D Grand Prix Award Ceremony with distinct 1st/2nd/3rd celebration poses!
    if (this.phase === 'PODIUM') {
      this.builtTrack.updateVisuals(this.raceTime, dt);
      this.podiumRigs.forEach((rig, idx) => {
        const wave = Math.sin(this.raceTime * (idx === 0 ? 4.4 : 2.8) + idx * 1.4);
        rig.updateAnimation({
          dt,
          time: this.raceTime,
          speed: idx === 0 ? 12 : 5,
          steer: wave * (idx === 0 ? 0.55 : 0.28),
          driftDir: 0,
          driftTier: 0,
          isBoosting: idx === 0,
          isGrounded: true,
          starTimer: 0,
          shrinkTimer: 0,
          spinoutTimer: 0,
          squishTimer: 0,
          bulletTimer: 0,
          trickTimer: 0,
          slopePitch: 0,
          hitFlash: 0,
          isBraking: false,
          landingSquash: idx === 0 ? Math.max(0, Math.sin(this.raceTime * 6)) * 0.14 : 0,
        });
        // Celebratory arm-pump & joyful head bob while facing the podium camera!
        if (idx === 0) {
          rig.leftArm.rotation.x = -2.25 + Math.sin(this.raceTime * 8) * 0.38;
          rig.rightArm.rotation.x = -2.25 - Math.sin(this.raceTime * 8) * 0.38;
        } else if (idx === 1) {
          rig.rightArm.rotation.x = -2.1 + Math.sin(this.raceTime * 6) * 0.32;
        }
      });

      // Continuous festive confetti shower over the podium!
      if (Math.random() < 0.72) {
        const confettiColors = [0xfacc15, 0xef4444, 0x38bdf8, 0x22c55e, 0xf472b6, 0xa855f7];
        const col = confettiColors[Math.floor(Math.random() * confettiColors.length)];
        this.particles.emit(
          new THREE.Vector3(
            this.podiumCenter.x + (Math.random() - 0.5) * 16,
            this.podiumCenter.y + 10.5 + Math.random() * 4,
            this.podiumCenter.z + (Math.random() - 0.5) * 8,
          ),
          new THREE.Vector3((Math.random() - 0.5) * 3.2, -1.2 - Math.random() * 1.4, (Math.random() - 0.5) * 3.2),
          col,
          0.52 + Math.random() * 0.36,
          2.6,
          0.12,
        );
      }

      this.particles.update(dt);
      this.chaseCam.updatePodium(dt, this.podiumCenter, this.raceTime);
      return;
    }

    if (!this.itemManager) return;

    if (this.announcementTimer > 0) {
      this.announcementTimer = Math.max(0, this.announcementTimer - dt);
      if (this.announcementTimer === 0) this.announcement = '';
    }

    const playerInput = this.input.poll();
    if (this.debugBrakeForced) {
      playerInput.brake = true;
      playerInput.accelerate = false;
    }

    let countdownText = '';
    if (this.phase === 'COUNTDOWN') {
      this.countdownTimer -= dt;
      const step = Math.ceil(this.countdownTimer);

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

      this.builtTrack.startLights.forEach((mat, idx) => {
        const lit = 3 - step >= idx;
        mat.emissive.setHex(lit ? 0xef4444 : 0x000000);
        mat.emissiveIntensity = lit ? 2.2 : 0;
      });
      this.updateLakitu(step, false);

      countdownText = step <= 3 && step >= 1 ? String(step) : 'READY';

      if (playerInput.accelerate) {
        this.audio.updateEngine(0.55, false, false, true);
        if (Math.random() < 0.38) {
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
        this.audio.startMusic(this.spline.config.id, false);
        this.builtTrack.startLights.forEach((mat) => {
          mat.emissive.setHex(0x22c55e);
          mat.emissiveIntensity = 2.6;
        });
        this.updateLakitu(0, true);

        if (this.rocketStartWindowPressed) {
          this.playerKart.triggerBoost(1.5, 1.48);
          this.audio.playCharacterCheer(1.12);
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

      this.updateDynamicLights();
      this.builtTrack.updateVisuals(this.raceTime, dt);
      this.emitAmbientWorldParticles();
      this.particles.update(dt);
      const cdProg = Math.max(0, Math.min(1, 1 - this.countdownTimer / 3.6));
      this.chaseCam.update(dt, this.playerKart, false, false, this.raceTime, cdProg);
      this.lastCountdownText = countdownText;
      return;
    }
    this.lastCountdownText = '';

    const hazards = this.itemManager.getHazardPositions();
    for (const mw of this.builtTrack.mowers) {
      hazards.push(mw.position);
    }
    this.skidTick++;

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

      if (this.phase !== 'DEMO') {
        const itemEvs = this.itemManager.handleKartItemInput(kart, ctrl, this.karts, this.spline);
        this.handleItemEvents(itemEvs);
      }

      const proj = kart.step(dt, this.raceTime, ctrl, this.spline, this.builtTrack, speedMult, this.karts);

      // Stamp 3D tire drift skid marks onto the asphalt!
      if (this.skidMarks && kart.driftDir !== 0 && kart.isGrounded && this.skidTick % 2 === 0) {
        this.skidMarks.stampPair(kart.position, kart.heading, proj.groundY);
      }

      // Surface-specific tire spray (Koopa lagoon splashes, grass flecks, sand, lava embers, rainbow stardust!)
      this.emitSurfaceTireSpray(kart, proj);

      if (kart.spilledCoinsPending > 0) {
        this.builtTrack.spawnSpilledCoins(kart.position, proj.groundY, kart.spilledCoinsPending);
        kart.spilledCoinsPending = 0;
      }

      if (this.phase !== 'DEMO') {
        for (const ev of kart.events) {
          if (kart.isPlayer) {
            if (ev === 'boost') {
              this.audio.playBoost();
              this.particles.burst(kart.position, 0x38bdf8, 10, 9, 0.9);
            } else if (ev === 'hop') {
              this.audio.playHop();
            } else if (ev === 'trick') {
              this.audio.playTrick(kart.racer.voicePitch);
              this.particles.burst(kart.position, 0xfacc15, 14, 12, 1.0);
              this.showAnnouncement('TRICK BOOST!!', 1.1);
            } else if (ev === 'slipstream') {
              this.audio.playSlipstream();
              this.particles.burst(kart.position, 0xe0f2fe, 12, 10, 0.9);
              this.showAnnouncement('SLIPSTREAM BOOST!', 1.2);
            } else if (ev === 'drift_tier_1') {
              this.audio.playDriftTier(1);
            } else if (ev === 'drift_tier_2') {
              this.audio.playDriftTier(2);
              this.showAnnouncement('SUPER MINI-TURBO!', 0.95);
            } else if (ev === 'drift_tier_3') {
              this.audio.playDriftTier(3);
              this.audio.playCharacterBark(kart.racer.voicePitch, 'cheer');
              this.showAnnouncement('ULTRA MINI-TURBO!!', 1.15);
            } else if (ev === 'coin') {
              this.audio.playCoin();
              this.particles.burst(kart.position, 0xfacc15, 6, 8, 0.7);
            } else if (ev === 'hit') {
              this.audio.playHit();
              this.audio.playCharacterBark(kart.racer.voicePitch, 'hit');
              this.chaseCam.addShake(0.85, 0.35);
              this.hitStopTimer = Math.max(this.hitStopTimer, 0.05);
            } else if (ev === 'mower_hit') {
              this.showAnnouncement('CLIPPED BY ROGUE MOWER!', 1.45);
              this.particles.burst(kart.position, 0x4ade80, 14, 11, 0.95);
            } else if (ev === 'splash') {
              this.audio.playSplash();
              this.particles.burst(kart.position, 0x7dd3fc, 14, 10, 0.85);
            } else if (ev === 'squish') {
              this.audio.playSquish();
              this.audio.playCharacterBark(kart.racer.voicePitch, 'hit');
              this.chaseCam.addShake(1.1, 0.45);
              this.hitStopTimer = Math.max(this.hitStopTimer, 0.055);
              this.showAnnouncement('SQUISHED BY THWOMP!', 1.3);
            } else if (ev === 'lap') {
              this.audio.playLap(false);
              this.showAnnouncement(`LAP ${kart.lap} / ${this.spline.config.laps}`, 1.7);
            } else if (ev === 'final_lap') {
              this.audio.playLap(true);
              this.audio.setFinalLapMusic();
              this.showAnnouncement('FINAL LAP!!', 2.2);
            } else if (ev === 'finish') {
              this.audio.playFinish();
              if (kart.rank === 1 || this.isTimeTrial) {
                this.audio.playCharacterBark(kart.racer.voicePitch, 'win');
              }
              this.audio.stopMusic();
              this.phase = 'FINISHED';
              this.finishDelayTimer = 2.6;
              if (this.isTimeTrial) {
                const totalSec = kart.finishTime || this.raceTime;
                const beatGhost = saveGhostIfFaster(
                  this.spline.config.id,
                  kart.racer.id,
                  totalSec,
                  this.ghostRecorder.getSamples(),
                );
                this.showAnnouncement(beatGhost ? 'NEW GHOST RECORD!!' : 'TIME TRIAL FINISH!', 3.0);
              } else {
                this.showAnnouncement(`FINISH! #${kart.rank}`, 3.0);
              }
            } else if (ev === 'fall') {
              this.audio.playSlip();
              this.showAnnouncement('LAKITU RESCUE!', 1.3);
            }
          }
        }
      }

      if (kart.bulletTimer > 0 && Math.random() < 0.75) {
        const backX = kart.position.x - Math.sin(kart.heading) * 3.4;
        const backZ = kart.position.z - Math.cos(kart.heading) * 3.4;
        this.particles.emit(
          new THREE.Vector3(backX, kart.position.y + 1.3, backZ),
          new THREE.Vector3((Math.random() - 0.5) * 5, 2 + Math.random() * 3, (Math.random() - 0.5) * 5),
          Math.random() < 0.5 ? 0xf97316 : 0x475569,
          1.25,
          0.38,
        );
      } else if (kart.driftTier > 0 && kart.isGrounded && Math.random() < 0.65) {
        const col = kart.driftTier === 1 ? 0x38bdf8 : kart.driftTier === 2 ? 0xfb923c : 0xf0abfc;
        const backX = kart.position.x - Math.sin(kart.heading) * 1.6;
        const backZ = kart.position.z - Math.cos(kart.heading) * 1.6;
        this.particles.emit(
          new THREE.Vector3(backX, kart.position.y + 0.38, backZ),
          new THREE.Vector3((Math.random() - 0.5) * 6.5, 3.2 + Math.random() * 3.2, (Math.random() - 0.5) * 6.5),
          col,
          0.8 + kart.driftTier * 0.14,
          0.32,
        );
      } else if (kart.isDrafting && Math.random() < 0.45) {
        this.particles.emit(
          kart.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.0, (Math.random() - 0.5) * 2.2)),
          new THREE.Vector3(-Math.sin(kart.heading) * 14, 0.5, -Math.cos(kart.heading) * 14),
          0xe0f2fe,
          0.42,
          0.22,
        );
      }
    }

    // Record & replay Time Trial Ghost Kart
    if (this.isTimeTrial && this.phase === 'RACING' && this.playerKart) {
      this.ghostRecorder.record(this.raceTime, this.playerKart.position, this.playerKart.heading);
      if (this.ghostPlayer && this.ghostRig) {
        const gSample = this.ghostPlayer.sampleAt(this.raceTime, this.ghostPosTmp);
        this.ghostRig.root.visible = !gSample.done;
        this.ghostRig.root.position.copy(this.ghostPosTmp);
        this.ghostRig.root.rotation.y = gSample.heading;
        this.ghostRig.updateAnimation({
          dt,
          time: this.raceTime,
          speed: 35,
          steer: 0,
          driftDir: 0,
          driftTier: 0,
          isBoosting: false,
          isGrounded: true,
          starTimer: 0,
          shrinkTimer: 0,
          spinoutTimer: 0,
          squishTimer: 0,
          bulletTimer: 0,
          trickTimer: 0,
          slopePitch: 0,
          hitFlash: 0,
          isBraking: false,
        });
      }
    }

    // Kart-to-Kart collisions
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i];
        const b = this.karts[j];
        if (a.towTimer > 0 || b.towTimer > 0) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const distSq = dx * dx + dz * dz;
        const minDist = a.bulletTimer > 0 || b.bulletTimer > 0 ? 3.4 : 2.65;
        if (distSq < minDist * minDist && distSq > 0.0001 && Math.abs(a.position.y - b.position.y) < 2.4) {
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

          if (a.isInvincible() && !b.isInvincible()) {
            b.triggerSpinout(1.25, true);
            if (a.isPlayer || b.isPlayer) {
              this.audio.playHit();
              this.hitStopTimer = Math.max(this.hitStopTimer, 0.045);
            }
          } else if (b.isInvincible() && !a.isInvincible()) {
            a.triggerSpinout(1.25, true);
            if (a.isPlayer || b.isPlayer) {
              this.audio.playHit();
              this.hitStopTimer = Math.max(this.hitStopTimer, 0.045);
            }
          }
        }
      }
    }

    if (this.phase !== 'DEMO') {
      const itemEvents = this.itemManager.update(dt, this.raceTime, this.karts, this.spline);
      this.handleItemEvents(itemEvents);
    }

    this.updateRankings();

    // Big animated "1ST!" banner + celebratory bark on taking the lead!
    if (this.firstPlaceBurstTimer > 0) {
      this.firstPlaceBurstTimer = Math.max(0, this.firstPlaceBurstTimer - dt);
    }
    if (this.phase === 'RACING' && !this.isTimeTrial && this.playerKart) {
      if (this.prevPlayerRank > 1 && this.playerKart.rank === 1 && this.raceTime > 2.5) {
        this.firstPlaceBurstTimer = 1.65;
        this.audio.playCharacterBark(this.playerKart.racer.voicePitch, 'overtake');
      }
      this.prevPlayerRank = this.playerKart.rank;
    }

    this.updateLakitu(0, false);
    this.updateDynamicLights();
    this.builtTrack.updateVisuals(this.raceTime, dt);
    this.emitAmbientWorldParticles();
    this.particles.update(dt);

    if (this.phase === 'RACING') {
      this.audio.updateEngine(
        this.playerKart.speed / this.playerKart.tuning.maxSpeed,
        this.playerKart.driftDir !== 0,
        this.playerKart.boostTimer > 0 || this.playerKart.isInvincible(),
        true,
        this.playerKart.driftTier,
      );
      this.audio.setStarMusic(this.playerKart.starTimer > 0);
    } else {
      this.audio.updateEngine(0, false, false, false, 0);
    }

    this.chaseCam.update(
      dt,
      this.playerKart,
      this.phase === 'RACING' && playerInput.rearView,
      this.phase === 'DEMO' || this.phase === 'FINISHED',
      this.raceTime,
    );

    if (this.phase === 'FINISHED') {
      this.finishDelayTimer -= dt;
      if (this.finishDelayTimer <= 0) {
        this.finishDelayTimer = 9999;
        const results = this.buildFinalResults();
        this.onRaceComplete(results, this.playerKart.bestLapTime, this.playerKart.finishTime || this.raceTime);
      }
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
      } else if (ev.type === 'shield_block') {
        if (ev.position) this.particles.burst(ev.position, 0x38bdf8, 12, 12, 1.0);
        if (ev.isPlayer) {
          this.audio.playShieldBlock();
          this.showAnnouncement('SHELL BLOCKED!', 1.0);
        }
      } else if (ev.type === 'hit') {
        if (ev.position) this.particles.burst(ev.position, ev.color ?? 0xef4444, 16, 14, 1.2);
        if (ev.isPlayer) {
          this.audio.playHit();
          this.chaseCam.addShake(0.95, 0.35);
          this.hitStopTimer = Math.max(this.hitStopTimer, 0.052);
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
        this.hitStopTimer = Math.max(this.hitStopTimer, 0.058);
        this.showAnnouncement('💥 BLUE SHELL BLAST! 💥', 1.8);
      } else if (ev.type === 'bomb_explosion') {
        if (ev.position) this.particles.burst(ev.position, 0xf97316, 28, 18, 1.6);
        this.audio.playHit();
        if (ev.isPlayer) {
          this.chaseCam.addShake(1.15, 0.45);
          this.hitStopTimer = Math.max(this.hitStopTimer, 0.052);
        }
      } else if (ev.type === 'super_horn') {
        if (ev.position) this.particles.burst(ev.position, 0xfacc15, 22, 16, 1.3);
        if (ev.isPlayer) {
          this.audio.playSuperHorn();
          this.chaseCam.addShake(0.65, 0.28);
          this.showAnnouncement('📢 SUPER HORN BLAST!', 1.3);
        }
      } else if (ev.type === 'bullet_bill' && ev.isPlayer) {
        this.audio.playBulletBill();
        this.showAnnouncement('🚀 BULLET BILL!!', 1.8);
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
    const incomingThreat = this.itemManager?.getIncomingThreat(this.playerKart) ?? null;
    let rocketStartState: RaceSnapshot['rocketStartState'] = 'none';
    if (this.phase === 'COUNTDOWN') {
      if (this.rocketStartTooEarly) rocketStartState = 'early';
      else if (this.countdownTimer <= 1.85) rocketStartState = 'ready';
      else rocketStartState = 'wait';
    }

    const ghostPos =
      this.isTimeTrial && this.ghostRig && this.ghostRig.root.visible
        ? this.ghostRig.root.position
        : null;
    const mowerPositions = this.builtTrack ? this.builtTrack.mowers.map((m) => m.position) : [];

    this.onHudUpdate({
      phase: this.phase,
      timeTrial: this.isTimeTrial,
      countdownText,
      rocketStartState,
      announcement: this.announcement,
      raceTime: this.raceTime,
      track: this.spline.config,
      spline: this.spline,
      player: this.playerKart,
      karts: this.karts,
      lightningFlash: this.itemManager?.lightningFlash ?? 0,
      incomingThreat,
      firstPlaceBurst: this.firstPlaceBurstTimer > 0,
      hasGhost: Boolean(this.ghostPlayer),
      ghostPos,
      mowerPositions,
    });
  }

  // ==================== DEV / AUTOMATED TEST HOOKS ====================

  public debugSkipCountdown() {
    if (this.phase === 'COUNTDOWN') {
      this.countdownTimer = 0.01;
      this.phase = 'RACING';
      this.raceTime = 0;
      this.lastCountdownText = '';
      this.chaseCam.reset(this.playerKart);
    }
  }

  public debugTeleport(t: number, lateral = 0, speed?: number) {
    if (!this.spline || !this.playerKart) return;
    const normT = ((t % 1) + 1) % 1;
    const frame = this.spline.getFrameAtT(normT);
    this.playerKart.position.copy(frame.position).addScaledVector(frame.right, lateral);
    this.playerKart.heading = Math.atan2(frame.tangent.x, frame.tangent.z);
    this.playerKart.splineIndex = frame.index;
    this.playerKart.lastSafeIndex = frame.index;
    this.playerKart.trackT = normT;
    this.playerKart.lateral = lateral;
    if (speed !== undefined) {
      this.playerKart.speed = speed;
    }
    this.playerKart.syncMesh();
    this.chaseCam.reset(this.playerKart);
  }

  public debugGiveItem(type: ItemType, uses?: number, kartIndex?: number) {
    const target =
      kartIndex === undefined
        ? this.playerKart
        : this.karts[kartIndex];
    if (!target) return;
    const defaultUses = type.startsWith('triple_') ? 3 : 1;
    target.rouletteTimer = 0;
    target.pendingItem = null;
    target.heldItem = { type, uses: uses ?? defaultUses };
  }

  public debugForceBrake(active: boolean) {
    this.debugBrakeForced = active;
  }

  public debugTriggerBoost(duration = 2.0, strength = 1.45) {
    if (this.playerKart) {
      this.playerKart.triggerBoost(duration, strength, false);
    }
  }

  public debugSetupAIShieldTest() {
    if (!this.spline || !this.playerKart || this.karts.length < 2) return null;
    const aiKart = this.karts.find((k) => !k.isPlayer);
    if (!aiKart) return null;

    // Place player at t=0.05 and AI kart directly ahead at t=0.065 so AI is top-3 with rival right behind!
    this.debugTeleport(0.05, 0, 38);
    const aiFrame = this.spline.getFrameAtT(0.066);
    aiKart.position.copy(aiFrame.position);
    aiKart.heading = Math.atan2(aiFrame.tangent.x, aiFrame.tangent.z);
    aiKart.splineIndex = aiFrame.index;
    aiKart.trackT = 0.066;
    aiKart.lateral = 0;
    aiKart.speed = 38;
    aiKart.rank = 1;
    aiKart.rouletteTimer = 0;
    aiKart.heldItem = { type: 'green_shell', uses: 1 };
    aiKart.syncMesh();

    // Give player a red shell ready to fire at the AI's shield!
    this.playerKart.rouletteTimer = 0;
    this.playerKart.heldItem = { type: 'red_shell', uses: 1 };
    this.updateRankings();
    return { aiKartId: aiKart.id, aiName: aiKart.racer.name };
  }

  public debugGetState() {
    return {
      phase: this.phase,
      trackId: this.spline?.config.id ?? null,
      raceTime: this.raceTime,
      portraits3DLoaded: getLoaded3DPortraitCount(),
      trackPreviewsLoaded: getLoadedTrackPreviewCount(),
      loadedSfxCount: this.audio.getLoadedSfxCount(),
      mowerCount: this.builtTrack?.mowers.length ?? 0,
      sprinklerCount: this.builtTrack?.sprinklers.length ?? 0,
      spotlightActive: this.spotlight.isActive(),
      spotlightYaw: this.spotlight.getYaw(),
      player: this.playerKart
        ? {
            id: this.playerKart.id,
            racerId: this.playerKart.racer.id,
            t: this.playerKart.trackT,
            lateral: this.playerKart.lateral,
            speed: this.playerKart.speed,
            rank: this.playerKart.rank,
            boostTimer: this.playerKart.boostTimer,
            heldItem: this.playerKart.heldItem?.type ?? null,
            isTrailing: this.playerKart.isTrailing,
            debugBrakeForced: this.debugBrakeForced,
          }
        : null,
      aiShielding: this.karts
        .filter((k) => !k.isPlayer)
        .map((k) => ({
          id: k.id,
          name: k.racer.name,
          rank: k.rank,
          heldItem: k.heldItem?.type ?? null,
          isTrailing: k.isTrailing,
        })),
      projectileCount: this.itemManager?.projectiles.length ?? 0,
    };
  }

  public dispose() {
    cancelAnimationFrame(this.animId);
    window.removeEventListener('resize', this.onResize);
    this.spotlight.dispose();
    this.input.dispose();
    this.audio.stopMusic();
    this.clearRaceEntities();
    this.renderer.dispose();
  }
}
