import * as THREE from 'three';
import { TrackSpline } from './TrackSpline';
import { TrackConfig } from '../data/tracks';
import {
  createAtmosphericSkyMaterial,
  createTropicalWaterMaterial,
  createMoltenLavaMaterial,
  createRainbowRoadShaderMaterial,
  createTerrainShaderMaterial,
} from '../effects/WorldShaders';
import { makeGlowSprite } from '../entities/KartBody';
import { disposeObjectTree, markShared } from '../utils/dispose';
import { InstancedBatch, createStoneMasonryTexture, SceneryContext, SceneryOrbiter } from './themes/sceneryHelpers';
import { buildMarioCircuitScenery } from './themes/marioCircuit';
import { buildKoopaBeachScenery } from './themes/koopaBeach';
import { buildBowsersCastleScenery } from './themes/bowsersCastle';
import { buildRainbowRoadScenery } from './themes/rainbowRoad';
import { buildHoaCulDeSacScenery } from './themes/hoaCulDeSac';
import { buildMegaMartScenery } from './themes/megaMart';
import { buildPickleballClubScenery } from './themes/pickleballClub';
import { buildDmvDriftwayScenery } from './themes/dmvDriftway';
import { TrackMutationController } from './MutationSystem';
import { RaceWeather } from '../core/Settings';

export interface BoostPadInstance {
  t: number;
  lateral: number;
  position: THREE.Vector3;
  radius: number;
}

export interface RampInstance {
  t: number;
  lateral: number;
  position: THREE.Vector3;
  radius: number;
}

export interface GlideRampInstance {
  t: number;
  lateral: number;
  position: THREE.Vector3;
  radius: number;
  lift: number;
}

export interface SkyRingInstance {
  t: number;
  position: THREE.Vector3;
  radius: number;
  mesh: THREE.Group;
}

export interface SpinBumperInstance {
  t: number;
  position: THREE.Vector3;
  radius: number;
  mesh: THREE.Group;
}

export interface CoinInstance {
  id: number;
  position: THREE.Vector3;
  mesh: THREE.Mesh | null;
  instanceIndex?: number;
  active: boolean;
  respawnTimer: number;
  temporary?: boolean;
  life?: number;
  vel?: THREE.Vector3;
  groundY?: number;
}

export interface ThwompInstance {
  basePos: THREE.Vector3;
  currentY: number;
  phase: number;
  isSlammed: boolean;
  mesh: THREE.Group;
  eyeMat: THREE.MeshBasicMaterial;
  radius: number;
}

export interface MowerInstance {
  position: THREE.Vector3;
  basePos: THREE.Vector3;
  rightDir: THREE.Vector3;
  tangentYaw: number;
  halfWidth: number;
  speed: number;
  range: number;
  phase: number;
  radius: number;
  mesh: THREE.Group;
  wheels: THREE.Object3D[];
}

export interface SprinklerInstance {
  basePos: THREE.Vector3;
  inwardDir: THREE.Vector3;
  sprayPos: THREE.Vector3;
  sprayRadius: number;
  phase: number;
  dropletStart: number;
  dropletCount: number;
}

export interface LakituRig {
  group: THREE.Group;
  lights: THREE.MeshStandardMaterial[];
  setVisible: (v: boolean) => void;
}

export interface BuiltTrack {
  group: THREE.Group;
  boostPads: BoostPadInstance[];
  ramps: RampInstance[];
  glideRamps: GlideRampInstance[];
  skyRings: SkyRingInstance[];
  spinBumpers: SpinBumperInstance[];
  coins: CoinInstance[];
  thwomps: ThwompInstance[];
  mowers: MowerInstance[];
  sprinklers: SprinklerInstance[];
  startLights: THREE.MeshStandardMaterial[];
  lakitu: LakituRig;
  mutation: TrackMutationController;
  spawnSpilledCoins: (origin: THREE.Vector3, groundY: number, count: number) => void;
  updateVisuals: (time: number, dt: number) => void;
  dispose: () => void;
}

// ==================== HIGH-CRAFT PROCEDURAL TEXTURES ====================

function createBowserRoadEmissiveMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 512, 512);

  // Organic jagged volcanic rock fractures & branching molten magma veins (tiled cleanly vertically)
  const drawCrack = (
    x0: number,
    y0: number,
    steps: number,
    stepX: number,
    stepY: number,
    seed: number,
    width: number,
  ) => {
    const pts: [number, number][] = [[x0, y0]];
    let cx = x0;
    let cy = y0;
    for (let i = 1; i <= steps; i++) {
      const jitterX = Math.sin(i * 2.7 + seed) * 14 + Math.cos(i * 5.1 - seed) * 6;
      const jitterY = Math.cos(i * 3.1 + seed * 1.4) * 10;
      cx += stepX + jitterX;
      cy += stepY + jitterY;
      pts.push([cx, cy]);
    }
    // Outer deep red-orange magma heat bleed
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(220, 48, 0, 0.55)';
    ctx.lineWidth = width * 2.8;
    ctx.beginPath();
    pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();

    // Inner incandescent gold-orange lava vein
    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = width;
    ctx.stroke();

    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(1.2, width * 0.42);
    ctx.stroke();
  };

  // Diagonal jagged volcanic fault lines across the dark basalt bridge
  drawCrack(48, 12, 12, 18, 38, 1.3, 3.6);
  drawCrack(464, 30, 12, -20, 36, 4.1, 3.4);
  drawCrack(150, 90, 9, 26, 28, 7.2, 2.8);
  drawCrack(370, 190, 9, -24, 26, 9.8, 2.6);
  drawCrack(90, 290, 8, 22, 24, 12.4, 2.4);
  drawCrack(410, 340, 8, -19, 21, 15.7, 2.5);
  // Subtle ember hotspots along fracture junctions
  for (const [ex, ey, er] of [
    [135, 130, 18],
    [355, 220, 22],
    [225, 340, 20],
    [120, 430, 16],
    [390, 95, 18],
  ]) {
    const eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, er);
    eg.addColorStop(0, 'rgba(255, 220, 100, 0.72)');
    eg.addColorStop(0.4, 'rgba(255, 80, 0, 0.4)');
    eg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = eg;
    ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
  }

  // Bright molten lava edge gutters illuminating the bridge curb!
  const lg = ctx.createLinearGradient(0, 0, 44, 0);
  lg.addColorStop(0, '#ffbf00');
  lg.addColorStop(0.35, '#ff4500');
  lg.addColorStop(0.75, 'rgba(180, 28, 0, 0.35)');
  lg.addColorStop(1, '#000000');
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, 44, 512);
  const rg = ctx.createLinearGradient(468, 0, 512, 0);
  rg.addColorStop(0, '#000000');
  rg.addColorStop(0.25, 'rgba(180, 28, 0, 0.35)');
  rg.addColorStop(0.65, '#ff4500');
  rg.addColorStop(1, '#ffbf00');
  ctx.fillStyle = rg;
  ctx.fillRect(468, 0, 44, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const roadTexCache = new Map<string, THREE.CanvasTexture>();
function createRoadTexture(config: TrackConfig): THREE.CanvasTexture {
  const cached = roadTexCache.get(config.id);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  if (config.id === 'rainbow_road') {
    const bands = ['#ff3358', '#ff8c1a', '#ffdf2b', '#1de96b', '#1ec8ff', '#8b5cf6', '#f472b6'];
    const bandW = 1024 / bands.length;
    bands.forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.fillRect(idx * bandW, 0, bandW + 2, 1024);
    });
    // Translucent glass mosaic facet grid + bright metallic gold edge rails
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 5;
    for (let y = 0; y < 1024; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      const s = 4 + (i % 4) * 2;
      ctx.fillRect(Math.random() * 940 + 42, Math.random() * 1024, s, s);
    }
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, 0, 28, 1024);
    ctx.fillRect(996, 0, 28, 1024);
  } else if (config.id === 'koopa_beach') {
    ctx.fillStyle = '#dec082';
    ctx.fillRect(0, 0, 1024, 1024);
    // Warm compacted damp beach track with subtle tire tracks & natural sand grain
    const dampL = ctx.createLinearGradient(0, 0, 160, 0);
    dampL.addColorStop(0, 'rgba(145, 102, 52, 0.32)');
    dampL.addColorStop(1, 'rgba(145, 102, 52, 0)');
    ctx.fillStyle = dampL;
    ctx.fillRect(0, 0, 160, 1024);
    const dampR = ctx.createLinearGradient(864, 0, 1024, 0);
    dampR.addColorStop(0, 'rgba(145, 102, 52, 0)');
    dampR.addColorStop(1, 'rgba(145, 102, 52, 0.32)');
    ctx.fillStyle = dampR;
    ctx.fillRect(864, 0, 160, 1024);

    for (let i = 0; i < 2800; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,235,0.22)' : 'rgba(150,104,48,0.18)';
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 4, 4);
    }
    ctx.fillStyle = 'rgba(165, 118, 56, 0.24)';
    ctx.fillRect(220, 0, 110, 1024);
    ctx.fillRect(694, 0, 110, 1024);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillRect(16, 0, 18, 1024);
    ctx.fillRect(990, 0, 18, 1024);
  } else if (config.id === 'bowsers_castle') {
    // Weathered Gothic fortress stone slab bridge with subtle lava edge glow!
    ctx.fillStyle = '#332f3e';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let row = 0; row < 8; row++) {
      const y = row * 128;
      const off = (row % 2) * 128;
      for (let x = -128; x < 1024; x += 256) {
        const shade = 44 + ((row * 19 + x * 5) % 24);
        ctx.fillStyle = `rgb(${shade}, ${shade - 3}, ${shade + 10})`;
        ctx.fillRect(x + off + 6, y + 6, 244, 116);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(x + off + 6, y + 6, 244, 6);
      }
    }
    // Fiery molten edge trims & bronze centerline markers
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(14, 0, 26, 1024);
    ctx.fillRect(984, 0, 26, 1024);
    ctx.fillStyle = '#fb923c';
    for (let y = 40; y < 1024; y += 256) {
      ctx.fillRect(498, y, 28, 122);
    }
  } else if (config.id === 'hoa_cul_de_sac') {
    // Clean sunlit suburban asphalt street with double-yellow centerlines & concrete gutter edge!
    ctx.fillStyle = '#424954';
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle concrete drainage gutter shading near sidewalk curbs
    const gutL = ctx.createLinearGradient(0, 0, 88, 0);
    gutL.addColorStop(0, 'rgba(203, 213, 225, 0.45)');
    gutL.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
    gutL.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = gutL;
    ctx.fillRect(0, 0, 88, 1024);
    const gutR = ctx.createLinearGradient(936, 0, 1024, 0);
    gutR.addColorStop(0, 'rgba(15, 23, 42, 0)');
    gutR.addColorStop(0.45, 'rgba(15, 23, 42, 0.22)');
    gutR.addColorStop(1, 'rgba(203, 213, 225, 0.45)');
    ctx.fillStyle = gutR;
    ctx.fillRect(936, 0, 88, 1024);

    for (let i = 0; i < 3600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 3, 3);
    }
    // Crisp white suburban bike-lane shoulder lines
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(46, 0, 16, 1024);
    ctx.fillRect(962, 0, 16, 1024);
    // Iconic suburban double-yellow centerline!
    ctx.fillStyle = '#facc15';
    ctx.fillRect(492, 0, 14, 1024);
    ctx.fillRect(518, 0, 14, 1024);
  } else if (config.id === 'mega_mart') {
    // Polished big-box warehouse concrete floor with expansion seams & yellow safety lane markings!
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle specular floor polish sheen down the center aisle
    const sheen = ctx.createLinearGradient(0, 0, 1024, 0);
    sheen.addColorStop(0, 'rgba(71, 85, 105, 0.28)');
    sheen.addColorStop(0.28, 'rgba(226, 232, 240, 0.16)');
    sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.22)');
    sheen.addColorStop(0.72, 'rgba(226, 232, 240, 0.16)');
    sheen.addColorStop(1, 'rgba(71, 85, 105, 0.28)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 1024, 1024);

    // Concrete tile expansion joints
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.26)';
    ctx.lineWidth = 4;
    for (let y = 0; y < 1024; y += 256) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }
    for (const x of [256, 512, 768]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1024);
      ctx.stroke();
    }

    // Fine concrete speckle
    for (let i = 0; i < 3200; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 3, 3);
    }

    // Bold warehouse yellow-red safety edge lanes & center forklift guide dashes
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(22, 0, 26, 1024);
    ctx.fillRect(976, 0, 26, 1024);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(54, 0, 18, 1024);
    ctx.fillRect(952, 0, 18, 1024);
    for (let y = 40; y < 1024; y += 256) {
      ctx.fillRect(496, y, 32, 128);
    }
  } else if (config.id === 'pickleball_club') {
    // Crisp turquoise country-club pickleball court surface with white kitchen lines!
    ctx.fillStyle = '#0e7490';
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, 88, 1024);
    ctx.fillRect(936, 0, 88, 1024);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 3, 3);
    }
    // Crisp white pickleball court sidelines & kitchen boundary lines
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(88, 0, 18, 1024);
    ctx.fillRect(918, 0, 18, 1024);
    for (let y = 0; y < 1024; y += 512) {
      ctx.fillRect(88, y, 848, 16);
    }
    ctx.fillStyle = '#fde047';
    for (let y = 32; y < 1024; y += 192) {
      ctx.fillRect(500, y, 24, 96);
    }
  } else if (config.id === 'dmv_driftway') {
    // Crisp DMV road-test asphalt with bold yellow test-lane markings & white crosswalk stripes!
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 3400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.10)';
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 3, 3);
    }
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(34, 0, 20, 1024);
    ctx.fillRect(970, 0, 20, 1024);
    ctx.fillRect(496, 0, 12, 1024);
    ctx.fillRect(516, 0, 12, 1024);
    // Periodic white parallel-park / crosswalk hash bars
    ctx.fillStyle = 'rgba(248, 250, 252, 0.86)';
    for (let x = 110; x < 910; x += 96) {
      ctx.fillRect(x, 480, 52, 64);
    }
  } else {
    // Realistic Mario Kart 8 weathered racing tarmac with aggregate grain, rubber grooves & edge AO!
    ctx.fillStyle = '#3d4550';
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle edge ambient occlusion near curbs
    const aoL = ctx.createLinearGradient(0, 0, 120, 0);
    aoL.addColorStop(0, 'rgba(15, 23, 42, 0.35)');
    aoL.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = aoL;
    ctx.fillRect(0, 0, 120, 1024);
    const aoR = ctx.createLinearGradient(904, 0, 1024, 0);
    aoR.addColorStop(0, 'rgba(15, 23, 42, 0)');
    aoR.addColorStop(1, 'rgba(15, 23, 42, 0.35)');
    ctx.fillStyle = aoR;
    ctx.fillRect(904, 0, 120, 1024);

    // Dual racing-line rubber wear marks
    for (const gx of [255, 769]) {
      const gg = ctx.createLinearGradient(gx - 120, 0, gx + 120, 0);
      gg.addColorStop(0, 'rgba(15, 23, 42, 0)');
      gg.addColorStop(0.5, 'rgba(15, 23, 42, 0.24)');
      gg.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = gg;
      ctx.fillRect(gx - 120, 0, 240, 1024);
    }

    // Fine mineral tarmac aggregate speckle
    for (let i = 0; i < 4200; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.11)';
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 3, 3);
    }
    // Crisp painted white shoulder lines + weathered yellow center dashes
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(24, 0, 22, 1024);
    ctx.fillRect(978, 0, 22, 1024);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
    for (let y = 40; y < 1024; y += 256) {
      ctx.fillRect(498, y, 26, 132);
    }
  }

  const tex = markShared(new THREE.CanvasTexture(canvas));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  roadTexCache.set(config.id, tex);
  return tex;
}

function createCurbTexture(colA: string, colB: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = colA;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = colB;
  ctx.fillRect(0, 128, 128, 128);
  // Subtle rubber scuffing + 3D concrete curb bevel shading
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 0, 16, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.24)';
  ctx.fillRect(112, 0, 16, 256);
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    ctx.fillRect(Math.random() * 128, Math.random() * 256, 6, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGuardRailTexture(theme: TrackConfig['id']): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  if (theme === 'bowsers_castle') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#1e293b';
    for (let x = 0; x < 512; x += 64) ctx.fillRect(x, 0, 32, 34);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(0, 96, 512, 16);
  } else if (theme === 'koopa_beach') {
    // Natural bleached beach driftwood fence slats + blue nautical rope trim
    ctx.fillStyle = '#d6c19e';
    ctx.fillRect(0, 0, 512, 128);
    for (let x = 0; x < 512; x += 32) {
      ctx.fillStyle = x % 64 === 0 ? 'rgba(120,86,46,0.22)' : 'rgba(255,255,255,0.16)';
      ctx.fillRect(x, 0, 28, 128);
    }
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 12, 512, 16);
    ctx.fillRect(0, 96, 512, 16);
  } else if (theme === 'rainbow_road') {
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#fde047');
    grad.addColorStop(0.5, '#f472b6');
    grad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);
  } else if (theme === 'hoa_cul_de_sac') {
    // Classic crisp American White Picket Fence with horizontal rails & pointed slats!
    ctx.clearRect(0, 0, 512, 128);
    // Horizontal support rails
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 36, 512, 14);
    ctx.fillRect(0, 94, 512, 14);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 48, 512, 3);
    ctx.fillRect(0, 106, 512, 3);
    // Pointed white vertical pickets
    for (let x = 4; x < 512; x += 32) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x + 11, 4);
      ctx.lineTo(x + 22, 22);
      ctx.lineTo(x + 22, 128);
      ctx.lineTo(x, 128);
      ctx.lineTo(x, 22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Sturdy corner fence posts every 256px
    for (const px of [0, 256]) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(px, 0, 26, 128);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(px + 24, 0, 3, 128);
    }
  } else {
    // Sleek FIA / Mario Kart 8 modern racing sponsor barrier!
    const bg = ctx.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, '#f8fafc');
    bg.addColorStop(0.85, '#e2e8f0');
    bg.addColorStop(1, '#94a3b8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 256, 30);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(256, 0, 256, 30);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 108, 512, 20);
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0f172a';
    ctx.fillText('MIDLIFE GRAND PRIX', 256, 70);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChevronSignTexture(neon = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = neon ? '#1e1b4b' : '#111827';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = neon ? '#f472b6' : '#facc15';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.strokeStyle = neon ? '#38bdf8' : '#facc15';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cx of [66, 134, 202]) {
    ctx.beginPath();
    ctx.moveTo(cx - 22, 28);
    ctx.lineTo(cx + 16, 64);
    ctx.lineTo(cx - 22, 100);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBoostTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.35, '#22c55e');
  grad.addColorStop(0.7, '#facc15');
  grad.addColorStop(1, '#ef4444');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 48; y <= 212; y += 76) {
    ctx.beginPath();
    ctx.moveTo(22, y + 26);
    ctx.lineTo(64, y - 18);
    ctx.lineTo(106, y + 26);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const sq = 16;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = (x / sq + y / sq) % 2 === 0 ? '#ffffff' : '#111827';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const bannerTexCache = new Map<string, THREE.CanvasTexture>();
function createBannerTexture(title: string): THREE.CanvasTexture {
  const cached = bannerTexCache.get(title);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);
  // Modern brushed metallic dark-slate Mario Kart 8 LED scoreboard arch!
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.5, '#0f172a');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Vibrant racing accent bars + checkered trim
  ctx.fillStyle = '#e62429';
  ctx.fillRect(0, 0, 1024, 20);
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(0, 236, 1024, 20);
  for (let x = 0; x < 1024; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? '#ffffff' : '#0f172a';
    ctx.fillRect(x, 20, 32, 16);
    ctx.fillRect(x, 220, 32, 16);
  }

  ctx.font = '900 88px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#facc15';
  ctx.fillText(title.toUpperCase(), 512, 130, 920);

  const tex = markShared(new THREE.CanvasTexture(canvas));
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  bannerTexCache.set(title, tex);
  return tex;
}

function createStartGridBoxTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.82)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(16, 118);
  ctx.lineTo(16, 18);
  ctx.lineTo(112, 18);
  ctx.lineTo(112, 118);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==================== 3D UNDULATING TERRAIN & GEOMETRY BUILDERS ====================

function buildUndulatingTerrain(
  spline: TrackSpline,
  theme: 'mario_circuit' | 'koopa_beach' | 'hoa_cul_de_sac' | 'mega_mart' | 'pickleball_club' | 'dmv_driftway',
  disposables: { dispose: () => void }[],
): THREE.Mesh {
  const size = theme === 'koopa_beach' ? 680 : 1280;
  const segs = 48;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;

  // Offset terrain to surround the track center
  const centerX = theme === 'hoa_cul_de_sac' ? 85 : 110;
  const centerZ = theme === 'hoa_cul_de_sac' ? -45 : -10;

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + centerX;
    const wz = pos.getZ(i) + centerZ;
    pos.setX(i, wx);
    pos.setZ(i, wz);

    // Measure distance from track spline (sample every 6th frame for fast generation!)
    let minDistSq = Infinity;
    let nearestY = 0;
    for (let f = 0; f < spline.frames.length; f += 6) {
      const fp = spline.frames[f].position;
      const dx = wx - fp.x;
      const dz = wz - fp.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDistSq) {
        minDistSq = dSq;
        nearestY = fp.y;
      }
    }
    const dist = Math.sqrt(minDistSq);
    const roadClearance = spline.config.defaultHalfWidth + 19;

    // Smooth blend factor: 0 near road -> 1 out in rolling countryside / cliffs!
    const hillBlend = THREE.MathUtils.smoothstep(dist, roadClearance, roadClearance + 108);

    if (theme === 'mario_circuit') {
      const hWave =
        Math.sin(wx * 0.011 + 0.5) * Math.cos(wz * 0.012 - 0.3) * 26 +
        Math.sin(wx * 0.025 - wz * 0.019) * 12 +
        Math.cos(wx * 0.006 + wz * 0.007) * 22;
      const distFromCenter = Math.hypot(wx - centerX, wz - centerZ);
      const rimRidge = THREE.MathUtils.smoothstep(distFromCenter, 260, 540) * 66;
      const finalY = THREE.MathUtils.lerp(nearestY - 0.4, Math.max(0.5, hWave + 18 + rimRidge), hillBlend);
      pos.setY(i, finalY);
    } else if (theme === 'hoa_cul_de_sac' || theme === 'pickleball_club') {
      const distFromCenter = Math.hypot(wx - centerX, wz - centerZ);
      const yardBlend = THREE.MathUtils.smoothstep(dist, roadClearance + 36, roadClearance + 185);
      const gentleRoll =
        Math.sin(wx * 0.009 + 0.4) * Math.cos(wz * 0.009 - 0.2) * 10 +
        Math.cos(wx * 0.018 - wz * 0.015) * 4;
      const outerFoothill = THREE.MathUtils.smoothstep(distFromCenter, 290, 540) * 42;
      const finalY = THREE.MathUtils.lerp(nearestY - 0.35, Math.max(0.2, gentleRoll + 6 + outerFoothill), yardBlend);
      pos.setY(i, finalY);
    } else if (theme === 'mega_mart' || theme === 'dmv_driftway') {
      const distFromCenter = Math.hypot(wx - centerX, wz - centerZ);
      const roll =
        Math.sin(wx * 0.01 + 0.5) * Math.cos(wz * 0.011 - 0.3) * 6.5 +
        Math.cos(wx * 0.019 - wz * 0.017) * 2.5;
      const berm = THREE.MathUtils.smoothstep(distFromCenter, 340, 580) * (14 + roll);
      pos.setY(i, Math.min(nearestY - 0.35, -0.25) + Math.max(0, berm));
    } else {
      const distFromIsland = Math.hypot(wx - centerX, wz - centerZ);
      const duneWave =
        Math.sin(wx * 0.022) * Math.cos(wz * 0.02) * 3.2 +
        Math.cos(wx * 0.04 + wz * 0.035) * 1.4;
      const islandEdgeDrop = THREE.MathUtils.smoothstep(distFromIsland, 155, 225) * 7.2;
      const finalY =
        THREE.MathUtils.lerp(nearestY - 0.35, Math.max(-2.2, duneWave + 1.4), hillBlend) - islandEdgeDrop;
      pos.setY(i, finalY);
    }
  }

  geo.computeVertexNormals();

  const mat = createTerrainShaderMaterial(theme);
  disposables.push(geo, mat);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.shaderMat = mat;
  return mesh;
}

function buildRibbonGeometry(
  spline: TrackSpline,
  leftOffsetFn: (halfWidth: number) => number,
  rightOffsetFn: (halfWidth: number) => number,
  yOffset: number,
  vRepeatTotal: number,
): THREE.BufferGeometry {
  const frames = spline.frames;
  const n = frames.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const f = frames[i % n];
    const lOff = leftOffsetFn(f.halfWidth);
    const rOff = rightOffsetFn(f.halfWidth);
    const v = (i / n) * vRepeatTotal;
    const bankSin = Math.sin(f.bankAngle);
    const lClamped = THREE.MathUtils.clamp(lOff, -f.halfWidth - 2.0, f.halfWidth + 2.0);
    const rClamped = THREE.MathUtils.clamp(rOff, -f.halfWidth - 2.0, f.halfWidth + 2.0);

    const pL = f.position.clone().addScaledVector(f.right, lOff);
    const pR = f.position.clone().addScaledVector(f.right, rOff);
    pL.y += yOffset + bankSin * lClamped;
    pR.y += yOffset + bankSin * rClamped;

    positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
    normals.push(f.normal.x, f.normal.y, f.normal.z, f.normal.x, f.normal.y, f.normal.z);
    uvs.push(0, v, 1, v);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildVerticalWallRibbon(
  spline: TrackSpline,
  lateralFn: (halfWidth: number) => number,
  yBottom: number,
  yTop: number,
  uRepeatTotal: number,
  skipOpenEdge = false,
  flipU = false,
  applyBank = false,
): THREE.BufferGeometry {
  const frames = spline.frames;
  const n = frames.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let vCursor = 0;
  for (let i = 0; i < n; i++) {
    const f0 = frames[i];
    const f1 = frames[(i + 1) % n];
    if (skipOpenEdge && (f0.openEdge || f1.openEdge)) continue;

    const lat0 = lateralFn(f0.halfWidth);
    const lat1 = lateralFn(f1.halfWidth);
    const p0 = f0.position.clone().addScaledVector(f0.right, lat0);
    const p1 = f1.position.clone().addScaledVector(f1.right, lat1);
    const bankY0 = applyBank ? Math.sin(f0.bankAngle) * THREE.MathUtils.clamp(lat0, -f0.halfWidth - 2.0, f0.halfWidth + 2.0) : 0;
    const bankY1 = applyBank ? Math.sin(f1.bankAngle) * THREE.MathUtils.clamp(lat1, -f1.halfWidth - 2.0, f1.halfWidth + 2.0) : 0;
    const u0 = (flipU ? -1 : 1) * (i / n) * uRepeatTotal;
    const u1 = (flipU ? -1 : 1) * ((i + 1) / n) * uRepeatTotal;

    positions.push(
      p0.x, p0.y + yBottom, p0.z,
      p0.x, p0.y + bankY0 + yTop, p0.z,
      p1.x, p1.y + yBottom, p1.z,
      p1.x, p1.y + bankY1 + yTop, p1.z,
    );
    uvs.push(u0, 0, u0, 1, u1, 0, u1, 1);

    indices.push(vCursor, vCursor + 2, vCursor + 1, vCursor + 1, vCursor + 2, vCursor + 3);
    vCursor += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds glowing electric-blue MK8 Anti-Gravity curb rails strictly along Anti-Grav segments. */
function buildAntiGravRailRibbon(
  spline: TrackSpline,
  side: -1 | 1,
  yBottom: number,
  yTop: number,
): THREE.BufferGeometry | null {
  const frames = spline.frames;
  const n = frames.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vCursor = 0;

  for (let i = 0; i < n; i++) {
    const f0 = frames[i];
    const f1 = frames[(i + 1) % n];
    if (!f0.isAntiGrav && !f1.isAntiGrav) continue;

    const lat0 = side * (f0.halfWidth + 0.45);
    const lat1 = side * (f1.halfWidth + 0.45);
    const p0 = f0.position.clone().addScaledVector(f0.right, lat0);
    const p1 = f1.position.clone().addScaledVector(f1.right, lat1);
    p0.y += Math.sin(f0.bankAngle) * lat0;
    p1.y += Math.sin(f1.bankAngle) * lat1;
    const u0 = (i / n) * 48;
    const u1 = ((i + 1) / n) * 48;

    positions.push(
      p0.x, p0.y + yBottom, p0.z,
      p0.x, p0.y + yTop, p0.z,
      p1.x, p1.y + yBottom, p1.z,
      p1.x, p1.y + yTop, p1.z,
    );
    uvs.push(u0, 0, u0, 1, u1, 0, u1, 1);
    indices.push(vCursor, vCursor + 2, vCursor + 1, vCursor + 1, vCursor + 2, vCursor + 3);
    vCursor += 4;
  }

  if (vCursor === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildLakituRig(disposables: { dispose: () => void }[], envMap?: THREE.CubeTexture): LakituRig {
  const group = new THREE.Group();

  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xdbeafe, emissiveIntensity: 0.42 });
  const shellMat = new THREE.MeshPhongMaterial({
    color: 0x16a34a,
    specular: 0xf8fafc,
    shininess: 110,
    envMap: envMap ?? null,
    reflectivity: 0.2,
    combine: THREE.AddOperation,
  });
  const shellRimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 });
  const blackMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.28, metalness: 0.25 });
  disposables.push(cloudMat, shellMat, shellRimMat, skinMat, blackMat, lensMat, redMat);

  // Sculpted 7-puff fluffy Lakitu cloud with smiling eyes!
  const puffGeo = new THREE.SphereGeometry(0.82, 16, 14);
  disposables.push(puffGeo);
  for (const [x, y, z, sx, sy, sz] of [
    [0, -0.04, 0, 1.25, 0.85, 1.05],
    [-0.9, -0.08, 0.14, 0.82, 0.72, 0.78],
    [0.9, -0.08, 0.14, 0.82, 0.72, 0.78],
    [-0.54, 0.22, -0.35, 0.74, 0.68, 0.74],
    [0.54, 0.22, -0.35, 0.74, 0.68, 0.74],
    [0, 0.18, -0.52, 0.86, 0.74, 0.82],
    [0, -0.36, 0.12, 0.92, 0.56, 0.84],
  ]) {
    const p = new THREE.Mesh(puffGeo, cloudMat);
    p.position.set(x, y, z);
    p.scale.set(sx, sy, sz);
    group.add(p);
  }
  const cEyeGeo = new THREE.CapsuleGeometry(0.06, 0.14, 4, 6);
  for (const s of [-1, 1]) {
    const ce = new THREE.Mesh(cEyeGeo, blackMat);
    ce.position.set(s * 0.24, -0.04, 0.88);
    group.add(ce);
  }

  const bodyGeo = new THREE.SphereGeometry(0.58, 16, 14);
  const rimGeo = new THREE.TorusGeometry(0.56, 0.11, 8, 18);
  const headGeo = new THREE.SphereGeometry(0.5, 16, 14);
  const glassGeo = new THREE.TorusGeometry(0.185, 0.048, 8, 16);
  const lensGeo = new THREE.CircleGeometry(0.16, 14);
  const lineGeo = new THREE.CylinderGeometry(0.022, 0.022, 2.0, 6);
  const boxGeo = new THREE.BoxGeometry(0.8, 2.15, 0.8);
  const bulbGeo = new THREE.SphereGeometry(0.26, 14, 12);
  // Gracefully arched bent fishing pole!
  const poleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.42, 0.88, 0.35),
    new THREE.Vector3(1.45, 2.55, 0.45),
    new THREE.Vector3(2.55, 3.35, 0.5),
    new THREE.Vector3(3.2, 3.05, 0.5),
  ]);
  const poleGeo = new THREE.TubeGeometry(poleCurve, 18, 0.055, 8, false);
  disposables.push(cEyeGeo, bodyGeo, rimGeo, headGeo, glassGeo, lensGeo, poleGeo, lineGeo, boxGeo, bulbGeo);

  const shell = new THREE.Mesh(bodyGeo, shellMat);
  shell.position.set(0, 0.78, -0.22);
  const shellRim = new THREE.Mesh(rimGeo, shellRimMat);
  shellRim.rotation.x = Math.PI / 2 - 0.3;
  shellRim.position.set(0, 0.64, -0.14);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 1.46, 0.14);
  const pupGeo = new THREE.SphereGeometry(0.06, 8, 8);
  disposables.push(pupGeo);
  for (const s of [-1, 1]) {
    const g = new THREE.Mesh(glassGeo, blackMat);
    g.position.set(s * 0.21, 1.52, 0.58);
    const l = new THREE.Mesh(lensGeo, lensMat);
    l.position.set(s * 0.21, 1.52, 0.57);
    const pup = new THREE.Mesh(pupGeo, blackMat);
    pup.position.set(s * 0.21, 1.52, 0.6);
    group.add(g, l, pup);
  }
  const pole = new THREE.Mesh(poleGeo, redMat);
  group.add(shell, shellRim, head, pole);

  const line = new THREE.Mesh(lineGeo, cloudMat);
  line.position.set(3.2, 2.05, 0.5);
  group.add(line);

  const signalHousingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.35 });
  disposables.push(signalHousingMat);
  const signalHousing = new THREE.Mesh(boxGeo, signalHousingMat);
  signalHousing.position.set(3.2, 0.15, 0.5);
  group.add(signalHousing);

  const lights: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.12,
    });
    disposables.push(lMat);
    lights.push(lMat);
    const b1 = new THREE.Mesh(bulbGeo, lMat);
    b1.position.set(3.2, 0.75 - i * 0.6, 0.88);
    const b2 = new THREE.Mesh(bulbGeo, lMat);
    b2.position.set(3.2, 0.75 - i * 0.6, 0.12);
    group.add(b1, b2);
  }

  group.visible = false;
  return {
    group,
    lights,
    setVisible: (v: boolean) => {
      group.visible = v;
    },
  };
}

// ==================== MAIN TRACK SCENE BUILDER ====================

export function buildTrackScene(
  spline: TrackSpline,
  scene: THREE.Scene,
  envMap?: THREE.CubeTexture,
  weather: RaceWeather = 'clear',
): BuiltTrack {
  const config = spline.config;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const shaderMaterials: THREE.ShaderMaterial[] = [];

  // 1. Custom GLSL Atmospheric Rayleigh/Mie Sky Dome with Weather & Time-of-Day overrides!
  const skyMat = createAtmosphericSkyMaterial(config.id, weather);
  const skyGeo = new THREE.SphereGeometry(1100, 32, 20);
  disposables.push(skyGeo, skyMat);
  shaderMaterials.push(skyMat);
  group.add(new THREE.Mesh(skyGeo, skyMat));

  const fogColor =
    weather === 'night' ? 0x0b1026 :
    weather === 'sunset' ? 0xea7a42 :
    weather === 'rain' ? 0x64748b :
    config.fogColor;
  const fogNear = weather === 'rain' ? 120 : weather === 'night' ? 160 : config.fogNear;
  const fogFar = weather === 'rain' ? 560 : weather === 'night' ? 680 : config.fogFar;
  scene.fog = new THREE.Fog(fogColor, fogNear, fogFar);

  // 2. Real Sculpted 3D Undulating Terrain & GLSL Water / Lava!
  let oceanOrLavaMesh: THREE.Mesh | null = null;
  if (
    config.id === 'mario_circuit' ||
    config.id === 'hoa_cul_de_sac' ||
    config.id === 'mega_mart' ||
    config.id === 'pickleball_club' ||
    config.id === 'dmv_driftway'
  ) {
    const terrain = buildUndulatingTerrain(spline, config.id, disposables);
    if (terrain.userData.shaderMat) shaderMaterials.push(terrain.userData.shaderMat);
    group.add(terrain);
  } else if (config.id === 'koopa_beach') {
    const terrain = buildUndulatingTerrain(spline, 'koopa_beach', disposables);
    if (terrain.userData.shaderMat) shaderMaterials.push(terrain.userData.shaderMat);
    group.add(terrain);

    const waterMat = createTropicalWaterMaterial();
    const seaGeo = new THREE.PlaneGeometry(2600, 2600);
    disposables.push(seaGeo, waterMat);
    shaderMaterials.push(waterMat);
    const sea = new THREE.Mesh(seaGeo, waterMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(110, -1.05, -10);
    oceanOrLavaMesh = sea;
    group.add(sea);

    // Shallow glistening turquoise lagoon crossing on Koopa Beach (t ≈ 0.48..0.60) where karts kick up aqua spray!
    const lagoonGeo = buildRibbonGeometry(spline, (hw) => -hw * 1.15, (hw) => hw * 1.15, 0.14, 14);
    const lagoonMat = new THREE.MeshPhongMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.25,
      specular: 0xffffff,
      shininess: 140,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    // Keep only the lagoon segment (indices around t = 0.44..0.58)
    const totalTris = lagoonGeo.index ? lagoonGeo.index.count / 3 : 0;
    const startIdx = Math.floor(totalTris * 0.44) * 3;
    const countIdx = Math.floor(totalTris * 0.14) * 3;
    lagoonGeo.setDrawRange(startIdx, countIdx);
    disposables.push(lagoonGeo, lagoonMat);
    group.add(new THREE.Mesh(lagoonGeo, lagoonMat));
  } else if (config.id === 'bowsers_castle') {
    const lavaMat = createMoltenLavaMaterial();
    const lavaGeo = new THREE.PlaneGeometry(2400, 2400);
    disposables.push(lavaGeo, lavaMat);
    shaderMaterials.push(lavaMat);
    const lava = new THREE.Mesh(lavaGeo, lavaMat);
    lava.rotation.x = -Math.PI / 2;
    lava.position.set(110, -2.5, 0);
    oceanOrLavaMesh = lava;
    group.add(lava);
  }

  // 3. Main Road Ribbon: GLSL Crystal Highway (Rainbow Road), Molten-Cracked Flagstones (Bowser), Weathered Tarmac & Sand!
  const roadTex = createRoadTexture(config);
  const roadGeo = buildRibbonGeometry(
    spline,
    (hw) => -hw,
    (hw) => hw,
    0.05,
    Math.round(spline.totalLength / 18),
  );
  let roadMat: THREE.Material;
  if (config.id === 'rainbow_road') {
    const rrMat = createRainbowRoadShaderMaterial();
    shaderMaterials.push(rrMat);
    roadMat = rrMat;
  } else if (config.id === 'bowsers_castle') {
    const bowserEmissive = createBowserRoadEmissiveMap();
    disposables.push(bowserEmissive);
    roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      emissive: 0xff6a00,
      emissiveMap: bowserEmissive,
      emissiveIntensity: 1.05,
      roughness: 0.56,
      metalness: 0.24,
    });
  } else {
    roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: weather === 'rain' ? 0.24 : config.id === 'koopa_beach' ? 0.68 : 0.72,
      metalness: weather === 'rain' ? 0.28 : config.id === 'koopa_beach' ? 0.06 : 0.12,
    });
  }
  disposables.push(roadGeo, roadMat);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // 4. Solid 3D Road Deck Side-Walls
  const deckWallMat = new THREE.MeshStandardMaterial({
    color:
      config.id === 'rainbow_road'
        ? 0xfde047
        : config.id === 'bowsers_castle'
          ? 0x1e293b
          : 0x64748b,
    emissive: config.id === 'rainbow_road' ? 0xfacc15 : 0x000000,
    emissiveIntensity: config.id === 'rainbow_road' ? 0.75 : 0,
    roughness: 0.5,
    metalness: 0.3,
    side: THREE.DoubleSide,
  });
  const deckDrop = config.id === 'bowsers_castle' ? -6.5 : config.id === 'rainbow_road' ? -2.2 : -5.5;
  const leftDeckEdge = buildVerticalWallRibbon(spline, (hw) => -hw - 1.7, deckDrop, 0.14, 32, false, false, true);
  const rightDeckEdge = buildVerticalWallRibbon(spline, (hw) => hw + 1.7, deckDrop, 0.14, 32, false, false, true);
  disposables.push(deckWallMat, leftDeckEdge, rightDeckEdge);
  group.add(new THREE.Mesh(leftDeckEdge, deckWallMat), new THREE.Mesh(rightDeckEdge, deckWallMat));

  // 5. Beveled Curbs on both edges
  const curbTex = createCurbTexture(config.curbA, config.curbB);
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.48, metalness: 0.08 });
  const curbRepeat = Math.round(spline.totalLength / 6);
  const leftCurbGeo = buildRibbonGeometry(spline, (hw) => -hw - 1.7, (hw) => -hw, 0.13, curbRepeat);
  const rightCurbGeo = buildRibbonGeometry(spline, (hw) => hw, (hw) => hw + 1.7, 0.13, curbRepeat);
  disposables.push(curbTex, curbMat, leftCurbGeo, rightCurbGeo);
  const lc = new THREE.Mesh(leftCurbGeo, curbMat);
  const rc = new THREE.Mesh(rightCurbGeo, curbMat);
  lc.receiveShadow = true;
  rc.receiveShadow = true;
  group.add(lc, rc);

  // 6. Continuous Sleek 3D Racing Guardrails (coastal posts on Koopa Beach, white picket fence on HOA Cul-de-Sac!)
  const railOffset = (hw: number) =>
    hw + (config.id === 'rainbow_road' ? 1.85 : config.id === 'bowsers_castle' ? 4.2 : config.offroadWidth * 0.54);
  if (config.id === 'koopa_beach') {
    const postGeo = new THREE.CylinderGeometry(0.24, 0.28, 1.55, 8);
    const postMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.85 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 });
    const postFrames = spline.frames.filter((_, idx) => idx % 5 === 0);
    const postInst = new THREE.InstancedMesh(postGeo, postMat, postFrames.length * 2);
    const dummy = new THREE.Object3D();
    let pIdx = 0;
    for (const f of postFrames) {
      const off = railOffset(f.halfWidth);
      for (const s of [-1, 1]) {
        const p = f.position.clone().addScaledVector(f.right, s * off);
        dummy.position.set(p.x, p.y + 0.72, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(pIdx++, dummy.matrix);
      }
    }
    postInst.instanceMatrix.needsUpdate = true;
    const ropeL = buildVerticalWallRibbon(spline, (hw) => -railOffset(hw), 0.92, 1.18, 40, true, false);
    const ropeR = buildVerticalWallRibbon(spline, (hw) => railOffset(hw), 0.92, 1.18, 40, true, true);
    disposables.push(postGeo, postMat, ropeMat, ropeL, ropeR);
    group.add(postInst, new THREE.Mesh(ropeL, ropeMat), new THREE.Mesh(ropeR, ropeMat));
  } else {
    const railTex = createGuardRailTexture(config.id);
    const isRainbow = config.id === 'rainbow_road';
    const isPicket = config.id === 'hoa_cul_de_sac';
    const railMat = new THREE.MeshStandardMaterial({
      map: railTex,
      roughness: isRainbow ? 0.15 : isPicket ? 0.55 : 0.35,
      metalness: isRainbow ? 0.35 : isPicket ? 0.04 : 0.2,
      emissive: isRainbow ? 0x38bdf8 : 0x000000,
      emissiveMap: isRainbow ? railTex : null,
      emissiveIntensity: isRainbow ? 0.85 : 0,
      transparent: isRainbow,
      alphaTest: isPicket ? 0.35 : 0,
      opacity: isRainbow ? 0.68 : 1.0,
      depthWrite: !isRainbow,
      side: THREE.DoubleSide,
    });
    const railHeight = config.id === 'bowsers_castle' ? 2.4 : isRainbow ? 1.45 : isPicket ? 1.65 : 1.7;
    const railRepeats = Math.round(spline.totalLength / (isPicket ? 12 : 26));
    const leftRailGeo = buildVerticalWallRibbon(spline, (hw) => -railOffset(hw), 0, railHeight, railRepeats, true, false, isRainbow);
    const rightRailGeo = buildVerticalWallRibbon(spline, (hw) => railOffset(hw), 0, railHeight, railRepeats, true, true, isRainbow);
    disposables.push(railTex, railMat, leftRailGeo, rightRailGeo);
    group.add(new THREE.Mesh(leftRailGeo, railMat), new THREE.Mesh(rightRailGeo, railMat));
  }

  const trackBatch = new InstancedBatch();
  const trackDummy = new THREE.Object3D();

  // 7. Automatic Glowing Corner Chevron Signs (`>>>`) on sharp curves (instanced!)
  const chevTex = createChevronSignTexture(config.id === 'rainbow_road');
  const chevGeo = new THREE.BoxGeometry(5.6, 2.6, 0.35);
  const chevMat = new THREE.MeshStandardMaterial({
    map: chevTex,
    emissiveMap: chevTex,
    emissive: config.id === 'rainbow_road' ? 0x38bdf8 : 0xfacc15,
    emissiveIntensity: 0.65,
    roughness: 0.3,
    side: THREE.DoubleSide,
  });
  const signPoleGeo = new THREE.CylinderGeometry(0.12, 0.12, 3.2, 8);
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    metalness: 0.8,
    roughness: 0.22,
  });
  disposables.push(chevTex, chevGeo, chevMat, signPoleGeo, steelMat);

  for (let i = 10; i < spline.frames.length; i += 14) {
    const f = spline.frames[i];
    if (f.openEdge || Math.abs(f.curvature) < 0.13) continue;
    const outsideSign = f.curvature > 0 ? -1 : 1;
    const dist = f.halfWidth + 4.4;
    const pos = f.position.clone().addScaledVector(f.right, outsideSign * dist);
    trackDummy.position.set(pos.x, pos.y, pos.z);
    trackDummy.rotation.set(0, Math.atan2(f.tangent.x, f.tangent.z) + (outsideSign > 0 ? -0.35 : 0.35), 0);
    trackDummy.scale.set(1, 1, 1);
    trackDummy.updateMatrix();
    trackBatch.addLocal(chevGeo, chevMat, trackDummy.matrix, 0, 3.2, 0, 0, 0, 0, f.curvature < 0 ? -1 : 1, 1, 1);
    trackBatch.addLocal(signPoleGeo, steelMat, trackDummy.matrix, -1.6, 1.5, 0);
    trackBatch.addLocal(signPoleGeo, steelMat, trackDummy.matrix, 1.6, 1.5, 0);
  }

  // 8. Checkered Start/Finish Line + Painted Starting Grid Boxes (1..8) + Steel Truss Gantry!
  const startFrame = spline.frames[0];
  const startYaw = Math.atan2(startFrame.tangent.x, startFrame.tangent.z);
  const checkerTex = createCheckerTexture();
  const startLineGeo = new THREE.PlaneGeometry(startFrame.halfWidth * 2, 5.4);
  const startLineMat = new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.65 });
  disposables.push(checkerTex, startLineGeo, startLineMat);
  const startLine = new THREE.Mesh(startLineGeo, startLineMat);
  startLine.position.copy(startFrame.position).add(new THREE.Vector3(0, 0.14, 0));
  startLine.rotation.order = 'YXZ';
  startLine.rotation.y = startYaw;
  startLine.rotation.x = -Math.PI / 2;
  startLine.receiveShadow = true;
  group.add(startLine);

  // Painted Starting Grid Boxes for all 8 karts (instanced!)
  const gridTex = createStartGridBoxTexture();
  const gridGeo = new THREE.PlaneGeometry(3.4, 4.4);
  gridGeo.rotateX(-Math.PI / 2);
  const gridMat = new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, depthWrite: false });
  disposables.push(gridTex, gridGeo, gridMat);
  for (let gIdx = 0; gIdx < 8; gIdx++) {
    const row = Math.floor(gIdx / 2);
    const col = gIdx % 2 === 0 ? -1 : 1;
    const distBack = 9 + row * 7.5;
    const tPos = (((-distBack / spline.totalLength) % 1) + 1) % 1;
    const gf = spline.getFrameAtT(tPos);
    const gp = gf.position.clone().addScaledVector(gf.right, col * 3.6);
    trackBatch.addWorld(gridGeo, gridMat, gp.x, gp.y + 0.12, gp.z, 0, Math.atan2(gf.tangent.x, gf.tangent.z), 0);
  }

  // Architectural Steel Truss Gantry
  const gantry = new THREE.Group();
  gantry.position.copy(startFrame.position);
  gantry.rotation.y = startYaw;
  gantry.updateMatrix();

  const trussTubeGeo = new THREE.CylinderGeometry(0.24, 0.24, 14.5, 10);
  const crossBarGeo = new THREE.BoxGeometry(1.4, 0.18, 0.18);
  const gantrySteelMat = new THREE.MeshStandardMaterial({
    color: config.id === 'bowsers_castle' ? 0x475569 : 0xe2e8f0,
    metalness: 0.78,
    roughness: 0.22,
  });
  disposables.push(trussTubeGeo, crossBarGeo, gantrySteelMat);

  for (const s of [-1, 1]) {
    const bx = s * (startFrame.halfWidth + 1.6);
    for (const dx of [-0.55, 0.55]) {
      const tube = new THREE.Mesh(trussTubeGeo, gantrySteelMat);
      tube.position.set(bx + dx, 7.25, 0);
      tube.castShadow = true;
      gantry.add(tube);
    }
    for (let y = 1.5; y <= 13.5; y += 2.4) {
      trackBatch.addLocal(
        crossBarGeo,
        gantrySteelMat,
        gantry.matrix,
        bx,
        y,
        0,
        0,
        0,
        (y % 4.8 < 2.4 ? 1 : -1) * 0.45,
      );
    }
  }

  const bannerTex = createBannerTexture(config.name);
  const bannerGeo = new THREE.BoxGeometry(startFrame.halfWidth * 2 + 4.4, 3.5, 1.35);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.25,
    metalness: 0.35,
  });
  disposables.push(bannerGeo, bannerMat);
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 12.8, 0);
  banner.castShadow = true;
  gantry.add(banner);

  // 3 Countdown Traffic Lights hanging under gantry
  const startLights: THREE.MeshStandardMaterial[] = [];
  const housingGeo = new THREE.BoxGeometry(7.0, 1.85, 1.35);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.4 });
  const bulbGeo = new THREE.SphereGeometry(0.56, 12, 10);
  disposables.push(housingGeo, housingMat, bulbGeo);

  const housing = new THREE.Mesh(housingGeo, housingMat);
  housing.position.set(0, 9.9, 0);
  gantry.add(housing);

  for (let i = 0; i < 3; i++) {
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.15,
    });
    disposables.push(bulbMat);
    startLights.push(bulbMat);
    const bulbFront = new THREE.Mesh(bulbGeo, bulbMat);
    bulbFront.position.set((1 - i) * 2.05, 9.9, -0.68);
    const bulbBack = new THREE.Mesh(bulbGeo, bulbMat);
    bulbBack.position.set((1 - i) * 2.05, 9.9, 0.68);
    gantry.add(bulbFront, bulbBack);
  }
  group.add(gantry);

  // 3D Lakitu
  const lakitu = buildLakituRig(disposables, envMap);
  group.add(lakitu.group);

  // 9. Emissive Rainbow Boost Pads & Jump Trick Ramps (instanced!)
  const boostTex = createBoostTexture();
  const boostMat = new THREE.MeshStandardMaterial({
    map: boostTex,
    emissiveMap: boostTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.45,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });
  const boostUnitGeo = new THREE.PlaneGeometry(4.9, 1);
  boostUnitGeo.rotateX(-Math.PI / 2);
  disposables.push(boostTex, boostMat, boostUnitGeo);
  const boostPads: BoostPadInstance[] = [];

  for (const bp of config.boostPads) {
    const frame = spline.getFrameAtT(bp.t);
    const lat = bp.lateral * frame.halfWidth;
    const pos = frame.position.clone().addScaledVector(frame.right, lat);
    pos.y += Math.sin(frame.bankAngle) * lat;
    trackBatch.addWorld(
      boostUnitGeo,
      boostMat,
      pos.x,
      pos.y + 0.16,
      pos.z,
      0,
      Math.atan2(frame.tangent.x, frame.tangent.z),
      -frame.bankAngle,
      1,
      1,
      bp.length ?? 10.2,
    );

    boostPads.push({ t: bp.t, lateral: lat, position: pos, radius: 4.9 });
  }

  // Grounded sculpted curved ski-jump ramp geometry (flush road entry -> smooth upward kick!)
  const rampShape = new THREE.Shape();
  rampShape.moveTo(-4.4, 0);
  rampShape.lineTo(4.0, 0);
  rampShape.lineTo(4.0, 2.05);
  rampShape.quadraticCurveTo(0.2, 0.72, -4.4, 0.08);
  rampShape.closePath();
  const rampWedgeGeo = new THREE.ExtrudeGeometry(rampShape, {
    depth: 7.8,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 8,
  });
  rampWedgeGeo.translate(0, 0, -3.9);
  rampWedgeGeo.rotateY(-Math.PI / 2); // ramp rises along +Z
  rampWedgeGeo.computeVertexNormals();

  const ramps: RampInstance[] = [];
  const rampMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.35,
    roughness: 0.28,
    metalness: 0.45,
  });
  const rampRailMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.35 });
  const rampTopGeo = new THREE.PlaneGeometry(7.0, 8.2);
  const rampRailGeo = new THREE.BoxGeometry(0.28, 0.36, 8.4);
  disposables.push(rampWedgeGeo, rampMat, rampRailMat, rampTopGeo, rampRailGeo);

  for (const rDef of config.ramps) {
    const frame = spline.getFrameAtT(rDef.t);
    const lat = rDef.lateral * frame.halfWidth;
    const pos = frame.position.clone().addScaledVector(frame.right, lat);
    pos.y += Math.sin(frame.bankAngle) * lat;

    trackDummy.position.copy(pos);
    trackDummy.rotation.order = 'YXZ';
    trackDummy.rotation.set(0, Math.atan2(frame.tangent.x, frame.tangent.z), -frame.bankAngle);
    trackDummy.scale.set(1, 1, 1);
    trackDummy.updateMatrix();
    const rm = trackDummy.matrix;

    trackBatch.addLocal(rampWedgeGeo, rampMat, rm, 0, 0, 0);
    trackBatch.addLocal(rampTopGeo, boostMat, rm, 0, 1.06, -0.15, -Math.PI / 2 - 0.245, 0, 0);
    for (const s of [-1, 1]) {
      trackBatch.addLocal(rampRailGeo, rampRailMat, rm, s * 3.82, 1.15, -0.1, -0.245, 0, 0);
    }

    ramps.push({ t: rDef.t, lateral: lat, position: pos, radius: 4.9 });
  }

  // 9b. Mario Kart 8 Glowing Blue Glide Ramps & Floating Sky Boost Rings!
  const glideRamps: GlideRampInstance[] = [];
  if (config.glideRamps && config.glideRamps.length > 0) {
    const gCanvas = document.createElement('canvas');
    gCanvas.width = 256;
    gCanvas.height = 256;
    const gctx = gCanvas.getContext('2d')!;
    const gg = gctx.createLinearGradient(0, 0, 0, 256);
    gg.addColorStop(0, '#0284c7');
    gg.addColorStop(0.5, '#38bdf8');
    gg.addColorStop(1, '#0ea5e9');
    gctx.fillStyle = gg;
    gctx.fillRect(0, 0, 256, 256);
    gctx.strokeStyle = '#ffffff';
    gctx.lineWidth = 18;
    for (let y = 36; y < 256; y += 72) {
      gctx.beginPath();
      gctx.moveTo(34, y + 34);
      gctx.lineTo(128, y - 16);
      gctx.lineTo(222, y + 34);
      gctx.stroke();
    }
    const glideTex = new THREE.CanvasTexture(gCanvas);
    glideTex.colorSpace = THREE.SRGBColorSpace;
    const glideMat = new THREE.MeshStandardMaterial({
      map: glideTex,
      emissiveMap: glideTex,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.55,
      roughness: 0.18,
      side: THREE.DoubleSide,
    });
    const glideSideMat = new THREE.MeshStandardMaterial({
      color: 0x0369a1,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.45,
    });
    const glideRailMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    disposables.push(glideTex, glideMat, glideSideMat, glideRailMat);

    const beaconPosTmp = new THREE.Vector3();
    for (const gd of config.glideRamps) {
      const frame = spline.getFrameAtT(gd.t);
      const lat = gd.lateral * frame.halfWidth;
      const pos = frame.position.clone().addScaledVector(frame.right, lat);

      trackDummy.position.copy(pos);
      trackDummy.rotation.order = 'YXZ';
      trackDummy.rotation.set(0, Math.atan2(frame.tangent.x, frame.tangent.z), 0);
      trackDummy.scale.set(1, 1, 1);
      trackDummy.updateMatrix();
      const gm = trackDummy.matrix;

      trackBatch.addLocal(rampWedgeGeo, glideSideMat, gm, 0, 0, 0, 0, 0, 0, 1.22, 1.25, 1.15);
      trackBatch.addLocal(rampTopGeo, glideMat, gm, 0, 1.32, -0.18, -Math.PI / 2 - 0.26, 0, 0, 1.22, 1.15, 1);
      for (const s of [-1, 1]) {
        trackBatch.addLocal(rampRailGeo, glideRailMat, gm, s * 4.65, 1.4, -0.12, -0.26, 0, 0);
      }
      const beacon = makeGlowSprite(0x38bdf8, 8.2, 0.62);
      beaconPosTmp.set(0, 3.0, 2.2).applyMatrix4(gm);
      beacon.position.copy(beaconPosTmp);
      group.add(beacon);

      glideRamps.push({
        t: gd.t,
        lateral: lat,
        position: pos,
        radius: 6.2,
        lift: gd.lift ?? 18.5,
      });
    }
  }

  // 9c. MK8 Glowing Electric-Blue Anti-Gravity Entry/Exit Strips & Rails!
  const agStripMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.2,
    roughness: 0.15,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  const agStripGeo = new THREE.PlaneGeometry(1, 2.2);
  agStripGeo.rotateX(-Math.PI / 2);
  const agPylonGeo = new THREE.CylinderGeometry(0.28, 0.36, 4.6, 8);
  const agPylonMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x0284c7,
    emissiveIntensity: 0.6,
    metalness: 0.65,
    roughness: 0.25,
  });
  disposables.push(agStripMat, agStripGeo, agPylonGeo, agPylonMat);

  if (config.antiGravZones && config.antiGravZones.length > 0) {
    const leftAgRail = buildAntiGravRailRibbon(spline, -1, 0.14, 1.12);
    const rightAgRail = buildAntiGravRailRibbon(spline, 1, 0.14, 1.12);
    if (leftAgRail) {
      disposables.push(leftAgRail);
      group.add(new THREE.Mesh(leftAgRail, agStripMat));
    }
    if (rightAgRail) {
      disposables.push(rightAgRail);
      group.add(new THREE.Mesh(rightAgRail, agStripMat));
    }

    for (const z of config.antiGravZones) {
      for (const gateT of [z.tStart, z.tEnd]) {
        const gf = spline.getFrameAtT(gateT);
        const yaw = Math.atan2(gf.tangent.x, gf.tangent.z);
        trackBatch.addWorld(
          agStripGeo,
          agStripMat,
          gf.position.x,
          gf.position.y + 0.18,
          gf.position.z,
          0,
          yaw,
          -gf.bankAngle,
          gf.halfWidth * 2.02,
          1,
          1,
        );
        for (const s of [-1, 1]) {
          const lat = s * (gf.halfWidth + 1.0);
          const pp = gf.position.clone().addScaledVector(gf.right, lat);
          pp.y += Math.sin(gf.bankAngle) * lat + 2.3;
          trackBatch.addWorld(agPylonGeo, agPylonMat, pp.x, pp.y, pp.z, 0, yaw, -gf.bankAngle);
        }
      }
    }
  }

  // 9d. Off-Road Mushroom Shortcut Landmarks (Glowing Lime/Gold Chevrons + Off-Road Guide Strips!)
  if (config.shortcuts && config.shortcuts.length > 0) {
    const scCanvas = document.createElement('canvas');
    scCanvas.width = 256;
    scCanvas.height = 128;
    const sctx = scCanvas.getContext('2d')!;
    sctx.fillStyle = '#052e16';
    sctx.fillRect(0, 0, 256, 128);
    sctx.strokeStyle = '#4ade80';
    sctx.lineWidth = 8;
    sctx.strokeRect(4, 4, 248, 120);
    sctx.fillStyle = '#facc15';
    sctx.font = '900 26px system-ui, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('SHORTCUT >>>', 128, 64, 224);
    const scTex = new THREE.CanvasTexture(scCanvas);
    scTex.colorSpace = THREE.SRGBColorSpace;
    const scSignMat = new THREE.MeshStandardMaterial({
      map: scTex,
      emissiveMap: scTex,
      emissive: 0x4ade80,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      side: THREE.DoubleSide,
    });
    const scSignGeo = new THREE.BoxGeometry(5.8, 2.2, 0.3);
    const scStripGeo = new THREE.PlaneGeometry(3.4, 3.8);
    scStripGeo.rotateX(-Math.PI / 2);
    const scStripMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    disposables.push(scTex, scSignMat, scSignGeo, scStripGeo, scStripMat);

    for (const sc of config.shortcuts) {
      const fEntry = spline.getFrameAtT(sc.tStart);
      const yawEntry = Math.atan2(fEntry.tangent.x, fEntry.tangent.z);
      const entryLat = sc.side * (fEntry.halfWidth + 3.2);
      const entryPos = fEntry.position.clone().addScaledVector(fEntry.right, entryLat);
      trackDummy.position.set(entryPos.x, entryPos.y, entryPos.z);
      trackDummy.rotation.order = 'YXZ';
      trackDummy.rotation.set(0, yawEntry + Math.PI, 0);
      trackDummy.scale.set(1, 1, 1);
      trackDummy.updateMatrix();
      trackBatch.addLocal(scSignGeo, scSignMat, trackDummy.matrix, 0, 3.6, 0, 0, 0, 0);
      trackBatch.addLocal(signPoleGeo, steelMat, trackDummy.matrix, -1.8, 1.8, 0);
      trackBatch.addLocal(signPoleGeo, steelMat, trackDummy.matrix, 1.8, 1.8, 0);

      // Glowing off-road path chevron tiles across the shortcut cut!
      const steps = 4;
      for (let k = 0; k < steps; k++) {
        const st = THREE.MathUtils.lerp(sc.tStart + 0.008, sc.tEnd - 0.008, k / (steps - 1));
        const sf = spline.getFrameAtT(st);
        const slat = sc.side * (sf.halfWidth + 2.8);
        const sp = sf.position.clone().addScaledVector(sf.right, slat);
        trackBatch.addWorld(
          scStripGeo,
          scStripMat,
          sp.x,
          sp.y + 0.16,
          sp.z,
          0,
          Math.atan2(sf.tangent.x, sf.tangent.z),
          0,
        );
      }
    }
  }

  // 9e. Animated 3D Spectator Grandstands (Bleachers via trackBatch + Cheering Fans via 2 InstancedMeshes!)
  interface SpectatorMeta {
    x: number;
    y: number;
    z: number;
    phase: number;
    speed: number;
  }
  const spectatorMetas: SpectatorMeta[] = [];
  if (config.id !== 'rainbow_road') {
    const bleacherStepGeo = new THREE.BoxGeometry(22.0, 1.0, 1.8);
    const bleacherMat = new THREE.MeshStandardMaterial({
      color: config.id === 'bowsers_castle' ? 0x334155 : 0xe2e8f0,
      roughness: 0.65,
      metalness: 0.15,
    });
    const canopyGeo = new THREE.BoxGeometry(22.8, 0.4, 7.6);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.accentColor),
      roughness: 0.4,
    });
    const standPostGeo = new THREE.CylinderGeometry(0.24, 0.24, 7.2, 8);
    disposables.push(bleacherStepGeo, bleacherMat, canopyGeo, canopyMat, standPostGeo);

    const standPlacements: { t: number; side: -1 | 1 }[] = [
      { t: 0.032, side: -1 },
      { t: 0.032, side: 1 },
      { t: 0.068, side: -1 },
      { t: 0.50, side: 1 },
    ];
    for (const sp of standPlacements) {
      const sf = spline.getFrameAtT(sp.t);
      if (sf.openEdge || sf.isAntiGrav) continue;
      const dist = railOffset(sf.halfWidth) + 2.6;
      const standPos = sf.position.clone().addScaledVector(sf.right, sp.side * dist);
      // Face toward the track!
      const yaw = Math.atan2(sf.tangent.x, sf.tangent.z) + (sp.side === 1 ? -Math.PI / 2 : Math.PI / 2);
      trackDummy.position.set(standPos.x, standPos.y, standPos.z);
      trackDummy.rotation.order = 'YXZ';
      trackDummy.rotation.set(0, yaw, 0);
      trackDummy.scale.set(1, 1, 1);
      trackDummy.updateMatrix();
      const sm = trackDummy.matrix;

      // 3 tiered bleacher steps + awning canopy
      for (let tier = 0; tier < 3; tier++) {
        trackBatch.addLocal(bleacherStepGeo, bleacherMat, sm, 0, 0.55 + tier * 1.15, -tier * 1.9);
      }
      trackBatch.addLocal(canopyGeo, canopyMat, sm, 0, 7.2, -1.8, 0.12, 0, 0);
      for (const px of [-10.4, 10.4]) {
        trackBatch.addLocal(standPostGeo, steelMat, sm, px, 3.6, -4.6);
      }

      // Populate ~30 cheering spectators per grandstand (3 rows × 10 seats)
      const localV = new THREE.Vector3();
      for (let tier = 0; tier < 3; tier++) {
        for (let seat = 0; seat < 10; seat++) {
          const sx = -9.4 + seat * 2.08 + ((tier % 2) * 0.45);
          const sy = 1.65 + tier * 1.15;
          const sz = -tier * 1.9;
          localV.set(sx, sy, sz).applyMatrix4(sm);
          spectatorMetas.push({
            x: localV.x,
            y: localV.y,
            z: localV.z,
            phase: seat * 0.42 + tier * 0.75 + sp.t * 12,
            speed: 5.2 + ((seat + tier) % 3) * 0.9,
          });
        }
      }
    }
  }

  let spectatorBodyInst: THREE.InstancedMesh | null = null;
  let spectatorHeadInst: THREE.InstancedMesh | null = null;
  if (spectatorMetas.length > 0) {
    const bodyGeo = new THREE.CapsuleGeometry(0.36, 0.62, 4, 6);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
    const headGeo = new THREE.SphereGeometry(0.32, 8, 6);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    disposables.push(bodyGeo, bodyMat, headGeo, headMat);

    spectatorBodyInst = new THREE.InstancedMesh(bodyGeo, bodyMat, spectatorMetas.length);
    spectatorHeadInst = new THREE.InstancedMesh(headGeo, headMat, spectatorMetas.length);
    spectatorBodyInst.frustumCulled = false;
    spectatorHeadInst.frustumCulled = false;

    const jerseyPalette = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xf97316, 0xa855f7, 0xec4899, 0x06b6d4];
    const headPalette = [0xfde68a, 0xfdba74, 0xd6a679, 0x92400e, 0xfef08a, 0xffedd5];
    const tmpCol = new THREE.Color();
    for (let i = 0; i < spectatorMetas.length; i++) {
      const m = spectatorMetas[i];
      trackDummy.position.set(m.x, m.y, m.z);
      trackDummy.rotation.set(0, 0, 0);
      trackDummy.scale.set(1, 1, 1);
      trackDummy.updateMatrix();
      spectatorBodyInst.setMatrixAt(i, trackDummy.matrix);
      tmpCol.setHex(jerseyPalette[i % jerseyPalette.length]);
      spectatorBodyInst.setColorAt(i, tmpCol);

      trackDummy.position.set(m.x, m.y + 0.72, m.z);
      trackDummy.updateMatrix();
      spectatorHeadInst.setMatrixAt(i, trackDummy.matrix);
      tmpCol.setHex(headPalette[i % headPalette.length]);
      spectatorHeadInst.setColorAt(i, tmpCol);
    }
    spectatorBodyInst.instanceMatrix.needsUpdate = true;
    spectatorHeadInst.instanceMatrix.needsUpdate = true;
    if (spectatorBodyInst.instanceColor) spectatorBodyInst.instanceColor.needsUpdate = true;
    if (spectatorHeadInst.instanceColor) spectatorHeadInst.instanceColor.needsUpdate = true;
    group.add(spectatorBodyInst, spectatorHeadInst);
    disposables.push(spectatorBodyInst, spectatorHeadInst);
  }

  trackBatch.flush(group, disposables);

  // 9f. Rotating MK8 Anti-Gravity Spin-Boost Bumpers!
  const spinBumpers: SpinBumperInstance[] = [];
  if (config.antiGravZones && config.antiGravZones.length > 0) {
    const pedGeo = new THREE.CylinderGeometry(0.9, 1.3, 1.35, 14);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.75,
      roughness: 0.25,
    });
    const rotorGeo = new THREE.TorusGeometry(1.55, 0.34, 10, 20);
    rotorGeo.rotateX(Math.PI / 2);
    const rotorMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.5,
      roughness: 0.12,
      metalness: 0.3,
    });
    const capGeo = new THREE.OctahedronGeometry(0.82, 0);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    });
    disposables.push(pedGeo, pedMat, rotorGeo, rotorMat, capGeo, capMat);

    for (const z of config.antiGravZones) {
      if (!z.bumpers) continue;
      for (const b of z.bumpers) {
        const frame = spline.getFrameAtT(b.t);
        const lat = b.lateral * frame.halfWidth;
        const pos = frame.position.clone().addScaledVector(frame.right, lat);
        pos.y += Math.sin(frame.bankAngle) * lat;

        const bg = new THREE.Group();
        bg.position.copy(pos);
        bg.rotation.order = 'YXZ';
        bg.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
        bg.rotation.z = -frame.bankAngle;

        const ped = new THREE.Mesh(pedGeo, pedMat);
        ped.position.y = 0.68;
        const rotor = new THREE.Mesh(rotorGeo, rotorMat);
        rotor.position.y = 1.45;
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.y = 2.05;
        const halo = makeGlowSprite(0x38bdf8, 5.4, 0.62);
        halo.position.y = 1.6;
        bg.add(ped, rotor, cap, halo);
        group.add(bg);
        spinBumpers.push({ t: b.t, position: pos, radius: 2.55, mesh: bg });
      }
    }
  }

  const skyRings: SkyRingInstance[] = [];
  if (config.skyRings && config.skyRings.length > 0) {
    const ringGeo = new THREE.TorusGeometry(4.4, 0.36, 10, 28);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const innerGeo = new THREE.TorusGeometry(3.85, 0.16, 8, 24);
    const innerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    disposables.push(ringGeo, ringMat, innerGeo, innerMat);

    for (const sr of config.skyRings) {
      const frame = spline.getFrameAtT(sr.t);
      const lat = sr.lateral * frame.halfWidth;
      const pos = frame.position.clone().addScaledVector(frame.right, lat);
      pos.y += sr.height;

      const rg = new THREE.Group();
      rg.position.copy(pos);
      rg.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
      rg.add(
        new THREE.Mesh(ringGeo, ringMat),
        new THREE.Mesh(innerGeo, innerMat),
        makeGlowSprite(0x38bdf8, 10.5, 0.45),
      );
      group.add(rg);
      skyRings.push({ t: sr.t, position: pos, radius: 5.5, mesh: rg });
    }
  }

  // 10. Carved Scowling Stone Thwomps (Bowser's Castle!)
  const thwomps: ThwompInstance[] = [];
  if (config.thwomps && config.thwomps.length > 0) {
    const stoneTex = createStoneMasonryTexture();
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 512;
    faceCanvas.height = 512;
    const fctx = faceCanvas.getContext('2d')!;
    // Chiseled dark granite base + stone block bevel frame
    const fg = fctx.createLinearGradient(0, 0, 0, 512);
    fg.addColorStop(0, '#64748b');
    fg.addColorStop(0.5, '#475569');
    fg.addColorStop(1, '#334155');
    fctx.fillStyle = fg;
    fctx.fillRect(0, 0, 512, 512);
    fctx.strokeStyle = '#1e293b';
    fctx.lineWidth = 22;
    fctx.strokeRect(11, 11, 490, 490);
    // Stone cracks & weathered pits
    fctx.strokeStyle = 'rgba(15,23,42,0.6)';
    fctx.lineWidth = 5;
    fctx.beginPath();
    fctx.moveTo(45, 50); fctx.lineTo(95, 110); fctx.lineTo(82, 160);
    fctx.moveTo(455, 65); fctx.lineTo(410, 125); fctx.lineTo(432, 185);
    fctx.moveTo(60, 440); fctx.lineTo(130, 400);
    fctx.stroke();
    // Deep recessed eye sockets
    fctx.fillStyle = '#0f172a';
    fctx.fillRect(72, 165, 148, 86);
    fctx.fillRect(292, 165, 148, 86);
    // Glowing angry eyes with dark pupils
    for (const ex of [146, 366]) {
      const eg = fctx.createRadialGradient(ex, 208, 6, ex, 208, 56);
      eg.addColorStop(0, '#fef08a');
      eg.addColorStop(0.45, '#ff3b30');
      eg.addColorStop(1, '#991b1b');
      fctx.fillStyle = eg;
      fctx.beginPath();
      fctx.ellipse(ex, 208, 54, 34, 0, 0, Math.PI * 2);
      fctx.fill();
      fctx.fillStyle = '#0f172a';
      fctx.beginPath();
      fctx.arc(ex, 208, 15, 0, Math.PI * 2);
      fctx.fill();
    }
    // Heavy chiseled V-shaped furious stone brow ridge!
    fctx.fillStyle = '#334155';
    fctx.strokeStyle = '#0f172a';
    fctx.lineWidth = 8;
    fctx.beginPath();
    fctx.moveTo(52, 122);
    fctx.lineTo(256, 188);
    fctx.lineTo(460, 122);
    fctx.lineTo(452, 178);
    fctx.lineTo(256, 232);
    fctx.lineTo(60, 178);
    fctx.closePath();
    fctx.fill();
    fctx.stroke();
    // Clenched stone teeth grimace!
    fctx.fillStyle = '#0f172a';
    fctx.fillRect(92, 318, 328, 114);
    fctx.fillStyle = '#e2e8f0';
    for (let tx = 104; tx < 404; tx += 50) {
      fctx.fillRect(tx, 328, 42, 42);
      fctx.fillRect(tx, 380, 42, 42);
    }
    const thwompFaceTex = new THREE.CanvasTexture(faceCanvas);
    thwompFaceTex.colorSpace = THREE.SRGBColorSpace;

    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.78, metalness: 0.18 });
    const faceMat = new THREE.MeshStandardMaterial({ map: thwompFaceTex, roughness: 0.65, metalness: 0.15 });
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.22,
      metalness: 0.85,
    });
    const bodyGeo = new THREE.BoxGeometry(4.6, 5.4, 3.2);
    const bodyMats = [stoneMat, stoneMat, stoneMat, stoneMat, faceMat, faceMat];
    const spikeGeo = new THREE.ConeGeometry(0.66, 1.5, 6);
    const eyeBulbGeo = new THREE.SphereGeometry(0.32, 8, 8);
    disposables.push(stoneTex, thwompFaceTex, stoneMat, faceMat, spikeMat, bodyGeo, spikeGeo, eyeBulbGeo);

    for (const td of config.thwomps) {
      const frame = spline.getFrameAtT(td.t);
      const basePos = frame.position.clone().addScaledVector(frame.right, td.lateral * frame.halfWidth);
      const tGroup = new THREE.Group();
      tGroup.position.set(basePos.x, basePos.y + 8.5, basePos.z);
      tGroup.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z) + Math.PI;

      tGroup.add(new THREE.Mesh(bodyGeo, bodyMats));

      for (const sx of [-2.55, 2.55]) {
        for (const sy of [-1.7, 0, 1.7]) {
          const sp = new THREE.Mesh(spikeGeo, spikeMat);
          sp.position.set(sx, sy, 0);
          sp.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
          tGroup.add(sp);
        }
      }
      for (const sx of [-1.5, 0, 1.5]) {
        const spTop = new THREE.Mesh(spikeGeo, spikeMat);
        spTop.position.set(sx, 3.05, 0);
        tGroup.add(spTop);
      }

      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
      disposables.push(eyeMat);
      for (const zSign of [1, -1]) {
        for (const ex of [-0.96, 0.96]) {
          const eGlow = makeGlowSprite(0xff3b30, 2.5, 0.65);
          eGlow.position.set(ex, 0.55, zSign * 1.74);
          const eBulb = new THREE.Mesh(eyeBulbGeo, eyeMat);
          eBulb.scale.set(1.2, 0.7, 0.35);
          eBulb.position.set(ex, 0.55, zSign * 1.62);
          tGroup.add(eBulb, eGlow);
        }
      }

      group.add(tGroup);
      thwomps.push({
        basePos,
        currentY: basePos.y + 8.5,
        phase: td.phase,
        isSlammed: false,
        mesh: tGroup,
        eyeMat,
        radius: 3.3,
      });
    }
  }

  // 10b. HOA Cul-de-Sac Rogue Patrolling Riding Lawnmowers!
  const mowers: MowerInstance[] = [];
  if (config.mowers && config.mowers.length > 0) {
    const tireGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.42, 12);
    tireGeo.rotateZ(Math.PI / 2);
    const frontTireGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.34, 12);
    frontTireGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.45, 10);
    hubGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.4 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 });
    const headLightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const warnMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const hoodGeo = new THREE.BoxGeometry(1.55, 0.95, 1.85);
    const bodyGeo = new THREE.BoxGeometry(1.65, 0.55, 2.7);
    const deckGeo = new THREE.BoxGeometry(2.35, 0.32, 1.55);
    const seatBaseGeo = new THREE.BoxGeometry(1.1, 0.25, 0.95);
    const seatBackGeo = new THREE.BoxGeometry(1.1, 0.95, 0.22);
    const stemGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.0, 8);
    const wheelRingGeo = new THREE.TorusGeometry(0.32, 0.06, 8, 14);
    const lampGeo = new THREE.SphereGeometry(0.16, 8, 8);
    const flagPoleGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6);
    const flagGeo = new THREE.BoxGeometry(0.05, 0.55, 0.85);
    disposables.push(
      tireGeo, frontTireGeo, hubGeo, tireMat, hubMat, seatMat, deckMat, headLightMat, warnMat,
      hoodGeo, bodyGeo, deckGeo, seatBaseGeo, seatBackGeo, stemGeo, wheelRingGeo, lampGeo, flagPoleGeo, flagGeo,
    );

    for (const md of config.mowers) {
      const frame = spline.getFrameAtT(md.t);
      const paintMat = new THREE.MeshPhongMaterial({
        color: md.color,
        specular: 0xffffff,
        shininess: 110,
        envMap: envMap ?? null,
        reflectivity: 0.22,
        combine: THREE.AddOperation,
      });
      disposables.push(paintMat);

      const mGroup = new THREE.Group();
      const chassis = new THREE.Mesh(bodyGeo, paintMat);
      chassis.position.set(0, 0.72, 0);
      chassis.castShadow = true;

      const hood = new THREE.Mesh(hoodGeo, paintMat);
      hood.position.set(0, 1.32, 0.72);
      hood.castShadow = true;

      const bladeDeck = new THREE.Mesh(deckGeo, deckMat);
      bladeDeck.position.set(0, 0.36, 0.05);

      const seatBase = new THREE.Mesh(seatBaseGeo, seatMat);
      seatBase.position.set(0, 1.28, -0.78);
      const seatBack = new THREE.Mesh(seatBackGeo, seatMat);
      seatBack.position.set(0, 1.72, -1.2);
      seatBack.rotation.x = -0.15;

      const stem = new THREE.Mesh(stemGeo, seatMat);
      stem.position.set(0, 1.55, -0.05);
      stem.rotation.x = -0.35;
      const steerWheel = new THREE.Mesh(wheelRingGeo, seatMat);
      steerWheel.position.set(0, 1.98, -0.22);
      steerWheel.rotation.x = Math.PI / 2 - 0.35;

      // Dual bright headlights + tall red safety pennant flag so racers spot it easily!
      const hlL = new THREE.Mesh(lampGeo, headLightMat);
      hlL.position.set(-0.46, 1.42, 1.66);
      const hlR = new THREE.Mesh(lampGeo, headLightMat);
      hlR.position.set(0.46, 1.42, 1.66);
      const fPole = new THREE.Mesh(flagPoleGeo, hubMat);
      fPole.position.set(-0.68, 2.2, -1.25);
      const flag = new THREE.Mesh(flagGeo, warnMat);
      flag.position.set(-0.68, 3.05, -1.62);

      mGroup.add(chassis, hood, bladeDeck, seatBase, seatBack, stem, steerWheel, hlL, hlR, fPole, flag);

      const wheels: THREE.Object3D[] = [];
      for (const [wx, wy, wz, rear] of [
        [-1.02, 0.56, -0.92, true],
        [1.02, 0.56, -0.92, true],
        [-0.92, 0.4, 0.96, false],
        [0.92, 0.4, 0.96, false],
      ] as [number, number, number, boolean][]) {
        const wPivot = new THREE.Group();
        wPivot.position.set(wx, wy, wz);
        const tMesh = new THREE.Mesh(rear ? tireGeo : frontTireGeo, tireMat);
        const hMesh = new THREE.Mesh(hubGeo, hubMat);
        wPivot.add(tMesh, hMesh);
        mGroup.add(wPivot);
        wheels.push(wPivot);
      }

      const initPos = frame.position.clone();
      mGroup.position.copy(initPos);
      mGroup.scale.setScalar(1.22);
      group.add(mGroup);

      mowers.push({
        position: initPos.clone(),
        basePos: frame.position.clone(),
        rightDir: frame.right.clone(),
        tangentYaw: Math.atan2(frame.tangent.x, frame.tangent.z),
        halfWidth: frame.halfWidth,
        speed: md.speed,
        range: md.range,
        phase: md.phase,
        radius: 2.85,
        mesh: mGroup,
        wheels,
      });
    }
  }

  // 10c. HOA Cul-de-Sac Animated Oscillating Lawn Sprinklers spraying arching water fans (instanced droplets!)
  const sprinklers: SprinklerInstance[] = [];
  let sprinklerDropInst: THREE.InstancedMesh | null = null;
  if (config.sprinklers && config.sprinklers.length > 0) {
    const spBaseGeo = new THREE.BoxGeometry(1.15, 0.24, 0.72);
    const spPipeGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.05, 8);
    spPipeGeo.rotateZ(Math.PI / 2);
    const spBaseMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 });
    const spBrassMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.7 });
    const dropGeo = new THREE.SphereGeometry(0.26, 7, 5);
    const dropMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.85,
    });
    const dropsPerSprinkler = 14;
    sprinklerDropInst = new THREE.InstancedMesh(dropGeo, dropMat, config.sprinklers.length * dropsPerSprinkler);
    sprinklerDropInst.frustumCulled = false;
    group.add(sprinklerDropInst);
    disposables.push(spBaseGeo, spPipeGeo, spBaseMat, spBrassMat, dropGeo, dropMat, sprinklerDropInst);

    const spBatch = new InstancedBatch();
    let nextDropIdx = 0;
    for (const sd of config.sprinklers) {
      const frame = spline.getFrameAtT(sd.t);
      const basePos = frame.position.clone().addScaledVector(frame.right, sd.side * (frame.halfWidth + 2.3));
      const inwardDir = frame.right.clone().multiplyScalar(-sd.side);

      trackDummy.position.set(basePos.x, basePos.y + 0.14, basePos.z);
      trackDummy.rotation.set(0, Math.atan2(frame.tangent.x, frame.tangent.z), 0);
      trackDummy.scale.set(1, 1, 1);
      trackDummy.updateMatrix();
      spBatch.addLocal(spBaseGeo, spBaseMat, trackDummy.matrix, 0, 0, 0);
      spBatch.addLocal(spPipeGeo, spBrassMat, trackDummy.matrix, 0, 0.24, 0);

      sprinklers.push({
        basePos,
        inwardDir,
        sprayPos: basePos.clone().addScaledVector(inwardDir, 6.5),
        sprayRadius: 4.2,
        phase: sd.phase,
        dropletStart: nextDropIdx,
        dropletCount: dropsPerSprinkler,
      });
      nextDropIdx += dropsPerSprinkler;
    }
    spBatch.flush(group, disposables);
  }

  // 11. Embossed Mirror-Gleaming Gold Mario Coins (instanced permanent coins: 60-80 -> 2 draw calls!)
  const coins: CoinInstance[] = [];
  const coinFaceCanvas = document.createElement('canvas');
  coinFaceCanvas.width = 128;
  coinFaceCanvas.height = 128;
  const cctx = coinFaceCanvas.getContext('2d')!;
  cctx.scale(0.5, 0.5);
  const cg = cctx.createRadialGradient(96, 92, 16, 128, 128, 128);
  cg.addColorStop(0, '#fef08a');
  cg.addColorStop(0.55, '#facc15');
  cg.addColorStop(0.88, '#d97706');
  cg.addColorStop(1, '#92400e');
  cctx.fillStyle = cg;
  cctx.fillRect(0, 0, 256, 256);
  // Beveled outer coin ring
  cctx.strokeStyle = '#fef9c3';
  cctx.lineWidth = 14;
  cctx.beginPath();
  cctx.arc(128, 128, 108, 0, Math.PI * 2);
  cctx.stroke();
  cctx.strokeStyle = '#b45309';
  cctx.lineWidth = 6;
  cctx.beginPath();
  cctx.arc(128, 128, 96, 0, Math.PI * 2);
  cctx.stroke();
  // Iconic embossed Mario Coin vertical center pill!
  cctx.fillStyle = '#b45309';
  cctx.beginPath();
  cctx.roundRect(108, 60, 44, 138, 18);
  cctx.fill();
  cctx.fillStyle = '#fde047';
  cctx.beginPath();
  cctx.roundRect(114, 64, 30, 128, 14);
  cctx.fill();
  const coinFaceTex = new THREE.CanvasTexture(coinFaceCanvas);
  coinFaceTex.colorSpace = THREE.SRGBColorSpace;

  const coinGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.24, 14);
  coinGeo.rotateX(Math.PI / 2);
  const coinEdgeMat = new THREE.MeshPhongMaterial({
    color: 0xeab308,
    emissive: 0x92400e,
    emissiveIntensity: 0.34,
    specular: 0xffffff,
    shininess: 145,
    envMap: envMap ?? null,
    reflectivity: 0.3,
    combine: THREE.AddOperation,
  });
  const coinFaceMat = new THREE.MeshPhongMaterial({
    map: coinFaceTex,
    color: 0xffffff,
    emissive: 0x92400e,
    emissiveIntensity: 0.25,
    specular: 0xffffff,
    shininess: 150,
    envMap: envMap ?? null,
    reflectivity: 0.22,
    combine: THREE.AddOperation,
  });
  const coinMats = [coinEdgeMat, coinFaceMat, coinFaceMat];
  disposables.push(coinFaceTex, coinGeo, coinEdgeMat, coinFaceMat);

  let coinId = 0;
  let permanentCoinCount = 0;
  for (const line of config.coinLines) permanentCoinCount += line.count;

  let coinInstMesh: THREE.InstancedMesh | null = null;
  if (permanentCoinCount > 0) {
    coinInstMesh = new THREE.InstancedMesh(coinGeo, coinMats, permanentCoinCount);
    coinInstMesh.frustumCulled = false;
    group.add(coinInstMesh);
    disposables.push(coinInstMesh);

    let cIdx = 0;
    for (const line of config.coinLines) {
      for (let k = 0; k < line.count; k++) {
        const t = (line.tStart + k * 0.0085) % 1;
        const frame = spline.getFrameAtT(t);
        const lat = line.lateral * frame.halfWidth;
        const pos = frame.position.clone().addScaledVector(frame.right, lat);
        pos.y += Math.sin(frame.bankAngle) * lat + 1.25;
        trackDummy.position.copy(pos);
        trackDummy.rotation.set(0, 0, 0);
        trackDummy.scale.set(1, 1, 1);
        trackDummy.updateMatrix();
        coinInstMesh.setMatrixAt(cIdx, trackDummy.matrix);
        coins.push({ id: coinId++, position: pos, mesh: null, instanceIndex: cIdx, active: true, respawnTimer: 0 });
        cIdx++;
      }
    }
    coinInstMesh.instanceMatrix.needsUpdate = true;
  }

  const spawnSpilledCoins = (origin: THREE.Vector3, groundY: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.6;
      const pos = origin.clone();
      pos.y += 1.4;
      const mesh = new THREE.Mesh(coinGeo, coinMats);
      mesh.position.copy(pos);
      group.add(mesh);
      coins.push({
        id: coinId++,
        position: pos,
        mesh,
        active: true,
        respawnTimer: 0,
        temporary: true,
        life: 10.0,
        groundY,
        vel: new THREE.Vector3(Math.cos(ang) * 9, 10 + Math.random() * 3, Math.sin(ang) * 9),
      });
    }
  };

  // 12. High-Craft Architectural, Animated Sky & Natural Track Scenery
  const animatedProps: THREE.Object3D[] = [];
  const fireProps: THREE.Object3D[] = [];
  const swayingPalms: THREE.Object3D[] = [];
  const orbiters: { obj: THREE.Object3D; cx: number; cz: number; rx: number; rz: number; baseY: number; speed: number; phase: number; bobAmp: number; faceTangent: boolean }[] = [];
  buildTrackScenery(spline, group, disposables, animatedProps, fireProps, swayingPalms, shaderMaterials, orbiters, envMap);

  // Freeze matrices on all static track geometry & scenery so Three.js skips per-frame matrix math!
  const dynamicObjs = new Set<THREE.Object3D>();
  const markDynamic = (obj: THREE.Object3D | null | undefined) => {
    if (!obj) return;
    obj.traverse((child) => dynamicObjs.add(child));
    let cur: THREE.Object3D | null = obj.parent;
    while (cur) {
      dynamicObjs.add(cur);
      cur = cur.parent;
    }
  };
  dynamicObjs.add(group);
  markDynamic(lakitu.group);
  markDynamic(oceanOrLavaMesh);
  animatedProps.forEach(markDynamic);
  fireProps.forEach(markDynamic);
  swayingPalms.forEach(markDynamic);
  orbiters.forEach((o) => markDynamic(o.obj));
  coins.forEach((c) => markDynamic(c.mesh));
  thwomps.forEach((t) => markDynamic(t.mesh));
  mowers.forEach((m) => markDynamic(m.mesh));
  skyRings.forEach((sr) => markDynamic(sr.mesh));
  spinBumpers.forEach((sb) => markDynamic(sb.mesh));
  markDynamic(spectatorBodyInst);
  markDynamic(spectatorHeadInst);

  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (!dynamicObjs.has(obj)) {
      obj.matrixAutoUpdate = false;
    }
  });

  const mutation = new TrackMutationController(spline, group, oceanOrLavaMesh);
  scene.add(group);

  return {
    group,
    boostPads,
    ramps,
    glideRamps,
    skyRings,
    spinBumpers,
    coins,
    thwomps,
    mowers,
    sprinklers,
    startLights,
    lakitu,
    mutation,
    spawnSpilledCoins,
    updateVisuals: (time: number, dt: number) => {
      for (const sm of shaderMaterials) {
        sm.uniforms.uTime.value = time;
      }
      boostTex.offset.y = -(time * 2.5) % 1;
      mutation.update(time, dt);

      // Animate floating Sky Boost Rings (widen during Rainbow Road Supernova!)
      const ringScale = mutation.active && config.id === 'rainbow_road' ? 1.45 : 1.0;
      for (let i = 0; i < skyRings.length; i++) {
        const sr = skyRings[i];
        sr.mesh.children[0].rotation.z = time * 1.8 + i;
        sr.mesh.children[1].rotation.z = -time * 2.4 + i;
        sr.mesh.scale.setScalar(ringScale * (1 + Math.sin(time * 4 + i) * 0.05));
      }

      // Animate rotating MK8 Anti-Gravity Spin-Boost Bumpers!
      for (let i = 0; i < spinBumpers.length; i++) {
        const sb = spinBumpers[i];
        const rotor = sb.mesh.children[1];
        const cap = sb.mesh.children[2];
        if (rotor) {
          rotor.rotation.y = time * 3.8 + i;
          const s = 1 + Math.sin(time * 6 + i) * 0.08;
          rotor.scale.set(s, 1, s);
        }
        if (cap) {
          cap.rotation.y = -time * 2.6 + i;
          cap.position.y = 2.05 + Math.sin(time * 5 + i) * 0.14;
        }
      }

      // Animate cheering 3D Spectator Crowds (direct zero-GC matrix Y wave!)
      if (spectatorBodyInst && spectatorHeadInst && spectatorMetas.length > 0) {
        const bArr = spectatorBodyInst.instanceMatrix.array as Float32Array;
        const hArr = spectatorHeadInst.instanceMatrix.array as Float32Array;
        for (let i = 0; i < spectatorMetas.length; i++) {
          const m = spectatorMetas[i];
          const hop = Math.abs(Math.sin(time * m.speed + m.phase)) * 0.42;
          const o = i * 16;
          bArr[o + 13] = m.y + hop;
          hArr[o + 13] = m.y + 0.72 + hop * 1.12;
        }
        spectatorBodyInst.instanceMatrix.needsUpdate = true;
        spectatorHeadInst.instanceMatrix.needsUpdate = true;
      }

      // Living world sky orbiters (blimp, hot-air balloons, seagulls, cosmic moons & comets!)
      for (let i = 0; i < orbiters.length; i++) {
        const o = orbiters[i];
        const a = time * o.speed + o.phase;
        const nx = o.cx + Math.cos(a) * o.rx;
        const nz = o.cz + Math.sin(a) * o.rz;
        const ny = o.baseY + Math.sin(time * 1.4 + o.phase) * o.bobAmp;
        o.obj.position.set(nx, ny, nz);
        if (o.faceTangent) {
          const tx = -Math.sin(a) * o.rx;
          const tz = Math.cos(a) * o.rz;
          o.obj.rotation.y = Math.atan2(tx, tz);
        } else {
          o.obj.rotation.y = a * 0.5;
        }
      }

      // Gentle sea-breeze sway on palm tree crowns
      for (let i = 0; i < swayingPalms.length; i++) {
        swayingPalms[i].rotation.z = Math.sin(time * 1.4 + i) * 0.04;
      }

      // Coins (instanced permanent coins + temporary spilled coins)
      let coinsDirty = false;
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        if (c.temporary) {
          c.life = (c.life ?? 0) - dt;
          if (!c.active || c.life <= 0) {
            if (c.mesh) group.remove(c.mesh);
            coins.splice(i, 1);
            continue;
          }
          if (c.vel) {
            c.vel.y -= 26 * dt;
            c.position.addScaledVector(c.vel, dt);
            const floorY = (c.groundY ?? 0) + 1.1;
            if (c.position.y <= floorY) {
              c.position.y = floorY;
              c.vel.y = Math.abs(c.vel.y) * 0.42;
              c.vel.x *= 0.65;
              c.vel.z *= 0.65;
              if (c.vel.y < 1.2) c.vel.set(0, 0, 0);
            }
          }
          if (c.mesh) {
            c.mesh.position.copy(c.position);
            c.mesh.rotation.y = time * 6 + c.id;
          }
          continue;
        }
        if (!c.active) {
          c.respawnTimer -= dt;
          if (c.respawnTimer <= 0) {
            c.active = true;
          }
        }
        if (coinInstMesh && c.instanceIndex !== undefined) {
          const arr = coinInstMesh.instanceMatrix.array as Float32Array;
          const o = c.instanceIndex * 16;
          if (c.active) {
            const ry = time * 3.4 + c.id * 0.5;
            const cy = Math.cos(ry);
            const sy = Math.sin(ry);
            arr[o] = cy; arr[o + 1] = 0; arr[o + 2] = -sy; arr[o + 3] = 0;
            arr[o + 4] = 0; arr[o + 5] = 1; arr[o + 6] = 0; arr[o + 7] = 0;
            arr[o + 8] = sy; arr[o + 9] = 0; arr[o + 10] = cy; arr[o + 11] = 0;
            arr[o + 12] = c.position.x;
            arr[o + 13] = c.position.y + Math.sin(time * 4 + c.id) * 0.2;
            arr[o + 14] = c.position.z;
            arr[o + 15] = 1;
            coinsDirty = true;
          } else if (arr[o + 5] !== 0) {
            // Hide collected coin once instead of rewriting its matrix every frame while respawning
            arr[o] = 0; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
            arr[o + 4] = 0; arr[o + 5] = 0; arr[o + 6] = 0; arr[o + 7] = 0;
            arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = 0; arr[o + 11] = 0;
            arr[o + 12] = c.position.x; arr[o + 13] = -999; arr[o + 14] = c.position.z; arr[o + 15] = 1;
            coinsDirty = true;
          }
        }
      }
      if (coinInstMesh && coinsDirty) {
        coinInstMesh.instanceMatrix.needsUpdate = true;
      }

      // Thwomps
      for (const th of thwomps) {
        const cycle = (time + th.phase) % 3.8;
        let heightOffset = 8.2;
        let shakeX = 0;
        th.isSlammed = false;
        if (cycle < 1.5) {
          heightOffset = 8.2 + Math.sin(time * 3 + th.phase) * 0.35;
          th.eyeMat.color.setHex(0xfacc15);
        } else if (cycle < 2.0) {
          shakeX = Math.sin(time * 65) * 0.4;
          heightOffset = 8.4;
          th.eyeMat.color.setHex(0xef4444);
        } else if (cycle < 2.2) {
          const frac = (cycle - 2.0) / 0.2;
          heightOffset = THREE.MathUtils.lerp(8.4, 2.6, frac * frac);
          th.isSlammed = frac > 0.65;
          th.eyeMat.color.setHex(0xff2222);
        } else if (cycle < 2.95) {
          heightOffset = 2.6;
          th.isSlammed = true;
          th.eyeMat.color.setHex(0xef4444);
        } else {
          const frac = (cycle - 2.95) / 0.85;
          heightOffset = THREE.MathUtils.lerp(2.6, 8.2, frac);
          th.eyeMat.color.setHex(0xf97316);
        }
        th.currentY = th.basePos.y + heightOffset;
        th.mesh.position.set(th.basePos.x + shakeX, th.currentY, th.basePos.z);
      }

      // Rogue Patrolling Riding Lawnmowers (HOA Cul-de-Sac)
      for (const mw of mowers) {
        const arg = time * mw.speed + mw.phase;
        const lat = Math.sin(arg) * mw.range * mw.halfWidth;
        const velSign = Math.cos(arg) >= 0 ? 1 : -1;
        mw.position.copy(mw.basePos).addScaledVector(mw.rightDir, lat);
        mw.mesh.position.set(mw.position.x, mw.position.y + Math.abs(Math.sin(time * 24 + mw.phase)) * 0.06, mw.position.z);
        // Face across the road in the current patrol direction
        const dirX = mw.rightDir.x * velSign;
        const dirZ = mw.rightDir.z * velSign;
        mw.mesh.rotation.y = Math.atan2(dirX, dirZ);
        for (const w of mw.wheels) {
          w.rotation.x += dt * 7.5;
        }
      }

      // Animated Oscillating Lawn Sprinklers (HOA Cul-de-Sac — direct matrix writes!)
      if (sprinklerDropInst && sprinklers.length > 0) {
        const geyserMult = mutation.active && mutation.meta.sprinklerGeyser ? 2.4 : 1.0;
        const geyserScale = geyserMult > 1 ? 1.45 : 1.0;
        const arr = sprinklerDropInst.instanceMatrix.array as Float32Array;
        for (const sp of sprinklers) {
          const sweep = 0.5 + 0.5 * Math.sin(time * 1.9 + sp.phase);
          const reach = 4.0 + sweep * 7.5;
          const apexH = (3.2 + (1 - sweep * 0.35) * 2.2) * geyserMult;
          sp.sprayPos.copy(sp.basePos).addScaledVector(sp.inwardDir, reach);
          const count = sp.dropletCount;
          const bx = sp.basePos.x;
          const by = sp.basePos.y;
          const bz = sp.basePos.z;
          const ix = sp.inwardDir.x;
          const iz = sp.inwardDir.z;
          for (let i = 0; i < count; i++) {
            const jetIdx = i & 1;
            const u = ((i / count) + time * 1.65 + sp.phase * 0.13) % 1;
            const dist = u * reach;
            const sinArc = Math.sin(u * Math.PI);
            const yArc = 0.45 + sinArc * apexH;
            const sideFan = (jetIdx === 0 ? -0.9 : 0.9) * u;
            const sc = (0.72 + sinArc * 0.65) * geyserScale;
            const o = (sp.dropletStart + i) * 16;
            arr[o] = sc; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
            arr[o + 4] = 0; arr[o + 5] = sc; arr[o + 6] = 0; arr[o + 7] = 0;
            arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = sc; arr[o + 11] = 0;
            arr[o + 12] = bx + ix * dist - iz * sideFan;
            arr[o + 13] = by + yArc;
            arr[o + 14] = bz + iz * dist + ix * sideFan;
            arr[o + 15] = 1;
          }
        }
        sprinklerDropInst.instanceMatrix.needsUpdate = true;
      }

      for (const p of animatedProps) p.rotation.z += dt * 0.55;
      for (const f of fireProps) {
        const s = 0.88 + Math.sin(time * 18 + f.position.x) * 0.22;
        f.scale.set(s, 0.95 + Math.cos(time * 22 + f.position.z) * 0.25, s);
      }
    },
    dispose: () => {
      scene.remove(group);
      disposeObjectTree(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}

// ==================== REALISTIC ARCHITECTURAL & NATURAL SCENERY ====================

function buildTrackScenery(
  spline: TrackSpline,
  group: THREE.Group,
  disposables: { dispose: () => void }[],
  animatedProps: THREE.Object3D[],
  fireProps: THREE.Object3D[],
  swayingPalms: THREE.Object3D[],
  shaderMaterials: THREE.ShaderMaterial[],
  orbiters: SceneryOrbiter[],
  envMap?: THREE.CubeTexture,
) {
  const ctx: SceneryContext = {
    spline,
    group,
    disposables,
    animatedProps,
    fireProps,
    swayingPalms,
    shaderMaterials,
    orbiters,
    envMap,
  };
  switch (spline.config.id) {
    case 'mario_circuit':
      buildMarioCircuitScenery(ctx);
      break;
    case 'koopa_beach':
      buildKoopaBeachScenery(ctx);
      break;
    case 'bowsers_castle':
      buildBowsersCastleScenery(ctx);
      break;
    case 'rainbow_road':
      buildRainbowRoadScenery(ctx);
      break;
    case 'hoa_cul_de_sac':
      buildHoaCulDeSacScenery(ctx);
      break;
    case 'mega_mart':
      buildMegaMartScenery(ctx);
      break;
    case 'pickleball_club':
      buildPickleballClubScenery(ctx);
      break;
    case 'dmv_driftway':
      buildDmvDriftwayScenery(ctx);
      break;
  }
}

// ==================== BALLOON BATTLE ARENA BUILDER ====================

export interface BattleArenaObstacle {
  position: THREE.Vector3;
  radius: number;
}

export interface BuiltBattleArena {
  radius: number;
  obstacles: BattleArenaObstacle[];
  itemSpawns: THREE.Vector3[];
  updateVisuals: (time: number, dt: number) => void;
  dispose: () => void;
}

/**
 * Builds a compact 72m-radius Suburban Cul-de-Sac / Country Club Battle Arena
 * for 8-driver Balloon Pop Mayhem (zero extra draw calls via merged/instanced props!).
 */
export function buildBattleArena(
  scene: THREE.Scene,
  envMap?: THREE.CubeTexture,
  weather: RaceWeather = 'clear',
): BuiltBattleArena {
  const RADIUS = 72;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const skyMat = createAtmosphericSkyMaterial('hoa_cul_de_sac', weather);
  const skyGeo = new THREE.SphereGeometry(950, 28, 18);
  disposables.push(skyGeo, skyMat);
  group.add(new THREE.Mesh(skyGeo, skyMat));

  scene.fog = new THREE.Fog(
    weather === 'night' ? 0x0b1026 : weather === 'sunset' ? 0xea7a42 : weather === 'rain' ? 0x64748b : 0xd8f0ff,
    180,
    720,
  );

  // Outer lawn apron
  const lawnGeo = new THREE.CircleGeometry(280, 48);
  lawnGeo.rotateX(-Math.PI / 2);
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x2f8f3c, roughness: 0.85 });
  const lawn = new THREE.Mesh(lawnGeo, lawnMat);
  lawn.position.y = -0.22;
  lawn.receiveShadow = true;
  disposables.push(lawnGeo, lawnMat);
  group.add(lawn);

  // Arena tarmac court with crisp painted concentric rings & checkered bullseye!
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 512, 512);
  const rad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  rad.addColorStop(0, '#0e7490');
  rad.addColorStop(0.28, '#0e7490');
  rad.addColorStop(0.30, '#facc15');
  rad.addColorStop(0.32, '#334155');
  rad.addColorStop(0.84, '#334155');
  rad.addColorStop(0.88, '#ef4444');
  rad.addColorStop(0.92, '#ffffff');
  rad.addColorStop(1, '#ef4444');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 512, 512);
  // Spokes
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256, 256);
    ctx.lineTo(256 + Math.cos(a) * 245, 256 + Math.sin(a) * 245);
    ctx.stroke();
  }
  const floorTex = new THREE.CanvasTexture(c);
  floorTex.colorSpace = THREE.SRGBColorSpace;
  const floorGeo = new THREE.CircleGeometry(RADIUS, 56);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: weather === 'rain' ? 0.26 : 0.62,
    metalness: weather === 'rain' ? 0.25 : 0.08,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  disposables.push(floorTex, floorGeo, floorMat);
  group.add(floor);

  // Bouncy red/white perimeter wall ring
  const wallGeo = new THREE.CylinderGeometry(RADIUS + 0.8, RADIUS + 0.8, 3.8, 48, 1, true);
  const wallTex = createCurbTexture('#ef4444', '#ffffff');
  wallTex.repeat.set(36, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.45, side: THREE.DoubleSide });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.y = 1.9;
  disposables.push(wallGeo, wallTex, wallMat);
  group.add(wall);

  // Center raised HOA Fountain + 4 tactical cover pillars around the arena
  const obstacles: BattleArenaObstacle[] = [];
  const centerBaseGeo = new THREE.CylinderGeometry(7.2, 8.2, 2.2, 20);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
  const waterMat = new THREE.MeshPhongMaterial({ color: 0x38bdf8, specular: 0xffffff, shininess: 140, envMap: envMap ?? null });
  const centerBase = new THREE.Mesh(centerBaseGeo, stoneMat);
  centerBase.position.y = 1.1;
  const centerWater = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 0.3, 20), waterMat);
  centerWater.position.y = 2.25;
  const fountainTop = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 4.2, 14), stoneMat);
  fountainTop.position.y = 3.8;
  const fountainCrown = new THREE.Mesh(new THREE.SphereGeometry(2.0, 12, 8), waterMat);
  fountainCrown.position.y = 6.2;
  group.add(centerBase, centerWater, fountainTop, fountainCrown);
  disposables.push(centerBaseGeo, stoneMat, waterMat, centerWater.geometry, fountainTop.geometry, fountainCrown.geometry);
  obstacles.push({ position: new THREE.Vector3(0, 0, 0), radius: 8.4 });

  const pillarColors = [0xf43f5e, 0x06b6d4, 0x22c55e, 0xf59e0b];
  const pillarGeo = new THREE.CylinderGeometry(3.8, 4.4, 5.4, 14);
  const capGeo = new THREE.ConeGeometry(5.6, 2.8, 8);
  disposables.push(pillarGeo, capGeo);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const px = Math.cos(a) * 34;
    const pz = Math.sin(a) * 34;
    const pMat = new THREE.MeshStandardMaterial({ color: pillarColors[i], roughness: 0.4 });
    disposables.push(pMat);
    const p = new THREE.Mesh(pillarGeo, pMat);
    p.position.set(px, 2.7, pz);
    const cap = new THREE.Mesh(capGeo, stoneMat);
    cap.position.set(px, 6.6, pz);
    group.add(p, cap);
    obstacles.push({ position: new THREE.Vector3(px, 0, pz), radius: 4.6 });
  }

  // 8 respawning battle item box coordinates (4 inner ring + 4 outer ring)
  const itemSpawns: THREE.Vector3[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    itemSpawns.push(new THREE.Vector3(Math.cos(a) * 20, 1.35, Math.sin(a) * 20));
    itemSpawns.push(new THREE.Vector3(Math.cos(a + Math.PI / 4) * 52, 1.35, Math.sin(a + Math.PI / 4) * 52));
  }

  scene.add(group);
  return {
    radius: RADIUS,
    obstacles,
    itemSpawns,
    updateVisuals: (time: number) => {
      skyMat.uniforms.uTime.value = time;
      fountainCrown.position.y = 6.1 + Math.sin(time * 4.5) * 0.35;
      fountainCrown.rotation.y = time * 1.4;
    },
    dispose: () => {
      scene.remove(group);
      disposeObjectTree(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}

