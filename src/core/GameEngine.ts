import * as THREE from 'three';
import { RACERS, RacerConfig, EngineClass, getRacerPhysics } from '../data/racers';
import { TRACKS, TrackConfig, mirrorTrackConfig } from '../data/tracks';
import { DEFAULT_LOADOUT, GarageLoadout, getCombinedStats, loadGarageLoadout } from '../data/garage';
import { TrackSpline } from '../track/TrackSpline';
import { buildTrackScene, BuiltTrack, buildBattleArena, BuiltBattleArena } from '../track/TrackBuilder';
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
import { Kart, RacePhysicsModifiers } from '../entities/KartPhysics';
import { AIController, getRivalTrashTalk } from '../entities/AIController';
import { ItemManager } from '../entities/ItemManager';
import { UltimateFxManager, getUltimateMeta } from '../entities/UltimateSystem';
import {
  ActiveChaosState,
  ChaosMutatorId,
  createInitialChaosState,
  getChaosMutatorById,
  rollNextChaosMutator,
} from './ChaosMutator';
import { captureFinishPolaroid, PolaroidPhotoData } from '../effects/PhotoFinish';
import { CHYRON_QUIPS } from '../ui/BroadcastChyron';
import { ParticleSystem } from '../effects/ParticleSystem';
import { SkidMarkSystem } from '../effects/SkidMarkSystem';
import { createEnvCubeTexture } from '../effects/WorldShaders';
import { ChaseCamera } from '../effects/ChaseCamera';
import { PostFXPipeline } from '../effects/PostFX';
import { InputManager, ControlInput, ResolvedGlyphStyle } from './InputManager';
import { AudioEngine } from './AudioEngine';
import { GameSettings, RaceWeather, loadSettings } from './Settings';
import { GhostRecorder, GhostPlayer, loadGhost, saveGhostIfFaster } from './GhostRecorder';
import { ReplayRecorder, ReplayKartPose } from './ReplayRecorder';
import { disposeObjectTree } from '../utils/dispose';

const _ambientSpawnPos = new THREE.Vector3();
const _ambientSpawnVel = new THREE.Vector3();
const _tirePos = new THREE.Vector3();
const _tireVel = new THREE.Vector3();
const _fxPos = new THREE.Vector3();
const _fxVel = new THREE.Vector3();

export type RacePhase = 'DEMO' | 'COUNTDOWN' | 'RACING' | 'FINISHED' | 'PODIUM';
export type PhotoFilter = 'none' | 'vhs' | 'golden' | 'noir';

export interface StartRaceOptions {
  coPilot?: RacerConfig | null;
  chaosMode?: boolean;
  loadout?: GarageLoadout;
  weather?: RaceWeather;
  mirrorMode?: boolean;
  splitScreen?: boolean;
  player2Racer?: RacerConfig | null;
  battleMode?: boolean;
}

export interface BroadcastPayload {
  tag: string;
  text: string;
  color?: string;
  priority?: number;
  speak?: boolean;
}

export interface TrashTalkBubble {
  racerName: string;
  racerColor: string;
  text: string;
  timer: number;
}

export interface RaceResultEntry {
  racer: RacerConfig;
  coPilot?: RacerConfig | null;
  isPlayer: boolean;
  isPlayer2?: boolean;
  rank: number;
  finishTime: number;
  pointsAwarded: number;
  battleScore?: number;
  balloonsLeft?: number;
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
  player2?: Kart | null;
  splitScreen?: boolean;
  battleMode?: boolean;
  battleTimer?: number;
  battleBalloons?: Record<string, number>;
  battleScores?: Record<string, number>;
  trashTalk?: TrashTalkBubble | null;
  weather?: RaceWeather;
  mirrorMode?: boolean;
  photoMode?: boolean;
  replayActive?: boolean;
  karts: Kart[];
  lightningFlash: number;
  incomingThreat: 'blue' | 'red' | null;
  firstPlaceBurst: boolean;
  hasGhost: boolean;
  ghostPos: THREE.Vector3 | null;
  mowerPositions: THREE.Vector3[];
  mutationActive: boolean;
  mutationTitle: string;
  mutationSubtitle: string;
  mutationColor: string;
  mutationVehiclePositions: THREE.Vector3[];
  chaosState: ActiveChaosState;
  photoFinishFlash: number;
  photoFinishActive: boolean;
  allowUltimates: boolean;
  gamepadConnected?: boolean;
  gamepadGlyphStyle?: ResolvedGlyphStyle;
}

const GP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

export class GameEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly chaseCam: ChaseCamera;
  private readonly camera2: THREE.PerspectiveCamera;
  private readonly chaseCam2: ChaseCamera;
  private readonly postFx: PostFXPipeline;
  private readonly spotlight: SpotlightStudio;
  public readonly input: InputManager;
  public readonly audio: AudioEngine;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;

  private spline!: TrackSpline;
  private envCube: THREE.CubeTexture | null = null;
  private builtTrack: BuiltTrack | null = null;
  private battleArena: BuiltBattleArena | null = null;
  private battleItemBoxes: { pos: THREE.Vector3; mesh: THREE.Mesh; active: boolean; respawn: number }[] = [];
  private battleBalloons = new Map<number, number>();
  private battleScores = new Map<number, number>();
  private battleTimer = 90;
  private battleHitCooldown = new Map<number, number>();
  private rainLines: THREE.LineSegments | null = null;
  private rainGroup: THREE.Group | null = null;

  private itemManager: ItemManager | null = null;
  private ultimateFx: UltimateFxManager | null = null;
  private particles: ParticleSystem | null = null;
  private skidMarks: SkidMarkSystem | null = null;
  private karts: Kart[] = [];
  private aiControllers: Map<number, AIController> = new Map();
  private playerKart!: Kart;
  private player2Kart: Kart | null = null;
  private playerCoPilot: RacerConfig | null = null;
  private kartGroup = new THREE.Group();
  private podiumGroup: THREE.Group | null = null;
  private podiumRigs: KartVisualRig[] = [];
  private podiumCenter = new THREE.Vector3();

  // v5.0 Modes, Weather, Mirror, Garage, Replay, Photo Mode, Trash-Talk & Awards
  private isSplitScreen = false;
  private isBattleMode = false;
  private isMirrorMode = false;
  private currentWeather: RaceWeather = 'clear';
  private playerLoadout: GarageLoadout = loadGarageLoadout();
  private trashTalk: TrashTalkBubble | null = null;
  private hornCooldownP1 = 0;
  private hornCooldownP2 = 0;

  private replayRecorder = new ReplayRecorder(8);
  private replayActive = false;
  private replayElapsed = 0;
  private replayPoseBuf: ReplayKartPose = {
    x: 0, y: 0, z: 0, heading: 0, speed: 0, steer: 0, driftDir: 0, isBoosting: false,
  };

  private photoMode = false;
  private photoYaw = 0.65;
  private photoPitch = 0.28;
  private photoDist = 9.2;
  private photoFilter: PhotoFilter = 'none';

  private playerSpinouts = 0;
  private playerItemHits = 0;
  private playerUltimatesUsed = 0;
  private prevHitFlashActive = false;

  // v4.0 AAA Overdrive state
  private chaosState: ActiveChaosState = createInitialChaosState(false);
  private bobombRainTimer = 0;
  private photoFinishTimer = 0;
  private photoFinishMax = 1.35;
  private photoFinishFlash = 0;
  private capturedPolaroid: PolaroidPhotoData | null = null;
  private pendingPolaroidCapture: {
    trackName: string;
    racerName: string;
    coPilotName?: string;
    rank: number;
    timeFormatted: string;
    isPhotoFinish: boolean;
    marginSec: number;
  } | null = null;

  // Time Trial Ghost Replay state
  private ghostRecorder = new GhostRecorder();
  private ghostPlayer: GhostPlayer | null = null;
  private ghostRig: KartVisualRig | null = null;
  private ghostPosTmp = new THREE.Vector3();

  // Pre-allocated hot-loop buffers to eliminate 60Hz GC allocations
  private readonly hazardsBuf: THREE.Vector3[] = [];
  private readonly sortedKartsBuf: Kart[] = [];
  private readonly mowerPosBuf: THREE.Vector3[] = [];
  private readonly mutVehiclePosBuf: THREE.Vector3[] = [];
  private readonly raceModifiersBuf: RacePhysicsModifiers = {};

  // Game Settings & Dynamic Resolution Scaling
  private settings: GameSettings = loadSettings();
  private currentDpr = Math.min(window.devicePixelRatio || 1, 1.5);
  private maxDprCap = Math.min(window.devicePixelRatio || 1, 1.5);
  private smoothedFps = 60;
  private lowFpsAccum = 0;
  private highFpsAccum = 0;
  private fpsFrames = 0;
  private fpsWindowStartMs = 0;
  private realFps = 0;
  private realFrameMs = 0;
  private onFpsUpdate: ((fps: number, frameMs: number) => void) | null = null;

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
  private onRaceComplete: (
    results: RaceResultEntry[],
    bestLap: number,
    totalTime: number,
    polaroid: PolaroidPhotoData | null,
  ) => void;
  private onPortraitReady?: (racer: RacerConfig) => void;
  private onBroadcast?: (payload: BroadcastPayload) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: RaceSnapshot) => void,
    onRaceComplete: (
      results: RaceResultEntry[],
      bestLap: number,
      totalTime: number,
      polaroid: PolaroidPhotoData | null,
    ) => void,
    onPortraitReady?: (racer: RacerConfig) => void,
    onBroadcast?: (payload: BroadcastPayload) => void,
  ) {
    this.onHudUpdate = onHudUpdate;
    this.onRaceComplete = onRaceComplete;
    this.onPortraitReady = onPortraitReady;
    this.onBroadcast = onBroadcast;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.3, 1500);
    this.chaseCam = new ChaseCamera(this.camera);
    this.camera2 = new THREE.PerspectiveCamera(64, window.innerWidth / (window.innerHeight * 0.5), 0.3, 1500);
    this.chaseCam2 = new ChaseCamera(this.camera2);
    this.postFx = new PostFXPipeline(this.renderer, this.scene, this.camera);
    this.spotlight = new SpotlightStudio();
    this.input = new InputManager();
    this.audio = new AudioEngine();

    // 3-Point Nintendo-style Lighting: Sky/Ground Hemisphere + Crisp Shadow Sun + Cool Rim Backlight!
    this.hemiLight = new THREE.HemisphereLight(0xe0f5ff, 0x3b6e22, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7e6, 1.65);
    this.sunLight.position.set(55, 88, 42);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 210;
    const d = 46;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.applySettings(this.settings);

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

  public attachSpotlight(
    canvas: HTMLCanvasElement,
    racer: RacerConfig,
    resetAngle = false,
    loadout?: GarageLoadout,
  ) {
    if (loadout) this.playerLoadout = { ...loadout };
    this.spotlight.attach(canvas, racer, resetAngle, loadout ?? this.playerLoadout);
  }

  public setGarageLoadout(loadout: GarageLoadout, racer?: RacerConfig) {
    this.playerLoadout = { ...loadout };
    if (racer) {
      this.spotlight.setRacer(racer, false, this.playerLoadout);
    }
  }

  public getGarageLoadout(): GarageLoadout {
    return { ...this.playerLoadout };
  }

  public getRaceTelemetry() {
    return {
      spinouts: this.playerSpinouts,
      itemHits: this.playerItemHits,
      ultimatesUsed: this.playerUltimatesUsed,
      isSplitScreen: this.isSplitScreen,
      isBattleMode: this.isBattleMode,
    };
  }

  public setPhotoMode(active: boolean) {
    this.photoMode = active;
    if (active && this.playerKart) {
      this.photoYaw = this.playerKart.heading + Math.PI * 0.72;
      this.photoPitch = 0.24;
      this.photoDist = 8.8;
      this.setPaused(true);
    } else {
      this.photoFilter = 'none';
      this.renderer.domElement.style.filter = '';
    }
    this.pauseFrameRendered = false;
  }

  public isPhotoMode(): boolean {
    return this.photoMode;
  }

  public orbitPhotoCamera(dYaw: number, dPitch: number, dDist = 0) {
    if (!this.photoMode) return;
    this.photoYaw += dYaw;
    this.photoPitch = THREE.MathUtils.clamp(this.photoPitch + dPitch, 0.04, 1.15);
    this.photoDist = THREE.MathUtils.clamp(this.photoDist + dDist, 4.2, 22.0);
    this.pauseFrameRendered = false;
  }

  public setPhotoFilter(filter: PhotoFilter) {
    this.photoFilter = filter;
    this.renderer.domElement.style.filter =
      filter === 'vhs'
        ? 'contrast(1.18) saturate(1.35) sepia(0.18)'
        : filter === 'golden'
          ? 'sepia(0.32) saturate(1.45) brightness(1.06)'
          : filter === 'noir'
            ? 'grayscale(1) contrast(1.25)'
            : '';
  }

  public capturePhotoPng(): string {
    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.renderer.domElement.toDataURL('image/png');
    this.audio.playShutter();
    return dataUrl;
  }

  public startHighlightReplay(): boolean {
    if (this.replayRecorder.getFrameCount() < 12) return false;
    this.replayActive = true;
    this.replayElapsed = 0;
    this.paused = false;
    this.pauseFrameRendered = false;
    return true;
  }

  public stopHighlightReplay() {
    this.replayActive = false;
    this.pauseFrameRendered = false;
  }

  public isReplayActive(): boolean {
    return this.replayActive;
  }

  public hasReplayData(): boolean {
    return this.replayRecorder.getFrameCount() >= 12;
  }

  public detachSpotlight() {
    this.spotlight.detach();
  }

  public setSpotlightDragging(dragging: boolean) {
    this.spotlight.setDragging(dragging);
  }

  public spinPreview(deltaYaw: number) {
    this.spotlight.addSpin(deltaYaw);
    if (this.phase === 'DEMO' || this.phase === 'FINISHED') {
      this.chaseCam.addPreviewSpin(deltaYaw);
    }
  }

  private resultsSidebarOpen = false;
  private renderFrameTick = 0;
  private pauseFrameRendered = false;

  public setResultsSidebarOpen(open: boolean) {
    this.resultsSidebarOpen = open;
  }

  private onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.camera2.aspect = w / Math.max(1, h * 0.5);
    this.camera2.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.postFx.setSize(w, h, this.currentDpr);
    this.pauseFrameRendered = false;
    this.renderer.shadowMap.needsUpdate = true;
  };

  public setPaused(p: boolean) {
    this.paused = p;
    this.pauseFrameRendered = false;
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
          ? Math.min(nativeDpr, 1.25)
          : Math.min(nativeDpr, 1.5);
    this.currentDpr = this.maxDprCap;
    this.renderer.setPixelRatio(this.currentDpr);
    this.postFx.setQuality(next.graphics, next.bloomEnabled);
    this.postFx.setSize(window.innerWidth, window.innerHeight, this.currentDpr);
    const shadowsOn = next.graphics !== 'low';
    this.renderer.shadowMap.enabled = shadowsOn;
    if (this.sunLight) {
      const desiredSize = next.graphics === 'high' ? 1024 : 512;
      if (this.sunLight.shadow.mapSize.x !== desiredSize) {
        this.sunLight.shadow.mapSize.set(desiredSize, desiredSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this.sunLight.castShadow = shadowsOn;
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.pauseFrameRendered = false;
    this.audio.setMusicVolume(next.musicVolume);
    this.audio.setSfxVolume(next.sfxVolume);
    this.input.applyControllerSettings({
      rumble: next.controllerRumble,
      deadzone: next.controllerDeadzone,
      glyphStyle: next.controllerGlyphs,
      invertGliderPitch: next.invertGliderPitch,
      bindings: next.controllerBindings,
    });
  }

  public getSettings(): GameSettings {
    return { ...this.settings, controllerBindings: { ...this.settings.controllerBindings } };
  }

  public previewRacer(racer: RacerConfig, playCheer = false, loadout?: GarageLoadout) {
    const changed = this.lastPreviewedRacerId !== racer.id;
    this.lastPreviewedRacerId = racer.id;
    if (loadout) this.playerLoadout = { ...loadout };
    this.spotlight.setRacer(racer, false, this.playerLoadout);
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
    this.replayActive = false;
    this.photoMode = false;
    this.photoFilter = 'none';
    this.renderer.domElement.style.filter = '';
    this.trashTalk = null;
    if (this.envCube) {
      this.envCube.dispose();
      this.envCube = null;
    }
    if (this.builtTrack) {
      this.builtTrack.dispose();
      this.builtTrack = null;
    }
    if (this.battleArena) {
      this.battleArena.dispose();
      this.battleArena = null;
    }
    for (const box of this.battleItemBoxes) {
      this.scene.remove(box.mesh);
      disposeObjectTree(box.mesh);
    }
    this.battleItemBoxes = [];
    this.battleBalloons.clear();
    this.battleScores.clear();
    this.battleHitCooldown.clear();
    if (this.rainGroup) {
      this.scene.remove(this.rainGroup);
      disposeObjectTree(this.rainGroup);
      this.rainGroup = null;
      this.rainLines = null;
    }
    this.player2Kart = null;
    if (this.itemManager) {
      this.itemManager.dispose();
      this.itemManager = null;
    }
    if (this.ultimateFx) {
      this.ultimateFx.dispose();
      this.ultimateFx = null;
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
    this.isSplitScreen = false;
    this.isBattleMode = false;
    this.isMirrorMode = false;
    this.currentWeather = 'clear';
    this.playerCoPilot = null;
    this.chaosState = createInitialChaosState(false);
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
    this.isSplitScreen = false;
    this.isBattleMode = false;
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

      const rig = buildKartMesh(
        racer,
        false,
        s.idx + 1,
        envCube,
        undefined,
        s.idx === 0 ? this.playerLoadout : undefined,
      );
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

  public startRace(
    track: TrackConfig,
    playerRacer: RacerConfig,
    cc: EngineClass,
    timeTrial = false,
    opts?: StartRaceOptions,
  ) {
    (document.activeElement as HTMLElement | null)?.blur();
    this.audio.unlock();
    this.audio.setPauseDuck(false);
    this.audio.stopMusic();
    this.isBattleMode = Boolean(opts?.battleMode);
    this.isTimeTrial = !this.isBattleMode && timeTrial;
    this.isSplitScreen = Boolean(!this.isTimeTrial && opts?.splitScreen);
    this.isMirrorMode = Boolean(!this.isBattleMode && opts?.mirrorMode);
    this.currentWeather = opts?.weather ?? 'clear';
    if (opts?.loadout) {
      this.playerLoadout = { ...opts.loadout };
    }
    this.playerCoPilot = this.isTimeTrial || this.isBattleMode || this.isSplitScreen ? null : (opts?.coPilot ?? null);
    this.chaosState = createInitialChaosState(Boolean(!this.isTimeTrial && !this.isBattleMode && opts?.chaosMode));
    this.bobombRainTimer = 1.8;
    this.photoFinishTimer = 0;
    this.photoFinishFlash = 0;
    this.resultsSidebarOpen = false;
    this.chaseCam.resetPreviewSpin();
    this.chaseCam2.resetPreviewSpin();
    this.capturedPolaroid = null;
    this.pendingPolaroidCapture = null;
    this.playerSpinouts = 0;
    this.playerItemHits = 0;
    this.playerUltimatesUsed = 0;
    this.prevHitFlashActive = false;
    this.hornCooldownP1 = 0;
    this.hornCooldownP2 = 0;
    this.replayRecorder.reset();

    const effectiveTrack = this.isMirrorMode ? mirrorTrackConfig(track) : track;
    this.setupTrackAndKarts(
      effectiveTrack,
      playerRacer,
      cc,
      this.isTimeTrial,
      false,
      opts?.player2Racer ?? null,
    );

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
    if (this.player2Kart) {
      this.chaseCam2.reset(this.player2Kart);
    }
    const modeTag = this.isBattleMode
      ? 'BALLOON BATTLE'
      : this.isSplitScreen
        ? '2P SPLIT-SCREEN'
        : this.isMirrorMode
          ? 'MIRROR CUP'
          : this.chaosState.enabled
            ? 'CHAOS CUP'
            : this.playerCoPilot
              ? 'TANDEM LIVE'
              : 'LIVE';
    const headline = this.isBattleMode
      ? `Balloon Pop Arena — 90 seconds, 3 balloons each! Pop rivals for glory!`
      : `${effectiveTrack.name} — ${playerRacer.name}${this.player2Kart ? ` vs ${this.player2Kart.racer.name}` : this.playerCoPilot ? ` & ${this.playerCoPilot.name}` : ''} grid-locked for ${cc}cc!`;
    this.onBroadcast?.({
      tag: modeTag,
      text: headline,
      color: track.accentColor,
      priority: 1,
    });
  }

  private buildRainCurtain() {
    const count = 340;
    const positions = new Float32Array(count * 2 * 3);
    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 68;
      const ry = Math.random() * 26;
      const rz = (Math.random() - 0.5) * 68;
      const idx = i * 6;
      positions[idx] = rx;
      positions[idx + 1] = ry;
      positions[idx + 2] = rz;
      positions[idx + 3] = rx - 0.14;
      positions[idx + 4] = ry - 1.35;
      positions[idx + 5] = rz - 0.14;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xcbe9ff,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.frustumCulled = false;
    this.rainGroup = new THREE.Group();
    this.rainGroup.add(this.rainLines);
    this.scene.add(this.rainGroup);
  }

  private updateRainCurtain(dt: number) {
    if (!this.rainLines || !this.rainGroup || !this.playerKart) return;
    this.rainGroup.position.set(this.playerKart.position.x, this.playerKart.position.y, this.playerKart.position.z);
    const pos = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const fall = 38 * dt;
    for (let i = 0; i < arr.length; i += 6) {
      arr[i + 1] -= fall;
      arr[i + 4] -= fall;
      if (arr[i + 1] < -2) {
        const ny = 22 + Math.random() * 6;
        arr[i + 1] = ny;
        arr[i + 4] = ny - 1.35;
      }
    }
    pos.needsUpdate = true;
  }

  private applyWeatherLighting(track: TrackConfig, weather: RaceWeather) {
    this.hemiLight.color.setHex(track.ambientLight);
    this.hemiLight.groundColor.setHex(
      track.id === 'mario_circuit' || track.id === 'hoa_cul_de_sac' || track.id === 'pickleball_club'
        ? 0x5c7f5a
        : track.id === 'koopa_beach'
          ? 0xcbb892
          : track.id === 'bowsers_castle'
            ? 0x9a3412
            : track.id === 'mega_mart' || track.id === 'dmv_driftway'
              ? 0x94a3b8
              : 0x3b2f7a,
    );
    this.hemiLight.intensity = track.id === 'bowsers_castle' ? 1.2 : track.id === 'mega_mart' ? 1.08 : 0.96;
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

    if (weather === 'sunset') {
      this.hemiLight.color.setHex(0xfdb88a);
      this.hemiLight.groundColor.setHex(0x4c1d95);
      this.hemiLight.intensity = 1.02;
      this.sunLight.color.setHex(0xff7e33);
      this.sunLight.intensity = 1.65;
      this.rimLight.color.setHex(0xfde047);
      this.rimLight.intensity = 1.05;
    } else if (weather === 'night') {
      this.hemiLight.color.setHex(0x4f46e5);
      this.hemiLight.groundColor.setHex(0x0f172a);
      this.hemiLight.intensity = 0.72;
      this.sunLight.color.setHex(0x93c5fd);
      this.sunLight.intensity = 0.85;
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 1.15;
    } else if (weather === 'rain') {
      this.hemiLight.color.setHex(0x94a3b8);
      this.hemiLight.groundColor.setHex(0x334155);
      this.hemiLight.intensity = 0.92;
      this.sunLight.color.setHex(0xcbd5e1);
      this.sunLight.intensity = 0.98;
      this.rimLight.color.setHex(0x7dd3fc);
      this.rimLight.intensity = 0.88;
    }
  }

  private setupTrackAndKarts(
    track: TrackConfig,
    playerRacer: RacerConfig,
    cc: EngineClass,
    timeTrial: boolean,
    isDemo = false,
    player2Racer: RacerConfig | null = null,
  ) {
    this.clearRaceEntities();
    this.applyWeatherLighting(track, this.currentWeather);

    const envCube = createEnvCubeTexture(track.id);
    this.envCube = envCube;
    this.spline = new TrackSpline(track);
    const headlightsOn =
      this.currentWeather === 'night' || track.id === 'rainbow_road' || track.id === 'bowsers_castle';

    if (this.currentWeather === 'rain') {
      this.buildRainCurtain();
    }

    if (this.isBattleMode) {
      this.battleArena = buildBattleArena(this.scene, envCube, this.currentWeather);
      this.itemManager = new ItemManager(this.spline, this.scene, false);
      this.ultimateFx = new UltimateFxManager(this.scene);
      this.particles = new ParticleSystem(this.scene);
      this.skidMarks = new SkidMarkSystem(this.scene, false);
      this.battleTimer = 90;

      // Spawn 8 glowing rainbow Battle Item Boxes around the arena
      const boxGeo = new THREE.BoxGeometry(2.4, 2.4, 2.4);
      this.battleArena.itemSpawns.forEach((sp, i) => {
        const boxMat = new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: i % 2 === 0 ? 0xf59e0b : 0x38bdf8,
          emissiveIntensity: 0.72,
          roughness: 0.22,
          metalness: 0.55,
        });
        const mesh = new THREE.Mesh(boxGeo, boxMat);
        mesh.position.copy(sp);
        this.scene.add(mesh);
        this.battleItemBoxes.push({ pos: sp.clone(), mesh, active: true, respawn: 0 });
      });

      const p2Choice =
        this.isSplitScreen
          ? (player2Racer && player2Racer.id !== playerRacer.id
              ? player2Racer
              : RACERS.find((r) => r.id !== playerRacer.id)!)
          : null;
      const others = RACERS.filter((r) => r.id !== playerRacer.id && r.id !== p2Choice?.id);
      const lineup: RacerConfig[] = p2Choice
        ? [playerRacer, p2Choice, ...others.slice(0, 6)]
        : [playerRacer, ...others.slice(0, 7)];

      lineup.forEach((racer, idx) => {
        const isP1 = racer.id === playerRacer.id;
        const isP2 = Boolean(p2Choice && racer.id === p2Choice.id);
        const loadout = isP1 ? this.playerLoadout : undefined;
        const rig = buildKartMesh(racer, !(isP1 || isP2), idx + 1, envCube, undefined, loadout);
        rig.setBalloonCount(3);
        rig.setHeadlights(headlightsOn);
        this.kartGroup.add(rig.root);
        const kart = new Kart(idx, racer, isP1, cc, rig, null);
        if (loadout) {
          kart.tuning = getRacerPhysics({ ...racer, stats: getCombinedStats(racer, loadout) }, cc);
        }
        const angle = (idx / lineup.length) * Math.PI * 2;
        kart.position.set(Math.cos(angle) * 46, 0, Math.sin(angle) * 46);
        kart.heading = Math.atan2(-kart.position.x, -kart.position.z);
        kart.isGrounded = true;
        kart.syncMesh();
        this.karts.push(kart);
        this.battleBalloons.set(kart.id, 3);
        this.battleScores.set(kart.id, 0);
        if (isP1) this.playerKart = kart;
        if (isP2) this.player2Kart = kart;
        this.aiControllers.set(kart.id, new AIController(idx));
      });

      this.updateBattleRankings();
      this.updateDynamicLights();
      this.chaseCam.reset(this.playerKart);
      if (this.player2Kart) this.chaseCam2.reset(this.player2Kart);
      this.renderer.compile(this.scene, this.camera);
      return;
    }

    this.builtTrack = buildTrackScene(this.spline, this.scene, envCube, this.currentWeather);
    this.itemManager = new ItemManager(this.spline, this.scene, !timeTrial);
    this.ultimateFx = new UltimateFxManager(this.scene);
    this.particles = new ParticleSystem(this.scene);
    this.skidMarks = new SkidMarkSystem(this.scene, track.id === 'rainbow_road');

    this.ghostRecorder.reset();
    this.prevPlayerRank = timeTrial ? 1 : 7;
    this.firstPlaceBurstTimer = 0;
    this.hitStopTimer = 0;

    if (timeTrial) {
      const rig = buildKartMesh(playerRacer, false, 1, envCube, undefined, this.playerLoadout);
      rig.setHeadlights(headlightsOn);
      this.kartGroup.add(rig.root);
      const kart = new Kart(0, playerRacer, true, cc, rig);
      kart.tuning = getRacerPhysics({ ...playerRacer, stats: getCombinedStats(playerRacer, this.playerLoadout) }, cc);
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
      const p2Choice =
        !isDemo && this.isSplitScreen
          ? (player2Racer && player2Racer.id !== playerRacer.id
              ? player2Racer
              : RACERS.find((r) => r.id !== playerRacer.id)!)
          : null;
      const others = RACERS.filter((r) => r.id !== playerRacer.id && r.id !== p2Choice?.id);
      const lineup: RacerConfig[] = p2Choice
        ? [...others.slice(0, 6), playerRacer, p2Choice]
        : [...others.slice(0, 6), playerRacer, others[6]];
      const tandemMode = Boolean(!isDemo && this.playerCoPilot && !p2Choice);

      lineup.forEach((racer, idx) => {
        const isPlayer = racer.id === playerRacer.id;
        const isP2 = Boolean(p2Choice && racer.id === p2Choice.id);
        let coPilot: RacerConfig | null = null;
        if (tandemMode) {
          if (isPlayer) {
            coPilot = this.playerCoPilot;
          } else {
            const pool = RACERS.filter((r) => r.id !== racer.id);
            coPilot = pool[(idx * 3 + 2) % pool.length];
          }
        }
        const loadout = isPlayer && !isDemo ? this.playerLoadout : undefined;
        const rig = buildKartMesh(racer, !(isPlayer || isP2), idx + 1, envCube, coPilot ?? undefined, loadout);
        rig.setHeadlights(headlightsOn);
        this.kartGroup.add(rig.root);
        const kart = new Kart(idx, racer, isPlayer, cc, rig, coPilot);
        if (loadout) {
          kart.tuning = getRacerPhysics({ ...racer, stats: getCombinedStats(racer, loadout) }, cc);
        }
        kart.placeAtStartGrid(this.spline, idx);
        this.karts.push(kart);
        if (isPlayer) {
          this.playerKart = kart;
        }
        if (isP2) {
          this.player2Kart = kart;
        }
        this.aiControllers.set(kart.id, new AIController(idx));
      });
    }

    this.updateRankings();
    this.updateDynamicLights();
    this.chaseCam.reset(this.playerKart);
    if (this.player2Kart) {
      this.chaseCam2.reset(this.player2Kart);
    }

    if (!isDemo) {
      // Pre-compile all WebGL shader programs (including hidden FX & gliders) so zero stutters happen mid-race!
      const pRig = this.playerKart.rig;
      pRig.sparkLeft.visible = true;
      pRig.flameLeft.visible = true;
      pRig.bulletBillGroup.visible = true;
      pRig.gliderGroup.visible = true;
      this.renderer.compile(this.scene, this.camera);
      pRig.sparkLeft.visible = false;
      pRig.flameLeft.visible = false;
      pRig.bulletBillGroup.visible = false;
      pRig.gliderGroup.visible = false;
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

  public setOnFpsUpdate(cb: ((fps: number, frameMs: number) => void) | null) {
    this.onFpsUpdate = cb;
    if (cb && this.realFps > 0) {
      cb(this.realFps, this.realFrameMs);
    }
  }

  private lastCountdownText = '';

  private loop = (nowMs: number) => {
    this.animId = requestAnimationFrame(this.loop);
    if (document.hidden) {
      this.lastFrameMs = nowMs;
      this.fpsWindowStartMs = 0;
      this.fpsFrames = 0;
      return;
    }
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    // Dynamic Resolution Scaling during active races when FPS dips below 52
    if (this.phase === 'RACING' && !this.paused && this.settings.dynamicResolution) {
      const instFps = 1 / Math.max(0.004, rawDt);
      this.smoothedFps = this.smoothedFps * 0.9 + instFps * 0.1;
      if (this.smoothedFps < 52) {
        this.lowFpsAccum += rawDt;
        this.highFpsAccum = 0;
        if (this.lowFpsAccum > 0.75 && this.currentDpr > 0.75) {
          this.lowFpsAccum = 0;
          this.currentDpr = Math.max(0.75, Math.round((this.currentDpr - 0.15) * 100) / 100);
          this.renderer.setPixelRatio(this.currentDpr);
          this.postFx.setSize(window.innerWidth, window.innerHeight, this.currentDpr);
        }
      } else if (this.smoothedFps > 58) {
        this.highFpsAccum += rawDt;
        this.lowFpsAccum = 0;
        if (this.highFpsAccum > 3.0 && this.currentDpr < this.maxDprCap) {
          this.highFpsAccum = 0;
          this.currentDpr = Math.min(this.maxDprCap, Math.round((this.currentDpr + 0.15) * 100) / 100);
          this.renderer.setPixelRatio(this.currentDpr);
          this.postFx.setSize(window.innerWidth, window.innerHeight, this.currentDpr);
        }
      }
    }

    if (!this.paused) {
      this.pauseFrameRendered = false;
      if (this.photoFinishFlash > 0) {
        this.photoFinishFlash = Math.max(0, this.photoFinishFlash - rawDt * 2.1);
      }
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      } else {
        // Dramatic 0.25x slow-motion during close Photo-Finish sweeps!
        let timeScale = 1.0;
        if (this.photoFinishTimer > 0) {
          this.photoFinishTimer = Math.max(0, this.photoFinishTimer - rawDt);
          timeScale = 0.25;
        }
        const fixedDt = 1 / 60;
        this.accum += rawDt * timeScale;
        let steps = 0;
        while (this.accum >= fixedDt && steps < 4) {
          this.stepSimulation(fixedDt);
          this.accum -= fixedDt;
          steps++;
        }
      }
      this.updateRainCurtain(rawDt);
      if (this.phase !== 'DEMO' && this.phase !== 'PODIUM') {
        this.emitHudSnapshot(this.lastCountdownText);
      }
    } else if (this.photoMode && this.playerKart) {
      // Allow smooth gamepad/keyboard orbit during paused Photo Mode
      const gpInput = this.input.poll(false);
      if (Math.abs(gpInput.steer) > 0.12) {
        this.photoYaw += gpInput.steer * rawDt * 1.9;
        this.pauseFrameRendered = false;
      }
      const gpPitch = gpInput.pitchInput ?? 0;
      if (Math.abs(gpPitch) > 0.12) {
        this.photoPitch = THREE.MathUtils.clamp(this.photoPitch + gpPitch * rawDt * 1.1, 0.04, 1.15);
        this.pauseFrameRendered = false;
      }
      const focus = this.playerKart.position;
      const cosP = Math.cos(this.photoPitch);
      this.camera.position.set(
        focus.x + Math.sin(this.photoYaw) * cosP * this.photoDist,
        focus.y + 1.5 + Math.sin(this.photoPitch) * this.photoDist,
        focus.z + Math.cos(this.photoYaw) * cosP * this.photoDist,
      );
      this.camera.lookAt(focus.x, focus.y + 1.35, focus.z);
    }

    const didPortrait = stepPendingRacerPortrait(this.renderer);
    const didTrack = !didPortrait && stepPendingTrackPreview(this.renderer);
    const spotlightActive = this.spotlight.isActive();
    if (spotlightActive) {
      this.spotlight.renderToTarget(this.renderer, rawDt);
    }

    if (this.paused && this.pauseFrameRendered && !didPortrait && !didTrack && !spotlightActive) {
      this.fpsWindowStartMs = 0;
      this.fpsFrames = 0;
      return;
    }

    if (this.phase === 'DEMO' && (didPortrait || didTrack || spotlightActive)) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
      this.renderer.setClearColor(0x38bdf8, 1);
      this.renderer.clear();
    } else {
      // 30Hz shadow map cadence halves shadow-pass GPU cost with crisp real-time shadows!
      this.renderFrameTick++;
      if (this.renderer.shadowMap.enabled && (this.renderFrameTick & 1) === 0) {
        this.renderer.shadowMap.needsUpdate = true;
      }

      const w = window.innerWidth;
      const h = window.innerHeight;
      const useSplit =
        this.isSplitScreen &&
        Boolean(this.player2Kart) &&
        !this.photoMode &&
        !this.replayActive &&
        this.phase !== 'DEMO' &&
        this.phase !== 'PODIUM';

      if (useSplit) {
        const halfH = Math.floor(h / 2);
        const topH = h - halfH;
        this.renderer.setScissorTest(true);

        // Top viewport: Player 1
        this.camera.aspect = w / Math.max(1, topH);
        this.camera.updateProjectionMatrix();
        this.renderer.setViewport(0, halfH, w, topH);
        this.renderer.setScissor(0, halfH, w, topH);
        this.renderer.render(this.scene, this.camera);

        // Bottom viewport: Player 2
        this.camera2.aspect = w / Math.max(1, halfH);
        this.camera2.updateProjectionMatrix();
        this.renderer.setViewport(0, 0, w, halfH);
        this.renderer.setScissor(0, 0, w, halfH);
        this.renderer.render(this.scene, this.camera2);

        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, w, h);
      } else {
        if (Math.abs(this.camera.aspect - w / Math.max(1, h)) > 0.002) {
          this.camera.aspect = w / Math.max(1, h);
          this.camera.updateProjectionMatrix();
        }
        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, w, h);
        if (this.postFx.isActive()) {
          this.postFx.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      }

      if (this.paused) this.pauseFrameRendered = true;
      // Capture Polaroid immediately after WebGL render() so framebuffer is fresh!
      if (this.pendingPolaroidCapture) {
        this.capturedPolaroid = captureFinishPolaroid(this.renderer.domElement, this.pendingPolaroidCapture);
        this.pendingPolaroidCapture = null;
      }
    }

    // Measure real rendered FPS over a 500ms rolling window (updates UI at most 2Hz)
    if (this.fpsWindowStartMs === 0) {
      this.fpsWindowStartMs = nowMs;
      this.fpsFrames = 0;
    } else {
      this.fpsFrames++;
      const elapsed = nowMs - this.fpsWindowStartMs;
      if (elapsed >= 500) {
        this.realFps = Math.round((this.fpsFrames * 1000) / elapsed);
        this.realFrameMs = elapsed / this.fpsFrames;
        this.fpsFrames = 0;
        this.fpsWindowStartMs = nowMs;
        this.onFpsUpdate?.(this.realFps, this.realFrameMs);
      }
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

  private emitTrashTalk(racer: RacerConfig, kind: 'overtake' | 'hit' | 'battle') {
    if (this.trashTalk && this.trashTalk.timer > 1.2) return;
    this.trashTalk = {
      racerName: racer.name,
      racerColor: racer.color,
      text: getRivalTrashTalk(racer.id, kind),
      timer: 2.6,
    };
  }

  private triggerKartHorn(kart: Kart) {
    this.audio.playCharacterHorn(kart.racer.id);
    kart.trickTimer = Math.max(kart.trickTimer, 0.28);
    if (this.ultimateFx) {
      this.ultimateFx.spawnPulseRing(kart.position, new THREE.Color(kart.racer.color).getHex(), 6.8, 0.34);
    }
    if (this.particles) {
      this.particles.burst(kart.position, 0xfef08a, 8, 7, 0.7);
    }
  }

  private stepHighlightReplay(dt: number) {
    const duration = Math.max(0.25, this.replayRecorder.getDuration());
    this.replayElapsed = (this.replayElapsed + dt) % duration;
    for (let i = 0; i < this.karts.length; i++) {
      const k = this.karts[i];
      if (this.replayRecorder.sampleKart(this.replayElapsed, i, this.replayPoseBuf)) {
        k.position.set(this.replayPoseBuf.x, this.replayPoseBuf.y, this.replayPoseBuf.z);
        k.heading = this.replayPoseBuf.heading;
        k.speed = this.replayPoseBuf.speed;
        k.driftDir = this.replayPoseBuf.driftDir as -1 | 0 | 1;
        k.syncMesh();
        k.rig.updateAnimation({
          dt,
          time: this.raceTime,
          speed: this.replayPoseBuf.speed,
          steer: this.replayPoseBuf.steer,
          driftDir: this.replayPoseBuf.driftDir,
          driftTier: this.replayPoseBuf.driftDir !== 0 ? 2 : 0,
          isBoosting: this.replayPoseBuf.isBoosting,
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
    this.builtTrack?.updateVisuals(this.raceTime, dt);
    this.battleArena?.updateVisuals(this.raceTime, dt);
    this.particles?.update(dt);
    this.updateDynamicLights();

    // Cinematic broadcast low-angle orbit camera sweeping around the player kart!
    const focus = this.playerKart.position;
    const sweep = this.playerKart.heading + Math.PI + Math.sin(this.replayElapsed * 0.72) * 0.85;
    const dist = 10.5 + Math.cos(this.replayElapsed * 0.55) * 2.0;
    this.camera.position.set(
      focus.x + Math.sin(sweep) * dist,
      focus.y + 3.6 + Math.sin(this.replayElapsed * 0.9) * 0.6,
      focus.z + Math.cos(sweep) * dist,
    );
    this.camera.lookAt(focus.x, focus.y + 1.4, focus.z);
  }

  private updateBattleRankings() {
    const sorted = this.sortedKartsBuf;
    sorted.length = this.karts.length;
    for (let i = 0; i < this.karts.length; i++) sorted[i] = this.karts[i];
    sorted.sort((a, b) => {
      const scoreA = (this.battleScores.get(a.id) ?? 0) * 10 + (this.battleBalloons.get(a.id) ?? 0) * 3;
      const scoreB = (this.battleScores.get(b.id) ?? 0) * 10 + (this.battleBalloons.get(b.id) ?? 0) * 3;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.id - b.id;
    });
    for (let i = 0; i < sorted.length; i++) {
      sorted[i].rank = i + 1;
    }
  }

  private popBattleBalloon(victim: Kart, attacker?: Kart | null) {
    if (!this.isBattleMode) return;
    if ((this.battleHitCooldown.get(victim.id) ?? 0) > 0) return;
    const left = this.battleBalloons.get(victim.id) ?? 0;
    if (left <= 0) return;
    const next = left - 1;
    this.battleBalloons.set(victim.id, next);
    this.battleHitCooldown.set(victim.id, 1.8);
    victim.rig.setBalloonCount(next);
    victim.triggerSpinout(1.05, true);
    victim.invulnTimer = Math.max(victim.invulnTimer, 1.8);

    this.audio.playBalloonPop();
    this.particles?.burst(victim.position, 0xef4444, 24, 14, 1.35);

    if (attacker && attacker.id !== victim.id) {
      this.battleScores.set(attacker.id, (this.battleScores.get(attacker.id) ?? 0) + 1);
      if (attacker.isPlayer) {
        this.playerItemHits++;
        this.showAnnouncement(`🎈 POPPED ${victim.racer.name.toUpperCase()}! (+1)`, 1.5);
        this.input.rumble(0.3, 0.55, 160);
      } else if (victim.isPlayer) {
        this.playerSpinouts++;
        this.chaseCam.addShake(0.95, 0.35);
        this.emitTrashTalk(attacker.racer, 'battle');
        this.showAnnouncement(next > 0 ? `🎈 BALLOON POPPED! (${next} LEFT)` : '💥 OUT OF BALLOONS!', 1.7);
      }
    } else if (victim.isPlayer) {
      this.playerSpinouts++;
      this.chaseCam.addShake(0.85, 0.32);
      this.showAnnouncement(next > 0 ? `🎈 BALLOON POPPED! (${next} LEFT)` : '💥 OUT OF BALLOONS!', 1.7);
    }
  }

  private stepBattleSimulation(dt: number, playerInput: ControlInput, player2Input: ControlInput | null) {
    if (!this.battleArena || !this.particles || !this.itemManager) return;

    if (this.announcementTimer > 0) {
      this.announcementTimer = Math.max(0, this.announcementTimer - dt);
      if (this.announcementTimer === 0) this.announcement = '';
    }
    if (this.trashTalk) {
      this.trashTalk.timer -= dt;
      if (this.trashTalk.timer <= 0) this.trashTalk = null;
    }

    if (this.phase === 'COUNTDOWN') {
      this.countdownTimer -= dt;
      const step = Math.ceil(this.countdownTimer);
      if (step !== this.lastCountdownStep && step >= 1 && step <= 3) {
        this.lastCountdownStep = step;
        this.audio.playCountdown(false);
      }
      this.lastCountdownText = step <= 3 && step >= 1 ? String(step) : 'READY';
      if (this.countdownTimer <= 0) {
        this.phase = 'RACING';
        this.raceTime = 0;
        this.audio.playCountdown(true);
        this.audio.startMusic('hoa_cul_de_sac', false);
        this.showAnnouncement('🎈 POP THEIR BALLOONS!!', 1.6);
      }
      this.battleArena.updateVisuals(this.raceTime, dt);
      this.particles.update(dt);
      this.updateDynamicLights();
      const cdProg = Math.max(0, Math.min(1, 1 - this.countdownTimer / 3.6));
      this.chaseCam.update(dt, this.playerKart, false, false, this.raceTime, cdProg);
      if (this.player2Kart) {
        this.chaseCam2.update(dt, this.player2Kart, false, false, this.raceTime, cdProg);
      }
      return;
    }
    this.lastCountdownText = '';

    // Animate & respawn Battle Item Boxes
    const activeSpawns: THREE.Vector3[] = [];
    for (const box of this.battleItemBoxes) {
      if (box.active) {
        box.mesh.visible = true;
        box.mesh.rotation.y += dt * 2.1;
        box.mesh.rotation.x = Math.sin(this.raceTime * 2.6 + box.pos.x) * 0.25;
        box.mesh.position.y = 1.4 + Math.sin(this.raceTime * 3.5 + box.pos.z) * 0.28;
        activeSpawns.push(box.pos);
      } else {
        box.mesh.visible = false;
        box.respawn -= dt;
        if (box.respawn <= 0) box.active = true;
      }
    }

    // Decay hit cooldowns
    for (const [id, cd] of this.battleHitCooldown) {
      if (cd <= dt) this.battleHitCooldown.delete(id);
      else this.battleHitCooldown.set(id, cd - dt);
    }

    const battleItemPool: ItemType[] = [
      'red_shell',
      'triple_red_shells',
      'green_shell',
      'banana',
      'mushroom',
      'super_horn',
      'star',
      'bob_omb',
    ];

    if (this.phase === 'RACING') {
      this.battleTimer = Math.max(0, this.battleTimer - dt);
    }

    // Step every kart with crisp arcade arena driving physics
    for (const kart of this.karts) {
      const balloons = this.battleBalloons.get(kart.id) ?? 0;
      let ctrl: ControlInput;
      if (kart === this.playerKart && this.phase === 'RACING') {
        ctrl = playerInput;
      } else if (kart === this.player2Kart && player2Input && this.phase === 'RACING') {
        ctrl = player2Input;
      } else {
        const ai = this.aiControllers.get(kart.id)!;
        ctrl = ai.computeBattleInput(
          dt,
          kart,
          this.karts,
          this.battleBalloons,
          activeSpawns,
          this.battleArena.radius,
          this.battleArena.obstacles,
        );
      }

      if (ctrl.hornPressed && kart === this.playerKart && this.hornCooldownP1 <= 0) {
        this.hornCooldownP1 = 0.7;
        this.triggerKartHorn(kart);
      } else if (ctrl.hornPressed && kart === this.player2Kart && this.hornCooldownP2 <= 0) {
        this.hornCooldownP2 = 0.7;
        this.triggerKartHorn(kart);
      }

      // Tick status timers
      if (kart.boostTimer > 0) kart.boostTimer = Math.max(0, kart.boostTimer - dt);
      if (kart.spinoutTimer > 0) kart.spinoutTimer = Math.max(0, kart.spinoutTimer - dt);
      if (kart.starTimer > 0) kart.starTimer = Math.max(0, kart.starTimer - dt);
      if (kart.invulnTimer > 0) kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
      if (kart.trickTimer > 0) kart.trickTimer = Math.max(0, kart.trickTimer - dt);
      if (kart.ultimateTimer > 0) kart.ultimateTimer = Math.max(0, kart.ultimateTimer - dt);
      kart.crisisMeter = Math.min(100, kart.crisisMeter + dt * 5.2);

      // Item usage & Ultimate in Battle Mode
      if (this.phase === 'RACING') {
        const itemEvs = this.itemManager.handleKartItemInput(kart, ctrl, this.karts, this.spline);
        this.handleItemEvents(itemEvs);
        if (ctrl.ultimatePressed && kart.crisisMeter >= 100 && kart.ultimateTimer <= 0) {
          this.triggerKartUltimate(kart);
        }
      }

      const ghostScale = balloons <= 0 ? 0.75 : 1.0;
      const topSpeed =
        kart.tuning.maxSpeed *
        0.78 *
        ghostScale *
        (kart.boostTimer > 0 ? 1.38 : 1.0) *
        (kart.starTimer > 0 ? 1.28 : 1.0);

      if (kart.spinoutTimer > 0) {
        kart.speed *= Math.max(0, 1 - dt * 3.2);
      } else if (ctrl.accelerate) {
        kart.speed = Math.min(topSpeed, kart.speed + kart.tuning.accel * 1.15 * dt);
      } else if (ctrl.brake) {
        kart.speed = Math.max(-18, kart.speed - kart.tuning.accel * 1.45 * dt);
      } else {
        kart.speed *= Math.max(0, 1 - dt * 2.1);
      }

      const speedTurn = THREE.MathUtils.clamp(Math.abs(kart.speed) / 14, 0.35, 1.0);
      const driftTurn = ctrl.drift && kart.speed > 18 ? 1.32 : 1.0;
      kart.driftDir = ctrl.drift && Math.abs(ctrl.steer) > 0.2 && kart.speed > 18 ? (ctrl.steer > 0 ? 1 : -1) : 0;
      const dirSign = kart.speed >= -1 ? 1 : -1;
      kart.heading += ctrl.steer * kart.tuning.handling * 1.08 * driftTurn * speedTurn * dirSign * dt;

      kart.position.x += Math.sin(kart.heading) * kart.speed * dt;
      kart.position.z += Math.cos(kart.heading) * kart.speed * dt;
      kart.position.y = 0;
      kart.isGrounded = true;

      // Perimeter wall soft bounce
      const maxR = this.battleArena.radius - 2.4;
      const distC = Math.hypot(kart.position.x, kart.position.z);
      if (distC > maxR && distC > 0.001) {
        const nx = kart.position.x / distC;
        const nz = kart.position.z / distC;
        kart.position.x = nx * maxR;
        kart.position.z = nz * maxR;
        kart.speed *= 0.68;
        kart.heading = Math.atan2(-nx, -nz);
      }

      // Arena fountain & pillar cover bounce
      for (const ob of this.battleArena.obstacles) {
        const dx = kart.position.x - ob.position.x;
        const dz = kart.position.z - ob.position.z;
        const d = Math.hypot(dx, dz);
        const minD = ob.radius + 1.5;
        if (d < minD && d > 0.001) {
          const nx = dx / d;
          const nz = dz / d;
          kart.position.x = ob.position.x + nx * minD;
          kart.position.z = ob.position.z + nz * minD;
          kart.speed *= 0.72;
        }
      }

      // Battle Item Box pickup
      if (this.phase === 'RACING' && !kart.heldItem) {
        for (const box of this.battleItemBoxes) {
          if (!box.active) continue;
          if (kart.position.distanceToSquared(box.pos) < 12.25) {
            box.active = false;
            box.respawn = 5.5;
            const pick = battleItemPool[Math.floor(Math.random() * battleItemPool.length)];
            kart.heldItem = { type: pick, uses: pick.startsWith('triple_') ? 3 : 1 };
            this.particles.burst(box.pos, 0xfacc15, 12, 10, 0.9);
            if (kart.isPlayer || kart === this.player2Kart) {
              this.audio.playItemReady();
            }
            break;
          }
        }
      }

      kart.syncMesh();
      kart.rig.updateAnimation({
        dt,
        time: this.raceTime,
        speed: kart.speed,
        steer: ctrl.steer,
        driftDir: kart.driftDir,
        driftTier: kart.driftDir !== 0 ? 1 : 0,
        isBoosting: kart.boostTimer > 0,
        isGrounded: true,
        starTimer: kart.starTimer,
        shrinkTimer: 0,
        spinoutTimer: kart.spinoutTimer,
        squishTimer: 0,
        bulletTimer: 0,
        trickTimer: kart.trickTimer,
        slopePitch: 0,
        hitFlash: kart.invulnTimer > 0 ? 0.5 : 0,
        isBraking: ctrl.brake,
        ultimateTimer: kart.ultimateTimer,
      });
    }

    // Track spinout transitions triggered by projectiles/items/ultimates -> POP A BALLOON!
    const prevSpinout = new Map<number, boolean>();
    for (const k of this.karts) prevSpinout.set(k.id, k.spinoutTimer > 0);

    // Kart-to-Kart ramming & boost pops!
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i];
        const b = this.karts[j];
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const distSq = dx * dx + dz * dz;
        const minDist = 2.8;
        if (distSq < minDist * minDist && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const overlap = minDist - dist;
          const nx = dx / dist;
          const nz = dz / dist;
          a.position.x -= nx * overlap * 0.5;
          a.position.z -= nz * overlap * 0.5;
          b.position.x += nx * overlap * 0.5;
          b.position.z += nz * overlap * 0.5;

          const aHot = a.isInvincible() || a.boostTimer > 0 || a.ultimateTimer > 0;
          const bHot = b.isInvincible() || b.boostTimer > 0 || b.ultimateTimer > 0;
          if (aHot && !bHot) {
            this.popBattleBalloon(b, a);
          } else if (bHot && !aHot) {
            this.popBattleBalloon(a, b);
          }
        }
      }
    }

    const itemEvents = this.itemManager.update(dt, this.raceTime, this.karts, this.spline);
    this.handleItemEvents(itemEvents);
    this.ultimateFx?.update(dt, this.spline);

    for (const k of this.karts) {
      if (!prevSpinout.get(k.id) && k.spinoutTimer > 0) {
        // Find nearest rival as probable attacker for credit
        let nearest: Kart | null = null;
        let bestD = Infinity;
        for (const o of this.karts) {
          if (o.id === k.id) continue;
          const d = o.position.distanceToSquared(k.position);
          if (d < bestD) {
            bestD = d;
            nearest = o;
          }
        }
        this.popBattleBalloon(k, nearest);
      }
    }

    this.updateBattleRankings();
    this.battleArena.updateVisuals(this.raceTime, dt);
    this.particles.update(dt);
    this.updateDynamicLights();

    if (this.phase === 'RACING') {
      this.replayRecorder.recordStep(dt, this.karts);
      this.audio.updateEngine(
        Math.abs(this.playerKart.speed) / this.playerKart.tuning.maxSpeed,
        this.playerKart.driftDir !== 0,
        this.playerKart.boostTimer > 0 || this.playerKart.starTimer > 0,
        true,
        0,
      );

      // End Battle if timer hits 0 or <= 1 kart has balloons left
      let aliveCount = 0;
      for (const k of this.karts) {
        if ((this.battleBalloons.get(k.id) ?? 0) > 0) aliveCount++;
      }
      if (this.battleTimer <= 0 || aliveCount <= 1) {
        this.phase = 'FINISHED';
        this.finishDelayTimer = 2.0;
        this.audio.playFinish();
        this.audio.stopMusic();
        const pScore = this.battleScores.get(this.playerKart.id) ?? 0;
        this.showAnnouncement(`🎈 BATTLE OVER! #${this.playerKart.rank} (${pScore} POPS)`, 2.8);
      }
    } else {
      this.audio.updateEngine(0, false, false, false, 0);
    }

    this.chaseCam.update(
      dt,
      this.playerKart,
      this.phase === 'RACING' && playerInput.rearView,
      this.phase === 'FINISHED',
      this.raceTime,
      undefined,
      this.phase === 'FINISHED' && this.resultsSidebarOpen,
    );
    if (this.player2Kart) {
      this.chaseCam2.update(
        dt,
        this.player2Kart,
        this.phase === 'RACING' && Boolean(player2Input?.rearView),
        this.phase === 'FINISHED',
        this.raceTime,
      );
    }

    if (this.phase === 'FINISHED') {
      this.finishDelayTimer -= dt;
      if (this.finishDelayTimer <= 0) {
        this.finishDelayTimer = 9999;
        this.resultsSidebarOpen = true;
        this.onRaceComplete(this.buildFinalResults(), 0, 90 - this.battleTimer, this.capturedPolaroid);
      }
    }
  }

  private stepSimulation(dt: number) {
    this.raceTime += dt;
    if (this.hornCooldownP1 > 0) this.hornCooldownP1 = Math.max(0, this.hornCooldownP1 - dt);
    if (this.hornCooldownP2 > 0) this.hornCooldownP2 = Math.max(0, this.hornCooldownP2 - dt);

    if (this.replayActive) {
      this.stepHighlightReplay(dt);
      return;
    }

    if (this.isBattleMode) {
      const p1 = this.input.poll(this.isSplitScreen);
      const p2 = this.isSplitScreen ? this.input.pollPlayer2() : null;
      this.stepBattleSimulation(dt, p1, p2);
      return;
    }

    if (!this.builtTrack || !this.particles) return;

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
        _fxPos.set(
          this.podiumCenter.x + (Math.random() - 0.5) * 16,
          this.podiumCenter.y + 10.5 + Math.random() * 4,
          this.podiumCenter.z + (Math.random() - 0.5) * 8,
        );
        _fxVel.set((Math.random() - 0.5) * 3.2, -1.2 - Math.random() * 1.4, (Math.random() - 0.5) * 3.2);
        this.particles.emit(_fxPos, _fxVel, col, 0.52 + Math.random() * 0.36, 2.6, 0.12);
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
    if (this.trashTalk) {
      this.trashTalk.timer -= dt;
      if (this.trashTalk.timer <= 0) this.trashTalk = null;
    }

    const playerInput = this.input.poll(this.isSplitScreen);
    const player2Input = this.isSplitScreen ? this.input.pollPlayer2() : null;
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
          _fxPos.set(this.playerKart.position.x, this.playerKart.position.y + 0.7, this.playerKart.position.z);
          _fxVel.set((Math.random() - 0.5) * 4, 2, (Math.random() - 0.5) * 4);
          this.particles.emit(_fxPos, _fxVel, this.rocketStartTooEarly ? 0x334155 : 0xfacc15, 0.7, 0.35);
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

        if (this.chaosState.enabled) {
          this.rollChaosMutator(1);
        }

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
      if (this.player2Kart) {
        this.chaseCam2.update(dt, this.player2Kart, false, false, this.raceTime, cdProg);
      }
      this.lastCountdownText = countdownText;
      return;
    }
    this.lastCountdownText = '';

    // Advance Chaos Cup roulette spin animation & Bob-omb Rain!
    const activeChaos = this.chaosState.enabled && this.chaosState.current ? this.chaosState.current : null;
    if (this.chaosState.spinTimer > 0) {
      this.chaosState.spinTimer = Math.max(0, this.chaosState.spinTimer - dt);
    }
    if (this.phase === 'RACING' && activeChaos?.bombRain) {
      this.bobombRainTimer -= dt;
      if (this.bobombRainTimer <= 0) {
        this.bobombRainTimer = 1.25 + Math.random() * 0.55;
        const aheadIdx = (this.playerKart.splineIndex + 16 + Math.floor(Math.random() * 24)) % this.spline.sampleCount;
        const frame = this.spline.frames[aheadIdx];
        const lat = (Math.random() - 0.5) * frame.halfWidth * 1.4;
        const dropPos = frame.position.clone().addScaledVector(frame.right, lat);
        this.itemManager.spawnFallingBobomb(dropPos, aheadIdx);
      }
    }

    const raceModifiers = this.raceModifiersBuf;
    raceModifiers.gravityMult = activeChaos?.gravityMult ?? 1.0;
    raceModifiers.speedMult = activeChaos?.speedMult ?? 1.0;
    raceModifiers.kartScale = activeChaos?.kartScale ?? 1.0;
    raceModifiers.mirrorSteer = Boolean(activeChaos?.mirrorSteer);
    raceModifiers.allowUltimates = !this.isTimeTrial && this.phase === 'RACING';
    raceModifiers.cameraFocusPos = this.playerKart?.position;

    const hazards = this.hazardsBuf;
    this.itemManager.fillHazardPositions(hazards);
    for (const mw of this.builtTrack.mowers) {
      hazards.push(mw.position);
    }
    if (this.builtTrack.mutation.active) {
      for (const hz of this.builtTrack.mutation.hazards) {
        hazards.push(hz.position);
      }
    }
    if (this.ultimateFx) {
      for (const uh of this.ultimateFx.hazards) {
        hazards.push(uh.position);
      }
    }
    this.skidTick++;

    for (const kart of this.karts) {
      let ctrl: ControlInput;
      let speedMult = 1.0;

      if (kart.isPlayer && this.phase === 'RACING' && !kart.finished) {
        ctrl = playerInput;
      } else if (kart === this.player2Kart && player2Input && this.phase === 'RACING' && !kart.finished) {
        ctrl = player2Input;
      } else {
        const ai = this.aiControllers.get(kart.id)!;
        const res = ai.computeInput(
          dt,
          kart,
          this.playerKart,
          this.karts,
          hazards,
          this.spline,
          this.settings.rubberBanding,
        );
        ctrl = res.input;
        speedMult = this.phase === 'DEMO' ? 0.85 : res.rubberBandMult;
      }

      if (this.phase === 'RACING') {
        if (ctrl.hornPressed && kart.isPlayer && this.hornCooldownP1 <= 0) {
          this.hornCooldownP1 = 0.7;
          this.triggerKartHorn(kart);
        } else if (ctrl.hornPressed && kart === this.player2Kart && this.hornCooldownP2 <= 0) {
          this.hornCooldownP2 = 0.7;
          this.triggerKartHorn(kart);
        }
      }

      if (this.phase !== 'DEMO') {
        const itemEvs = this.itemManager.handleKartItemInput(kart, ctrl, this.karts, this.spline);
        this.handleItemEvents(itemEvs);

        // Midlife Crisis Character Ultimate Trigger!
        if (ctrl.ultimatePressed && !this.isTimeTrial && kart.crisisMeter >= 100 && kart.ultimateTimer <= 0) {
          this.triggerKartUltimate(kart);
        }
      }

      const proj = kart.step(dt, this.raceTime, ctrl, this.spline, this.builtTrack, speedMult, this.karts, raceModifiers);

      // Continuous active Ultimate effects (Big Rick's Propane Trail, Debra's 3 Zumba Shockwaves, Vern's V8 Exhaust!)
      if (this.phase === 'RACING' && kart.ultimateTimer > 0 && this.ultimateFx) {
        if (kart.ultimateRacerId === 'rick') {
          kart.propaneTrailAccum += dt;
          if (kart.propaneTrailAccum >= 0.28) {
            kart.propaneTrailAccum = 0;
            _fxPos.set(
              kart.position.x - Math.sin(kart.heading) * 3.1,
              kart.position.y,
              kart.position.z - Math.cos(kart.heading) * 3.1,
            );
            this.ultimateFx.spawnPropanePuff(kart.id, _fxPos);
          }
        } else if (kart.ultimateRacerId === 'debra') {
          const metaDur = getUltimateMeta('debra').duration;
          const elapsed = metaDur - kart.ultimateTimer;
          const desiredPulse = Math.min(3, Math.floor(elapsed / 0.95) + 1);
          if (desiredPulse > kart.zumbaPulseCount) {
            kart.zumbaPulseCount = desiredPulse;
            this.ultimateFx.spawnPulseRing(kart.position, 0xa3e635, 17, 0.56);
            if (kart.isPlayer) this.audio.playSuperHorn();
            for (const rival of this.karts) {
              if (rival.id === kart.id || rival.isInvincible()) continue;
              if (rival.position.distanceToSquared(kart.position) < 250) {
                rival.verticalVel = 15.5;
                rival.isGrounded = false;
                rival.triggerSpinout(1.0, true);
              }
            }
          }
        } else if (kart.ultimateRacerId === 'vern' && Math.random() < 0.72) {
          const backX = kart.position.x - Math.sin(kart.heading) * 2.2;
          const backZ = kart.position.z - Math.cos(kart.heading) * 2.2;
          _fxPos.set(backX, kart.position.y + 0.85, backZ);
          _fxVel.set((Math.random() - 0.5) * 4, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 4);
          this.particles.emit(_fxPos, _fxVel, Math.random() < 0.5 ? 0xf59e0b : 0xef4444, 0.95, 0.35);
        }
      }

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

      // Final-Lap World Mutation trigger (fires as soon as leader or player hits Final Lap; disabled in Time Trials!)
      if (
        this.phase === 'RACING' &&
        !this.isTimeTrial &&
        !this.builtTrack.mutation.active &&
        kart.lap >= this.spline.config.laps
      ) {
        this.activateWorldMutation();
      }

      if (this.phase !== 'DEMO') {
        for (const ev of kart.events) {
          if (kart.isPlayer) {
            if (ev === 'boost') {
              this.audio.playBoost();
              this.input.rumble(0.22, 0.4, 120);
              this.particles.burst(kart.position, 0x38bdf8, 10, 9, 0.9);
            } else if (ev === 'hop') {
              this.audio.playHop();
            } else if (ev === 'seat_swap') {
              this.audio.playSeatSwap();
              this.input.rumble(0.18, 0.32, 95);
              this.particles.burst(kart.position, 0xfacc15, 10, 8, 0.75);
              this.showAnnouncement(`SWAP: ${kart.racer.name.toUpperCase()} DRIVING!`, 1.15);
              this.onBroadcast?.({
                tag: 'TANDEM SWAP',
                text: CHYRON_QUIPS.seatSwap(kart.racer.name, kart.coPilot?.name ?? 'Co-Pilot'),
                color: '#38bdf8',
                priority: 1,
              });
            } else if (ev === 'glide_open') {
              this.audio.playGliderOpen();
              this.input.rumble(0.15, 0.35, 130);
              this.particles.burst(kart.position, 0x38bdf8, 14, 12, 0.95);
              this.showAnnouncement('✈️ GLIDER DEPLOYED!', 1.15);
            } else if (ev === 'sky_ring') {
              this.audio.playSkyRing();
              this.input.rumble(0.28, 0.55, 150);
              this.particles.burst(kart.position, 0xfacc15, 18, 14, 1.1);
              this.showAnnouncement('✨ SKY RING BOOST!!', 1.25);
              this.onBroadcast?.({
                tag: 'AIRBORNE',
                text: CHYRON_QUIPS.skyRing(kart.racer.name),
                color: '#facc15',
                priority: 2,
              });
            } else if (ev === 'geyser_launch') {
              this.audio.playGliderOpen();
              this.input.rumble(0.35, 0.5, 160);
              this.particles.burst(kart.position, 0x38bdf8, 22, 16, 1.2);
              this.showAnnouncement('💦 SPRINKLER GEYSER LAUNCH!', 1.35);
            } else if (ev.startsWith('mutation_hit:')) {
              const hazardName = ev.slice('mutation_hit:'.length);
              this.audio.playHit();
              this.input.rumble(0.85, 0.65, 240);
              this.chaseCam.addShake(1.05, 0.42);
              this.hitStopTimer = Math.max(this.hitStopTimer, 0.052);
              this.showAnnouncement(`WRECKED BY ${hazardName.toUpperCase()}!`, 1.45);
              this.onBroadcast?.({
                tag: 'WRECK',
                text: CHYRON_QUIPS.mutationHit(kart.racer.name, hazardName),
                color: '#ef4444',
                priority: 2,
              });
            } else if (ev === 'trick') {
              this.audio.playTrick(kart.racer.voicePitch);
              this.input.rumble(0.2, 0.45, 110);
              this.particles.burst(kart.position, 0xfacc15, 14, 12, 1.0);
              this.showAnnouncement('TRICK BOOST!!', 1.1);
            } else if (ev === 'slipstream') {
              this.audio.playSlipstream();
              this.input.rumble(0.22, 0.42, 125);
              this.particles.burst(kart.position, 0xe0f2fe, 12, 10, 0.9);
              this.showAnnouncement('SLIPSTREAM BOOST!', 1.2);
            } else if (ev === 'drift_tier_1') {
              this.audio.playDriftTier(1);
              this.input.rumble(0.14, 0.25, 80);
            } else if (ev === 'drift_tier_2') {
              this.audio.playDriftTier(2);
              this.input.rumble(0.24, 0.4, 110);
              this.showAnnouncement('SUPER MINI-TURBO!', 0.95);
            } else if (ev === 'drift_tier_3') {
              this.audio.playDriftTier(3);
              this.input.rumble(0.38, 0.6, 150);
              this.audio.playCharacterBark(kart.racer.voicePitch, 'cheer');
              this.showAnnouncement('ULTRA MINI-TURBO!!', 1.15);
            } else if (ev === 'coin') {
              this.audio.playCoin();
              this.particles.burst(kart.position, 0xfacc15, 6, 8, 0.7);
            } else if (ev === 'hit') {
              this.audio.playHit();
              this.input.rumble(0.75, 0.55, 210);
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
              this.input.rumble(0.95, 0.75, 280);
              this.audio.playCharacterBark(kart.racer.voicePitch, 'hit');
              this.chaseCam.addShake(1.1, 0.45);
              this.hitStopTimer = Math.max(this.hitStopTimer, 0.055);
              this.showAnnouncement('SQUISHED BY THWOMP!', 1.3);
            } else if (ev === 'lap') {
              this.audio.playLap(false);
              this.showAnnouncement(`LAP ${kart.lap} / ${this.spline.config.laps}`, 1.7);
              if (this.chaosState.enabled) {
                this.rollChaosMutator(kart.lap);
              }
            } else if (ev === 'final_lap') {
              this.audio.playLap(true);
              this.audio.setFinalLapMusic();
              this.showAnnouncement('FINAL LAP!!', 2.2);
              if (this.chaosState.enabled) {
                this.rollChaosMutator(kart.lap);
              }
              if (!this.isTimeTrial && !this.builtTrack.mutation.active) {
                this.activateWorldMutation();
              }
            } else if (ev === 'finish') {
              this.handlePlayerFinish(kart);
            } else if (ev === 'fall') {
              this.audio.playSlip();
              this.showAnnouncement('LAKITU RESCUE!', 1.3);
            } else if (ev === 'anti_grav_enter') {
              this.audio.playAntiGravEnter();
              this.input.rumble(0.18, 0.35, 110);
              this.particles.burst(kart.position, 0x38bdf8, 16, 12, 0.9);
              this.showAnnouncement('🌀 ANTI-GRAVITY!', 1.25);
            } else if (ev === 'spin_boost') {
              this.audio.playSpinBoost();
              this.input.rumble(0.32, 0.55, 140);
              this.particles.burst(kart.position, 0x38bdf8, 22, 16, 1.15);
              this.ultimateFx?.spawnPulseRing(kart.position, 0x38bdf8, 7.6, 0.36);
              this.showAnnouncement('🌀 SPIN BOOST!!', 1.25);
            } else if (ev.startsWith('shortcut:')) {
              const scName = ev.slice('shortcut:'.length);
              this.audio.playShortcut();
              this.input.rumble(0.26, 0.48, 130);
              this.particles.burst(kart.position, 0x4ade80, 18, 13, 1.0);
              this.showAnnouncement(`⚡ SHORTCUT! ${scName.toUpperCase()}`, 1.45);
            } else if (ev === 'wall_scrape') {
              this.audio.playWallScrape();
              this.input.rumble(0.22, 0.32, 85);
              this.particles.burst(kart.position, 0xfef08a, 10, 11, 0.72);
            }
          }
        }
      }

      if (kart.bulletTimer > 0 && Math.random() < 0.75) {
        const backX = kart.position.x - Math.sin(kart.heading) * 3.4;
        const backZ = kart.position.z - Math.cos(kart.heading) * 3.4;
        _fxPos.set(backX, kart.position.y + 1.3, backZ);
        _fxVel.set((Math.random() - 0.5) * 5, 2 + Math.random() * 3, (Math.random() - 0.5) * 5);
        this.particles.emit(_fxPos, _fxVel, Math.random() < 0.5 ? 0xf97316 : 0x475569, 1.25, 0.38);
      } else if (kart.driftTier > 0 && kart.isGrounded && Math.random() < 0.65) {
        const col = kart.driftTier === 1 ? 0x38bdf8 : kart.driftTier === 2 ? 0xfb923c : 0xf0abfc;
        const backX = kart.position.x - Math.sin(kart.heading) * 1.6;
        const backZ = kart.position.z - Math.cos(kart.heading) * 1.6;
        _fxPos.set(backX, kart.position.y + 0.38, backZ);
        _fxVel.set((Math.random() - 0.5) * 6.5, 3.2 + Math.random() * 3.2, (Math.random() - 0.5) * 6.5);
        this.particles.emit(_fxPos, _fxVel, col, 0.8 + kart.driftTier * 0.14, 0.32);
      } else if (kart.isAntiGrav && kart.speed > 20 && Math.random() < 0.38) {
        const side = Math.random() < 0.5 ? -1.15 : 1.15;
        const fwdX = Math.sin(kart.heading);
        const fwdZ = Math.cos(kart.heading);
        _fxPos.set(
          kart.position.x - fwdX * 0.4 - fwdZ * side,
          kart.position.y + 0.25,
          kart.position.z - fwdZ * 0.4 + fwdX * side,
        );
        _fxVel.set(-fwdX * 5 + (Math.random() - 0.5) * 2.5, 0.8 + Math.random() * 1.2, -fwdZ * 5 + (Math.random() - 0.5) * 2.5);
        this.particles.emit(_fxPos, _fxVel, 0x38bdf8, 0.52, 0.28);
      } else if (kart.isDrafting && Math.random() < 0.45) {
        _fxPos.set(
          kart.position.x + (Math.random() - 0.5) * 2.2,
          kart.position.y + 1.0,
          kart.position.z + (Math.random() - 0.5) * 2.2,
        );
        _fxVel.set(-Math.sin(kart.heading) * 14, 0.5, -Math.cos(kart.heading) * 14);
        this.particles.emit(_fxPos, _fxVel, 0xe0f2fe, 0.42, 0.22);
      }
    }

    // Update 3D Ultimate Hazards (Barb's Citation Cones, Big Rick's Propane Fire Trail) & check hits!
    if (this.ultimateFx) {
      this.ultimateFx.update(dt, this.spline);
      for (let hi = this.ultimateFx.hazards.length - 1; hi >= 0; hi--) {
        const hz = this.ultimateFx.hazards[hi];
        let consumed = false;
        for (const k of this.karts) {
          if (k.id === hz.ownerId || k.isInvincible() || k.invulnTimer > 0) continue;
          const dx = k.position.x - hz.position.x;
          const dz = k.position.z - hz.position.z;
          const minD = hz.radius + 1.1;
          if (dx * dx + dz * dz < minD * minD && Math.abs(k.position.y - hz.position.y) < 3.0) {
            k.triggerSpinout(1.25, true);
            this.particles.burst(k.position, hz.kind === 'citation_cone' ? 0xec4899 : 0xf97316, 16, 12, 1.1);
            if (k.isPlayer) {
              this.audio.playHit();
              this.chaseCam.addShake(0.95, 0.35);
            }
            consumed = true;
            break;
          }
        }
        if (consumed) {
          this.ultimateFx.removeHazardAt(hi);
        }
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

    // Kart-to-Kart collisions (scaled for Kaiju Karts + MK8 Anti-Gravity Bump Spin-Boosts!)
    const scaleRadiusMult = raceModifiers.kartScale ?? 1.0;
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i];
        const b = this.karts[j];
        if (a.towTimer > 0 || b.towTimer > 0) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const distSq = dx * dx + dz * dz;
        const minDist = (a.bulletTimer > 0 || b.bulletTimer > 0 ? 3.4 : 2.65) * scaleRadiusMult;
        if (distSq < minDist * minDist && distSq > 0.0001 && Math.abs(a.position.y - b.position.y) < 2.4 * scaleRadiusMult) {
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
          } else if (a.isAntiGrav || b.isAntiGrav) {
            // Iconic MK8 Anti-Gravity Bump Spin-Boost: bumping rivals grants BOTH karts a cyan Spin-Boost!
            const spunA = a.triggerSpinBoost(raceModifiers.allowUltimates !== false);
            const spunB = b.triggerSpinBoost(raceModifiers.allowUltimates !== false);
            if ((spunA && a.isPlayer) || (spunB && b.isPlayer)) {
              const pKart = a.isPlayer ? a : b;
              this.audio.playSpinBoost();
              this.input.rumble(0.32, 0.55, 140);
              this.particles.burst(pKart.position, 0x38bdf8, 22, 16, 1.15);
              this.ultimateFx?.spawnPulseRing(pKart.position, 0x38bdf8, 7.6, 0.36);
              this.showAnnouncement('🌀 SPIN BOOST!!', 1.25);
            }
          }
        }
      }
    }

    if (this.phase !== 'DEMO') {
      const itemEvents = this.itemManager.update(dt, this.raceTime, this.karts, this.spline, {
        shellStorm: Boolean(activeChaos?.shellStorm),
      });
      this.handleItemEvents(itemEvents);
    }

    this.updateRankings();

    // Track player spinouts & emit Rival Trash-Talk when an AI overtakes the player!
    if (this.phase === 'RACING' && this.playerKart) {
      const spinning = this.playerKart.spinoutTimer > 0;
      if (spinning && !this.prevHitFlashActive) {
        this.playerSpinouts++;
      }
      this.prevHitFlashActive = spinning;
    }

    // Big animated "1ST!" banner + celebratory bark + Broadcast Chyron on taking the lead!
    if (this.firstPlaceBurstTimer > 0) {
      this.firstPlaceBurstTimer = Math.max(0, this.firstPlaceBurstTimer - dt);
    }
    if (this.phase === 'RACING' && !this.isTimeTrial && this.playerKart) {
      if (this.prevPlayerRank > 1 && this.playerKart.rank === 1 && this.raceTime > 2.5) {
        this.firstPlaceBurstTimer = 1.65;
        this.audio.playCharacterBark(this.playerKart.racer.voicePitch, 'overtake');
        this.onBroadcast?.({
          tag: 'NEW LEADER',
          text: CHYRON_QUIPS.takeLead(this.playerKart.racer.name),
          color: '#facc15',
          priority: 2,
          speak: true,
        });
      } else if (this.playerKart.rank > this.prevPlayerRank && this.raceTime > 4.0) {
        const passer = this.karts.find(
          (k) => !k.isPlayer && k !== this.player2Kart && k.rank === this.playerKart.rank - 1,
        );
        if (passer && passer.position.distanceToSquared(this.playerKart.position) < 900) {
          this.emitTrashTalk(passer.racer, 'overtake');
        }
      }
      this.prevPlayerRank = this.playerKart.rank;
    }

    this.updateLakitu(0, false);
    this.updateDynamicLights();
    this.builtTrack.updateVisuals(this.raceTime, dt);
    this.emitAmbientWorldParticles();
    this.particles.update(dt);

    if (this.phase === 'RACING') {
      this.replayRecorder.recordStep(dt, this.karts);
      this.audio.updateEngine(
        this.playerKart.speed / this.playerKart.tuning.maxSpeed,
        this.playerKart.driftDir !== 0,
        this.playerKart.boostTimer > 0 || this.playerKart.isInvincible() || this.playerKart.ultimateTimer > 0,
        true,
        this.playerKart.driftTier,
      );
      this.audio.setStarMusic(this.playerKart.starTimer > 0);
    } else {
      this.audio.updateEngine(0, false, false, false, 0);
    }

    if (this.photoFinishTimer > 0) {
      const progress = 1 - this.photoFinishTimer / Math.max(0.1, this.photoFinishMax);
      this.chaseCam.updatePhotoFinish(dt * 4, this.playerKart, progress);
    } else {
      this.chaseCam.update(
        dt,
        this.playerKart,
        this.phase === 'RACING' && playerInput.rearView,
        this.phase === 'DEMO' || this.phase === 'FINISHED',
        this.raceTime,
        undefined,
        this.phase === 'FINISHED' && this.resultsSidebarOpen,
      );
    }
    if (this.player2Kart) {
      this.chaseCam2.update(
        dt,
        this.player2Kart,
        this.phase === 'RACING' && Boolean(player2Input?.rearView),
        this.phase === 'DEMO' || this.phase === 'FINISHED',
        this.raceTime,
      );
    }

    if (this.phase === 'FINISHED') {
      this.finishDelayTimer -= dt;
      if (this.finishDelayTimer <= 0 && this.photoFinishTimer <= 0) {
        this.finishDelayTimer = 9999;
        this.resultsSidebarOpen = true;
        const results = this.buildFinalResults();
        this.onRaceComplete(
          results,
          this.playerKart.bestLapTime,
          this.playerKart.finishTime || this.raceTime,
          this.capturedPolaroid,
        );
      }
    }
  }

  private rollChaosMutator(lap: number) {
    const next = rollNextChaosMutator(this.chaosState.current?.id ?? null);
    this.chaosState.current = next;
    this.chaosState.spinTimer = 1.5;
    this.audio.playMutatorRoll();
    this.showAnnouncement(`${next.icon} ${next.name}!`, 2.0);
    this.onBroadcast?.({
      tag: `CHAOS LAP ${lap}`,
      text: CHYRON_QUIPS.chaosRoll(next.name, next.shortDesc),
      color: next.color,
      priority: 3,
      speak: true,
    });
  }

  private activateWorldMutation() {
    if (!this.builtTrack || this.builtTrack.mutation.active) return;
    this.builtTrack.mutation.activate(this.raceTime);
    const meta = this.builtTrack.mutation.meta;
    this.audio.playMutationSiren();
    this.chaseCam.addShake(1.1, 0.55);
    this.showAnnouncement(`⚡ ${meta.title}`, 2.6);

    // Mario Circuit Twilight Grand Prix shifts sunset lighting warm golden dusk!
    if (this.spline.config.id === 'mario_circuit') {
      this.sunLight.color.setHex(0xff9e44);
      this.sunLight.intensity = 1.25;
      this.hemiLight.color.setHex(0x818cf8);
      this.hemiLight.groundColor.setHex(0x312e81);
      this.rimLight.color.setHex(0xfde047);
      this.rimLight.intensity = 1.15;
    }

    this.onBroadcast?.({
      tag: 'WORLD MUTATION',
      text: CHYRON_QUIPS.mutation(meta.title, meta.subtitle),
      color: meta.color,
      priority: 3,
      speak: true,
    });
  }

  private triggerKartUltimate(kart: Kart) {
    if (!this.ultimateFx || !this.particles) return;
    const meta = getUltimateMeta(kart.racer.id);
    kart.crisisMeter = 0;
    kart.ultimateTimer = meta.duration;
    kart.ultimateRacerId = kart.racer.id;
    kart.propaneTrailAccum = 0;
    kart.zumbaPulseCount = 0;

    this.particles.burst(kart.position, meta.hex, 24, 15, 1.35);
    if (kart.isPlayer || kart.position.distanceToSquared(this.playerKart.position) < 2500) {
      this.audio.playUltimate(kart.racer.voicePitch);
    }
    if (kart.isPlayer) {
      this.playerUltimatesUsed++;
      this.chaseCam.addShake(0.75, 0.3);
      this.showAnnouncement(`${meta.icon} ${meta.name}`, 2.1);
    }

    this.onBroadcast?.({
      tag: 'ULTIMATE!',
      text: CHYRON_QUIPS.ultimate(kart.racer.name, meta.name),
      color: meta.color,
      priority: 3,
      speak: kart.isPlayer,
    });

    const id = kart.racer.id;
    if (id === 'barb') {
      this.ultimateFx.spawnCitationWave(kart.id, kart.position, kart.heading);
      this.ultimateFx.spawnPulseRing(kart.position, 0xec4899, 14, 0.5);
      // HOA Fine: confiscate up to 3 coins from rivals within 24m!
      for (const rival of this.karts) {
        if (rival.id === kart.id) continue;
        if (rival.position.distanceToSquared(kart.position) < 576 && rival.coins > 0) {
          const fine = Math.min(3, rival.coins);
          rival.coins -= fine;
          kart.coins = Math.min(10, kart.coins + fine);
        }
      }
    } else if (id === 'rick') {
      kart.triggerBoost(2.0, 1.38, false);
      const backPos = kart.position
        .clone()
        .add(new THREE.Vector3(-Math.sin(kart.heading) * 3.0, 0, -Math.cos(kart.heading) * 3.0));
      this.ultimateFx.spawnPropanePuff(kart.id, backPos);
    } else if (id === 'gary') {
      this.ultimateFx.spawnPulseRing(kart.position, 0x22c55e, 11, 0.48);
      kart.triggerBoost(1.6, 1.3, false);
    } else if (id === 'brenda') {
      this.ultimateFx.spawnPulseRing(kart.position, 0xa855f7, 12, 0.45);
      kart.triggerBoost(2.2, 1.35, false);
    } else if (id === 'carl') {
      // PIVOT TABLE!: Warp +35 meters straight down the track spline!
      this.ultimateFx.spawnPulseRing(kart.position, 0x2563eb, 13, 0.52);
      const stepLen = this.spline.totalLength / this.spline.sampleCount;
      const jumpSteps = Math.max(4, Math.round(35 / Math.max(0.5, stepLen)));
      const destIdx = (kart.splineIndex + jumpSteps) % this.spline.sampleCount;
      const destFrame = this.spline.frames[destIdx];
      kart.position.copy(destFrame.position);
      kart.heading = Math.atan2(destFrame.tangent.x, destFrame.tangent.z);
      kart.splineIndex = destIdx;
      kart.lastSafeIndex = destIdx;
      kart.trackT = destIdx / this.spline.sampleCount;
      kart.lateral = 0;
      kart.verticalVel = 2.5;
      kart.syncMesh();
      this.ultimateFx.spawnPulseRing(kart.position, 0x38bdf8, 15, 0.56);
      this.particles.burst(kart.position, 0x38bdf8, 22, 14, 1.15);
      kart.triggerBoost(1.2, 1.32, false);
    } else if (id === 'debra') {
      kart.triggerBoost(1.8, 1.24, false);
      // Immediate first Zumba shockwave (pulses 2 & 3 fire staggered in stepSimulation)
      kart.zumbaPulseCount = 1;
      this.ultimateFx.spawnPulseRing(kart.position, 0xa3e635, 17, 0.56);
      for (const rival of this.karts) {
        if (rival.id === kart.id || rival.isInvincible()) continue;
        if (rival.position.distanceToSquared(kart.position) < 250) {
          rival.verticalVel = 15.5;
          rival.isGrounded = false;
          rival.triggerSpinout(1.0, true);
        }
      }
    } else if (id === 'vern') {
      kart.triggerBoost(meta.duration, 1.48, false);
      this.ultimateFx.spawnPulseRing(kart.position, 0xf59e0b, 13, 0.45);
    } else if (id === 'linda') {
      // EXTREME COUPONER!: Steal item from rival ahead & double its uses!
      const aheadRivals = this.karts
        .filter((k) => k.id !== kart.id && k.rank < kart.rank && k.heldItem)
        .sort((a, b) => b.rank - a.rank);
      const victim = aheadRivals[0] ?? this.karts.find((k) => k.id !== kart.id && k.heldItem);
      if (victim && victim.heldItem) {
        const stolen = { type: victim.heldItem.type, uses: Math.min(6, victim.heldItem.uses * 2) };
        victim.heldItem = null;
        victim.isTrailing = false;
        kart.rouletteTimer = 0;
        kart.pendingItem = null;
        kart.heldItem = stolen;
        this.ultimateFx.spawnPulseRing(victim.position, 0x14b8a6, 12, 0.5);
        this.ultimateFx.spawnPulseRing(kart.position, 0x14b8a6, 12, 0.5);
      } else {
        kart.rouletteTimer = 0;
        kart.pendingItem = null;
        kart.heldItem = { type: 'triple_red_shells', uses: 3 };
        this.ultimateFx.spawnPulseRing(kart.position, 0x14b8a6, 12, 0.5);
      }
    }
  }

  private handlePlayerFinish(kart: Kart) {
    this.audio.playFinish();
    if (kart.rank === 1 || this.isTimeTrial) {
      this.audio.playCharacterBark(kart.racer.voicePitch, 'win');
    }
    this.audio.stopMusic();
    this.phase = 'FINISHED';

    // Compute finish margin against closest rival for Photo-Finish detection (< 0.6s!)
    const finishSec = kart.finishTime || this.raceTime;
    let closestMargin = Infinity;
    if (!this.isTimeTrial) {
      for (const other of this.karts) {
        if (other.id === kart.id) continue;
        if (other.finished) {
          closestMargin = Math.min(closestMargin, Math.abs(finishSec - other.finishTime));
        } else {
          const distGap = Math.abs(kart.getProgressScore() - other.getProgressScore()) * this.spline.totalLength;
          const estGapSec = distGap / Math.max(24, other.speed);
          closestMargin = Math.min(closestMargin, estGapSec);
        }
      }
    }

    const isPhotoFinish = !this.isTimeTrial && closestMargin < 0.6;
    if (isPhotoFinish) {
      this.photoFinishTimer = 1.35;
      this.photoFinishMax = 1.35;
      this.photoFinishFlash = 1.0;
      this.finishDelayTimer = 0.65;
      this.audio.playShutter();
      this.showAnnouncement('📸 PHOTO FINISH!!', 2.8);
      this.onBroadcast?.({
        tag: 'PHOTO FINISH!',
        text: CHYRON_QUIPS.photoFinish(kart.racer.name, closestMargin),
        color: '#ef4444',
        priority: 3,
        speak: true,
      });
    } else {
      this.finishDelayTimer = 2.3;
      if (this.isTimeTrial) {
        const beatGhost = saveGhostIfFaster(
          this.spline.config.id,
          kart.racer.id,
          finishSec,
          this.ghostRecorder.getSamples(),
        );
        this.showAnnouncement(beatGhost ? 'NEW GHOST RECORD!!' : 'TIME TRIAL FINISH!', 3.0);
      } else {
        this.showAnnouncement(`FINISH! #${kart.rank}`, 3.0);
      }
    }

    // Queue crisp Polaroid snapshot capture right after next WebGL render!
    const mins = Math.floor(finishSec / 60);
    const rem = finishSec % 60;
    const whole = Math.floor(rem);
    const hundredths = Math.floor((rem - whole) * 100);
    const timeFormatted = `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
    this.pendingPolaroidCapture = {
      trackName: this.spline.config.name,
      racerName: kart.racer.name,
      coPilotName: kart.coPilot?.name,
      rank: kart.rank,
      timeFormatted,
      isPhotoFinish,
      marginSec: isPhotoFinish ? closestMargin : 0,
    };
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
          // Nearby rival taunts the player on hit!
          const attacker = this.karts.find(
            (k) => !k.isPlayer && k !== this.player2Kart && k.position.distanceToSquared(this.playerKart.position) < 900,
          );
          if (attacker) this.emitTrashTalk(attacker.racer, 'hit');
        } else {
          this.playerItemHits++;
        }
      } else if (ev.type === 'slip') {
        if (ev.position) this.particles.burst(ev.position, 0xfacc15, 12, 10, 1.0);
        if (ev.isPlayer) {
          this.audio.playSlip();
          this.chaseCam.addShake(0.5, 0.25);
        } else {
          this.playerItemHits++;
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
        const leader = this.karts.find((k) => k.rank === 1);
        if (leader) {
          this.onBroadcast?.({
            tag: 'BLUE SHELL!',
            text: CHYRON_QUIPS.blueShell(leader.racer.name),
            color: '#3b82f6',
            priority: 3,
            speak: true,
          });
        }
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
    const sorted = this.sortedKartsBuf;
    sorted.length = this.karts.length;
    for (let i = 0; i < this.karts.length; i++) {
      sorted[i] = this.karts[i];
    }
    sorted.sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.getProgressScore() - a.getProgressScore();
    });
    for (let idx = 0; idx < sorted.length; idx++) {
      sorted[idx].rank = idx + 1;
    }
  }

  private buildFinalResults(): RaceResultEntry[] {
    if (this.isBattleMode) {
      this.updateBattleRankings();
      const sorted = [...this.karts].sort((a, b) => a.rank - b.rank);
      return sorted.map((k, idx) => ({
        racer: k.racer,
        coPilot: k.coPilot,
        isPlayer: k.isPlayer,
        isPlayer2: k === this.player2Kart,
        rank: idx + 1,
        finishTime: 90 - this.battleTimer,
        pointsAwarded: GP_POINTS[idx] ?? 1,
        battleScore: this.battleScores.get(k.id) ?? 0,
        balloonsLeft: this.battleBalloons.get(k.id) ?? 0,
      }));
    }
    const sorted = [...this.karts].sort((a, b) => a.rank - b.rank);
    const playerTime = this.playerKart.finishTime || this.raceTime;
    return sorted.map((k, idx) => {
      const estTime = k.finished
        ? k.finishTime
        : playerTime + Math.max(0.4, (this.playerKart.getProgressScore() - k.getProgressScore()) * 22);
      return {
        racer: k.racer,
        coPilot: k.coPilot,
        isPlayer: k.isPlayer,
        isPlayer2: k === this.player2Kart,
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
    this.mowerPosBuf.length = 0;
    if (this.builtTrack) {
      for (let i = 0; i < this.builtTrack.mowers.length; i++) {
        this.mowerPosBuf.push(this.builtTrack.mowers[i].position);
      }
    }
    const mut = this.builtTrack?.mutation;
    if (mut) {
      mut.fillVehiclePositions(this.mutVehiclePosBuf);
    } else {
      this.mutVehiclePosBuf.length = 0;
    }

    let battleBalloonsObj: Record<string, number> | undefined;
    let battleScoresObj: Record<string, number> | undefined;
    if (this.isBattleMode) {
      battleBalloonsObj = {};
      battleScoresObj = {};
      for (const k of this.karts) {
        battleBalloonsObj[String(k.id)] = this.battleBalloons.get(k.id) ?? 0;
        battleScoresObj[String(k.id)] = this.battleScores.get(k.id) ?? 0;
      }
    }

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
      player2: this.player2Kart,
      splitScreen: this.isSplitScreen,
      battleMode: this.isBattleMode,
      battleTimer: this.isBattleMode ? this.battleTimer : undefined,
      battleBalloons: battleBalloonsObj,
      battleScores: battleScoresObj,
      trashTalk: this.trashTalk ? { ...this.trashTalk } : null,
      weather: this.currentWeather,
      mirrorMode: this.isMirrorMode,
      photoMode: this.photoMode,
      replayActive: this.replayActive,
      karts: this.karts,
      lightningFlash: this.itemManager?.lightningFlash ?? 0,
      incomingThreat,
      firstPlaceBurst: this.firstPlaceBurstTimer > 0,
      hasGhost: Boolean(this.ghostPlayer),
      ghostPos,
      mowerPositions: this.mowerPosBuf,
      mutationActive: Boolean(mut?.active),
      mutationTitle: mut?.meta.title ?? '',
      mutationSubtitle: mut?.meta.subtitle ?? '',
      mutationColor: mut?.meta.color ?? '#f59e0b',
      mutationVehiclePositions: this.mutVehiclePosBuf,
      chaosState: this.chaosState,
      photoFinishFlash: this.photoFinishFlash,
      photoFinishActive: this.photoFinishTimer > 0,
      allowUltimates: !this.isTimeTrial,
      gamepadConnected: this.input.isGamepadConnected(),
      gamepadGlyphStyle: this.input.getResolvedGlyphStyle(),
    });
  }

  // ==================== DEV / AUTOMATED TEST HOOKS ====================

  public debugSkipCountdown() {
    if (this.phase === 'COUNTDOWN') {
      this.countdownTimer = 0.01;
      this.phase = 'RACING';
      this.raceTime = 0;
      this.lastCountdownText = '';
      if (this.chaosState.enabled && !this.chaosState.current) {
        this.rollChaosMutator(1);
      }
      this.chaseCam.reset(this.playerKart);
      if (this.player2Kart) {
        this.chaseCam2.reset(this.player2Kart);
      }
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
    this.playerKart.isGliding = false;
    this.playerKart.glidePitch = 0;
    this.playerKart.verticalVel = 0;
    this.playerKart.isGrounded = true;
    if (speed !== undefined) {
      this.playerKart.speed = speed;
    }
    this.playerKart.syncMesh();
    this.chaseCam.reset(this.playerKart);
    this.renderer.shadowMap.needsUpdate = true;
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

  public debugTriggerUltimate() {
    if (!this.playerKart || this.isTimeTrial) return false;
    this.playerKart.crisisMeter = 100;
    this.playerKart.ultimateTimer = 0;
    this.triggerKartUltimate(this.playerKart);
    return true;
  }

  public debugSwapSeat() {
    if (!this.playerKart) return false;
    this.playerKart.swapCooldown = 0;
    return this.playerKart.swapSeat();
  }

  public debugTriggerMutation() {
    if (!this.builtTrack || this.isTimeTrial) return false;
    this.activateWorldMutation();
    return true;
  }

  public debugSetChaosMutator(id: ChaosMutatorId) {
    this.chaosState.enabled = true;
    this.chaosState.current = getChaosMutatorById(id);
    this.chaosState.spinTimer = 0.8;
    return this.chaosState.current;
  }

  public debugTeleportToGlideRamp(index = 0) {
    if (!this.builtTrack || !this.playerKart) return false;
    const ramp = this.builtTrack.glideRamps[index] ?? this.builtTrack.glideRamps[0];
    if (!ramp) return false;
    this.debugTeleport(ramp.t, ramp.lateral, 56);
    this.playerKart.isGliding = true;
    this.playerKart.glideTimer = 0.45;
    this.playerKart.glidePitch = 0.25;
    this.playerKart.verticalVel = 7.5;
    this.playerKart.isGrounded = false;
    this.playerKart.position.y += 4.2;
    this.playerKart.syncMesh();
    return true;
  }

  public debugTriggerPhotoFinish(quickResults = false) {
    if (!this.playerKart || !this.spline) return null;
    this.playerKart.finished = true;
    this.playerKart.finishTime = this.raceTime || 42.18;
    this.photoFinishTimer = quickResults ? 0 : 1.2;
    this.photoFinishMax = 1.2;
    this.photoFinishFlash = quickResults ? 0 : 1.0;
    this.phase = 'FINISHED';
    this.finishDelayTimer = quickResults ? 0.05 : 1.5;
    this.pendingPolaroidCapture = {
      trackName: this.spline.config.name,
      racerName: this.playerKart.racer.name,
      coPilotName: this.playerKart.coPilot?.name,
      rank: 1,
      timeFormatted: '00:42.18',
      isPhotoFinish: true,
      marginSec: 0.084,
    };
    return true;
  }

  public debugGetPolaroid() {
    return this.capturedPolaroid;
  }

  public debugSetupAIShieldTest() {
    if (!this.spline || !this.playerKart || this.karts.length < 2) return null;
    const aiKart = this.karts.find((k) => !k.isPlayer);
    if (!aiKart) return null;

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

    this.playerKart.rouletteTimer = 0;
    this.playerKart.heldItem = { type: 'red_shell', uses: 1 };
    this.updateRankings();
    return { aiKartId: aiKart.id, aiName: aiKart.racer.name };
  }

  public debugTeleportToAntiGrav(index = 0) {
    if (!this.spline || !this.playerKart) return false;
    const zones = this.spline.config.antiGravZones;
    if (!zones || zones.length === 0) return false;
    const z = zones[index] ?? zones[0];
    const midT = (z.tStart + z.tEnd) * 0.5;
    this.debugTeleport(midT, 0, 52);
    this.playerKart.isAntiGrav = true;
    this.playerKart.bankAngle = z.bankAngle;
    this.playerKart.syncMesh();
    return true;
  }

  public debugTriggerSpinBoost() {
    if (!this.playerKart) return false;
    this.playerKart.spinBoostCooldown = 0;
    const ok = this.playerKart.triggerSpinBoost(true);
    if (ok) {
      this.audio.playSpinBoost();
      this.particles?.burst(this.playerKart.position, 0x38bdf8, 22, 16, 1.15);
      this.ultimateFx?.spawnPulseRing(this.playerKart.position, 0x38bdf8, 7.6, 0.36);
      this.showAnnouncement('🌀 SPIN BOOST!!', 1.25);
    }
    return ok;
  }

  public debugGetState() {
    return {
      phase: this.phase,
      trackId: this.spline?.config.id ?? null,
      raceTime: this.raceTime,
      renderCalls: this.renderer.info.render.calls,
      renderTriangles: this.renderer.info.render.triangles,
      memoryGeometries: this.renderer.info.memory.geometries,
      memoryTextures: this.renderer.info.memory.textures,
      dpr: this.currentDpr,
      bloomActive: this.postFx.isActive(),
      smoothedFps: Math.round(this.smoothedFps),
      realFps: this.realFps,
      portraits3DLoaded: getLoaded3DPortraitCount(),
      trackPreviewsLoaded: getLoadedTrackPreviewCount(),
      loadedSfxCount: this.audio.getLoadedSfxCount(),
      mowerCount: this.builtTrack?.mowers.length ?? 0,
      sprinklerCount: this.builtTrack?.sprinklers.length ?? 0,
      glideRampCount: this.builtTrack?.glideRamps.length ?? 0,
      skyRingCount: this.builtTrack?.skyRings.length ?? 0,
      spinBumperCount: this.builtTrack?.spinBumpers.length ?? 0,
      mutationActive: Boolean(this.builtTrack?.mutation.active),
      mutationTitle: this.builtTrack?.mutation.meta.title ?? null,
      chaosEnabled: this.chaosState.enabled,
      chaosMutator: this.chaosState.current?.id ?? null,
      photoFinishActive: this.photoFinishTimer > 0,
      hasPolaroid: Boolean(this.capturedPolaroid),
      spotlightActive: this.spotlight.isActive(),
      spotlightYaw: this.spotlight.getYaw(),
      player: this.playerKart
        ? {
            id: this.playerKart.id,
            racerId: this.playerKart.racer.id,
            coPilotId: this.playerKart.coPilot?.id ?? null,
            t: this.playerKart.trackT,
            lateral: this.playerKart.lateral,
            speed: this.playerKart.speed,
            rank: this.playerKart.rank,
            boostTimer: this.playerKart.boostTimer,
            isGliding: this.playerKart.isGliding,
            isAntiGrav: this.playerKart.isAntiGrav,
            bankAngle: this.playerKart.bankAngle,
            spinBoostTimer: this.playerKart.spinBoostTimer,
            crisisMeter: this.playerKart.crisisMeter,
            ultimateTimer: this.playerKart.ultimateTimer,
            ultimateRacerId: this.playerKart.ultimateRacerId,
            heldItem: this.playerKart.heldItem?.type ?? null,
            secondaryItem: this.playerKart.secondaryItem?.type ?? null,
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
    this.postFx.dispose();
    this.spotlight.dispose();
    this.input.dispose();
    this.audio.stopMusic();
    this.clearRaceEntities();
    this.renderer.dispose();
  }
}
