import * as THREE from 'three';
import { TrackSpline } from './TrackSpline';
import { TrackConfig } from '../data/tracks';
import {
  createAtmosphericSkyMaterial,
  createTropicalWaterMaterial,
  createMoltenLavaMaterial,
  createRainbowRoadShaderMaterial,
  createWaterfallMaterial,
  createTerrainShaderMaterial,
} from '../effects/WorldShaders';
import { makeGlowSprite } from '../entities/KartBody';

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

export interface CoinInstance {
  id: number;
  position: THREE.Vector3;
  mesh: THREE.Mesh;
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
  droplets: THREE.Mesh[];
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
  coins: CoinInstance[];
  thwomps: ThwompInstance[];
  mowers: MowerInstance[];
  sprinklers: SprinklerInstance[];
  startLights: THREE.MeshStandardMaterial[];
  lakitu: LakituRig;
  spawnSpilledCoins: (origin: THREE.Vector3, groundY: number, count: number) => void;
  updateVisuals: (time: number, dt: number) => void;
  dispose: () => void;
}

// ==================== HIGH-CRAFT PROCEDURAL TEXTURES ====================

function createOrganicGrassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#479c30';
  ctx.fillRect(0, 0, 512, 512);

  // Soft natural mottled meadow patches (organic turf, no fake checkerboard!)
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 24 + Math.random() * 54;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const col = i % 3 === 0 ? 'rgba(116, 198, 66, 0.24)' : i % 3 === 1 ? 'rgba(42, 114, 34, 0.24)' : 'rgba(148, 178, 56, 0.16)';
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine grass blade strokes
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(215, 245, 130, 0.14)' : 'rgba(22, 68, 22, 0.16)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 7);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.anisotropy = 2;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOrganicSandTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e7ca88';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle wind-swept sand ripples
  for (let y = 0; y < 512; y += 16) {
    ctx.strokeStyle = 'rgba(195, 152, 82, 0.22)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      const wy = y + Math.sin(x * 0.03 + y * 0.1) * 4;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,230,0.22)' : 'rgba(165,120,62,0.16)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = 2;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFoliageTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1f6f2c';
  ctx.fillRect(0, 0, 256, 256);
  // Layered dappled sunlit leaf clusters
  const shades = ['#14532d', '#166534', '#228b22', '#4ade80', '#84cc16'];
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = shades[i % shades.length];
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.beginPath();
    ctx.ellipse(x, y, 10 + Math.random() * 12, 6 + Math.random() * 8, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBarkTexture(palm = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = palm ? '#8f6440' : '#5e3c24';
  ctx.fillRect(0, 0, 128, 256);
  if (palm) {
    // Horizontal ringed palm bark ridges
    for (let y = 0; y < 256; y += 14) {
      ctx.fillStyle = 'rgba(56, 34, 18, 0.55)';
      ctx.fillRect(0, y, 128, 4);
      ctx.fillStyle = 'rgba(210, 170, 125, 0.25)';
      ctx.fillRect(0, y + 4, 128, 3);
    }
  } else {
    // Vertical rough oak bark grooves
    for (let x = 0; x < 128; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? 'rgba(35, 20, 10, 0.45)' : 'rgba(130, 92, 60, 0.25)';
      ctx.fillRect(x, 0, 3, 256);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPalmFrondTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 512);

  // Central sunlit yellow-green rachis spine
  const spineGrad = ctx.createLinearGradient(0, 512, 0, 0);
  spineGrad.addColorStop(0, '#65a30d');
  spineGrad.addColorStop(1, '#a3e635');
  ctx.strokeStyle = spineGrad;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(128, 508);
  ctx.lineTo(128, 12);
  ctx.stroke();

  // Individual feathered tapered palm leaflets fanning along both sides!
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const y = 480 - t * 455;
    const span = Math.sin(t * Math.PI * 0.88 + 0.14) * 116;
    const droop = 22 + (1 - t) * 18;
    for (const side of [-1, 1]) {
      ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#16a34a';
      ctx.beginPath();
      ctx.moveTo(128, y + 6);
      ctx.quadraticCurveTo(128 + side * span * 0.55, y - 14, 128 + side * span, y + droop);
      ctx.quadraticCurveTo(128 + side * span * 0.5, y + 8, 128, y - 5);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCurvedPalmFrondGeo(): THREE.BufferGeometry {
  // Arched 3D curved frond plane (base at origin, curves outward along +Z and droops gracefully downward!)
  const geo = new THREE.PlaneGeometry(3.2, 7.6, 2, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // -3.8 (base) to +3.8 (tip)
    const t = (y + 3.8) / 7.6; // 0..1
    const zOut = t * 7.2;
    const yArch = Math.sin(t * Math.PI * 0.72) * 1.95 - t * t * 1.45;
    const vFold = -Math.abs(x) * 0.22; // realistic V-folded frond cross-section!
    pos.setXYZ(i, x, yArch + vFold, zOut);
  }
  geo.computeVertexNormals();
  return geo;
}

function createStoneMasonryTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3f3b4d';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 32;
    for (let x = -32; x < 256; x += 64) {
      const shade = 48 + ((r * 13 + x * 7) % 28);
      ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade + 8})`;
      ctx.fillRect(x + off + 3, r * rh + 3, 58, rh - 6);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + off + 3, r * rh + 3, 58, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStadiumTierTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 256);

  const shirtPalette = ['#e11d48', '#2563eb', '#f59e0b', '#10b981', '#8b5cf6', '#f97316', '#f8fafc', '#06b6d4'];
  const skinPalette = ['#f8d2b4', '#e8b490', '#c98e6b', '#f2c8a2'];

  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const grad = ctx.createLinearGradient(0, y, 0, y + 32);
    grad.addColorStop(0, '#334155');
    grad.addColorStop(0.24, '#64748b');
    grad.addColorStop(0.75, '#cbd5e1');
    grad.addColorStop(1, '#475569');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 512, 32);

    // Lively sunlit racing stadium crowd + seats!
    for (let x = 10; x < 502; x += 16) {
      if (x > 224 && x < 288) continue; // center stairwell
      // Seat back
      ctx.fillStyle = row % 2 === 0 ? '#1e40af' : '#991b1b';
      ctx.fillRect(x, y + 12, 12, 12);
      // Spectator shoulders + head (leave natural ~15% empty seats)
      const h = (row * 31 + x * 7) % 19;
      if (h > 2) {
        ctx.fillStyle = shirtPalette[h % shirtPalette.length];
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 10, 10, 11, 3);
        ctx.fill();
        ctx.fillStyle = skinPalette[(row + x) % skinPalette.length];
        ctx.beginPath();
        ctx.arc(x + 6, y + 7, 3.6, 0, Math.PI * 2);
        ctx.fill();
        // Occasional cheering cap / raised hand
        if (h % 5 === 0) {
          ctx.fillStyle = shirtPalette[(h + 3) % shirtPalette.length];
          ctx.fillRect(x + 2, y + 3, 8, 2.5);
        }
      }
    }
  }
  // Center concrete stairwell with yellow safety handrails
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(228, 0, 56, 256);
  for (let sy = 0; sy < 256; sy += 16) {
    ctx.fillStyle = 'rgba(30,41,59,0.22)';
    ctx.fillRect(228, sy, 56, 3);
  }
  ctx.fillStyle = '#facc15';
  ctx.fillRect(226, 0, 4, 256);
  ctx.fillRect(282, 0, 4, 256);

  // Sleek front concrete wall advertising strip
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 232, 512, 24);
  ctx.fillStyle = '#facc15';
  ctx.font = '900 15px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ MIDLIFE GRAND PRIX  •  MARIO CIRCUIT  •  SUPER TURBO ★', 256, 249);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

function createGasGiantTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#1e1b4b');
  grad.addColorStop(0.16, '#6d28d9');
  grad.addColorStop(0.30, '#f472b6');
  grad.addColorStop(0.42, '#fb923c');
  grad.addColorStop(0.55, '#a855f7');
  grad.addColorStop(0.70, '#38bdf8');
  grad.addColorStop(0.84, '#4c1d95');
  grad.addColorStop(1.0, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Swirling atmospheric storm bands & Great Red/Gold Storm Oval
  for (let i = 0; i < 28; i++) {
    const y = (i / 28) * 256;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 4 + (i % 3) * 3;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      const wy = y + Math.sin(x * 0.025 + i) * 5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
  ctx.beginPath();
  ctx.ellipse(210, 108, 42, 18, -0.1, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlimpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#f8fafc');
  bg.addColorStop(0.45, '#ffffff');
  bg.addColorStop(0.52, '#e62429');
  bg.addColorStop(0.65, '#1d4ed8');
  bg.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 40px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MIDLIFE GP', 256, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSponsorBillboardTexture(label: string, bgA: string, bgB: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 512, 192);
  g.addColorStop(0, bgA);
  g.addColorStop(1, bgB);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadTexture(config: TrackConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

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

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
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

function createBannerTexture(title: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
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

function createQBlockTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#fbbf24');
  grad.addColorStop(1, '#d97706');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 238, 238);
  ctx.fillStyle = '#78350f';
  for (const [rx, ry] of [[34, 34], [222, 34], [34, 222], [222, 222]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = '900 154px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#78350f';
  ctx.fillText('?', 134, 142);
  ctx.fillStyle = '#fef9c3';
  ctx.fillText('?', 126, 134);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ==================== 3D UNDULATING TERRAIN & GEOMETRY BUILDERS ====================

function buildUndulatingTerrain(
  spline: TrackSpline,
  theme: 'mario_circuit' | 'koopa_beach' | 'hoa_cul_de_sac',
  disposables: { dispose: () => void }[],
): THREE.Mesh {
  const size = theme === 'koopa_beach' ? 680 : 1280;
  const segs = 48;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmpPt = new THREE.Vector3();
  const cCol = new THREE.Color();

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
      // Multi-octave rolling Mario countryside hills + dramatic outer mountain ridge!
      const hWave =
        Math.sin(wx * 0.011 + 0.5) * Math.cos(wz * 0.012 - 0.3) * 26 +
        Math.sin(wx * 0.025 - wz * 0.019) * 12 +
        Math.cos(wx * 0.006 + wz * 0.007) * 22;
      const distFromCenter = Math.hypot(wx - centerX, wz - centerZ);
      const rimRidge = THREE.MathUtils.smoothstep(distFromCenter, 260, 540) * 66;
      const finalY = THREE.MathUtils.lerp(nearestY - 0.4, Math.max(0.5, hWave + 18 + rimRidge), hillBlend);
      pos.setY(i, finalY);
    } else if (theme === 'hoa_cul_de_sac') {
      // Suburban neighborhood: flat manicured front lawns near houses, gently rolling distant green foothills!
      const distFromCenter = Math.hypot(wx - centerX, wz - centerZ);
      const yardBlend = THREE.MathUtils.smoothstep(dist, roadClearance + 36, roadClearance + 185);
      const gentleRoll =
        Math.sin(wx * 0.009 + 0.4) * Math.cos(wz * 0.009 - 0.2) * 10 +
        Math.cos(wx * 0.018 - wz * 0.015) * 4;
      const outerFoothill = THREE.MathUtils.smoothstep(distFromCenter, 290, 540) * 42;
      const finalY = THREE.MathUtils.lerp(nearestY - 0.35, Math.max(0.2, gentleRoll + 6 + outerFoothill), yardBlend);
      pos.setY(i, finalY);
    } else {
      // Koopa Beach: warm sandy shoreline sloping smoothly right down into the turquoise ocean!
      const distFromIsland = Math.hypot(wx - centerX, wz - centerZ);
      const duneWave =
        Math.sin(wx * 0.022) * Math.cos(wz * 0.02) * 3.2 +
        Math.cos(wx * 0.04 + wz * 0.035) * 1.4;
      const islandEdgeDrop = THREE.MathUtils.smoothstep(distFromIsland, 155, 225) * 7.2;
      const finalY =
        THREE.MathUtils.lerp(nearestY - 0.35, Math.max(-2.2, duneWave + 1.4), hillBlend) - islandEdgeDrop;
      pos.setY(i, finalY);
    }
    tmpPt.set(0, 0, 0);
  }

  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i);
    const wy = pos.getY(i);
    const wz = pos.getZ(i);
    const ny = nrm.getY(i);
    const macro = 0.5 + 0.5 * Math.sin(wx * 0.015 + wz * 0.012) * Math.cos(wx * 0.009 - wz * 0.019);

    if (theme === 'mario_circuit') {
      // Calibrated slope-aware tri-blend: rich emerald valleys -> golden sunlit crests -> warm sandstone cliff slopes!
      const elev = THREE.MathUtils.clamp(wy / 52, 0, 1);
      const cliff = THREE.MathUtils.smoothstep(1 - ny, 0.018, 0.085);
      const grassR = THREE.MathUtils.lerp(0.68, 1.08, elev) * (0.9 + macro * 0.18);
      const grassG = THREE.MathUtils.lerp(0.86, 1.06, elev) * (0.92 + macro * 0.14);
      const grassB = THREE.MathUtils.lerp(0.66, 0.84, elev);
      cCol.setRGB(
        THREE.MathUtils.lerp(grassR, 1.12, cliff),
        THREE.MathUtils.lerp(grassG, 0.86, cliff),
        THREE.MathUtils.lerp(grassB, 0.62, cliff),
      );
    } else {
      // Koopa Beach: dark wet shoreline sand -> sunlit cream dunes -> lush coastal turf tufts
      const dry = THREE.MathUtils.clamp((wy + 1.4) / 3.4, 0, 1);
      const bluff = THREE.MathUtils.smoothstep(wy, 3.0, 5.8);
      cCol.setRGB(
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.7, 1.04, dry), 0.74, bluff),
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.68, 1.01, dry), 0.96, bluff),
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.62, 0.94, dry), 0.68, bluff),
      );
    }
    colors[i * 3] = cCol.r;
    colors[i * 3 + 1] = cCol.g;
    colors[i * 3 + 2] = cCol.b;
  }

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

    const pL = f.position.clone().addScaledVector(f.right, lOff);
    const pR = f.position.clone().addScaledVector(f.right, rOff);
    pL.y += yOffset;
    pR.y += yOffset;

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

    const p0 = f0.position.clone().addScaledVector(f0.right, lateralFn(f0.halfWidth));
    const p1 = f1.position.clone().addScaledVector(f1.right, lateralFn(f1.halfWidth));
    const u0 = (flipU ? -1 : 1) * (i / n) * uRepeatTotal;
    const u1 = (flipU ? -1 : 1) * ((i + 1) / n) * uRepeatTotal;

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
  for (const s of [-1, 1]) {
    const g = new THREE.Mesh(glassGeo, blackMat);
    g.position.set(s * 0.21, 1.52, 0.58);
    const l = new THREE.Mesh(lensGeo, lensMat);
    l.position.set(s * 0.21, 1.52, 0.57);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), blackMat);
    pup.position.set(s * 0.21, 1.52, 0.6);
    group.add(g, l, pup);
  }
  const pole = new THREE.Mesh(poleGeo, redMat);
  group.add(shell, shellRim, head, pole);

  const line = new THREE.Mesh(lineGeo, cloudMat);
  line.position.set(3.2, 2.05, 0.5);
  group.add(line);

  const signalHousing = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.35 }));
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
): BuiltTrack {
  const config = spline.config;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const shaderMaterials: THREE.ShaderMaterial[] = [];

  // 1. Custom GLSL Atmospheric Rayleigh/Mie Sky Dome with Volumetric Clouds & Sun!
  const skyMat = createAtmosphericSkyMaterial(config.id);
  const skyGeo = new THREE.SphereGeometry(1100, 32, 20);
  disposables.push(skyGeo, skyMat);
  shaderMaterials.push(skyMat);
  group.add(new THREE.Mesh(skyGeo, skyMat));

  scene.fog = new THREE.Fog(config.fogColor, config.fogNear, config.fogFar);

  // 2. Real Sculpted 3D Undulating Terrain & GLSL Water / Lava!
  if (config.id === 'mario_circuit' || config.id === 'hoa_cul_de_sac') {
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
      roughness: config.id === 'koopa_beach' ? 0.68 : 0.72,
      metalness: config.id === 'koopa_beach' ? 0.06 : 0.12,
    });
  }
  disposables.push(roadTex, roadGeo, roadMat);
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
  const deckDrop = config.id === 'bowsers_castle' ? -4.8 : config.id === 'rainbow_road' ? -1.4 : -2.4;
  const leftDeckEdge = buildVerticalWallRibbon(spline, (hw) => -hw - 1.7, deckDrop, 0.14, 32, false);
  const rightDeckEdge = buildVerticalWallRibbon(spline, (hw) => hw + 1.7, deckDrop, 0.14, 32, false);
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
    const leftRailGeo = buildVerticalWallRibbon(spline, (hw) => -railOffset(hw), 0, railHeight, railRepeats, true, false);
    const rightRailGeo = buildVerticalWallRibbon(spline, (hw) => railOffset(hw), 0, railHeight, railRepeats, true, true);
    disposables.push(railTex, railMat, leftRailGeo, rightRailGeo);
    group.add(new THREE.Mesh(leftRailGeo, railMat), new THREE.Mesh(rightRailGeo, railMat));
  }

  // 7. Automatic Glowing Corner Chevron Signs (`>>>`) on sharp curves!
  const chevTex = createChevronSignTexture(config.id === 'rainbow_road');
  const chevGeo = new THREE.BoxGeometry(5.6, 2.6, 0.35);
  const chevMat = new THREE.MeshStandardMaterial({
    map: chevTex,
    emissiveMap: chevTex,
    emissive: config.id === 'rainbow_road' ? 0x38bdf8 : 0xfacc15,
    emissiveIntensity: 0.65,
    roughness: 0.3,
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
    const signGroup = new THREE.Group();
    signGroup.position.set(pos.x, pos.y, pos.z);
    signGroup.rotation.y = Math.atan2(f.tangent.x, f.tangent.z) + (outsideSign > 0 ? -0.35 : 0.35);

    const board = new THREE.Mesh(chevGeo, chevMat);
    board.position.y = 3.2;
    if (f.curvature < 0) board.scale.x = -1;
    const p1 = new THREE.Mesh(signPoleGeo, steelMat);
    p1.position.set(-1.6, 1.5, 0);
    const p2 = new THREE.Mesh(signPoleGeo, steelMat);
    p2.position.set(1.6, 1.5, 0);
    signGroup.add(board, p1, p2);
    group.add(signGroup);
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

  // Painted Starting Grid Boxes for all 8 karts!
  const gridTex = createStartGridBoxTexture();
  const gridGeo = new THREE.PlaneGeometry(3.4, 4.4);
  const gridMat = new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, depthWrite: false });
  disposables.push(gridTex, gridGeo, gridMat);
  for (let gIdx = 0; gIdx < 8; gIdx++) {
    const row = Math.floor(gIdx / 2);
    const col = gIdx % 2 === 0 ? -1 : 1;
    const distBack = 9 + row * 7.5;
    const tPos = (((-distBack / spline.totalLength) % 1) + 1) % 1;
    const gf = spline.getFrameAtT(tPos);
    const gp = gf.position.clone().addScaledVector(gf.right, col * 3.6);
    const box = new THREE.Mesh(gridGeo, gridMat);
    box.position.set(gp.x, gp.y + 0.12, gp.z);
    box.rotation.order = 'YXZ';
    box.rotation.y = Math.atan2(gf.tangent.x, gf.tangent.z);
    box.rotation.x = -Math.PI / 2;
    group.add(box);
  }

  // Architectural Steel Truss Gantry
  const gantry = new THREE.Group();
  gantry.position.copy(startFrame.position);
  gantry.rotation.y = startYaw;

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
      const bar = new THREE.Mesh(crossBarGeo, gantrySteelMat);
      bar.position.set(bx, y, 0);
      bar.rotation.z = (y % 4.8 < 2.4 ? 1 : -1) * 0.45;
      gantry.add(bar);
    }
  }

  const bannerTex = createBannerTexture(config.name);
  const bannerGeo = new THREE.BoxGeometry(startFrame.halfWidth * 2 + 4.4, 3.5, 1.35);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.25,
    metalness: 0.35,
  });
  disposables.push(bannerTex, bannerGeo, bannerMat);
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 12.8, 0);
  banner.castShadow = true;
  gantry.add(banner);

  // 3 Countdown Traffic Lights hanging under gantry
  const startLights: THREE.MeshStandardMaterial[] = [];
  const housingGeo = new THREE.BoxGeometry(7.0, 1.85, 1.35);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.4 });
  const bulbGeo = new THREE.SphereGeometry(0.56, 14, 14);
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

  // 9. Emissive Rainbow Boost Pads & Jump Trick Ramps
  const boostTex = createBoostTexture();
  const boostMat = new THREE.MeshStandardMaterial({
    map: boostTex,
    emissiveMap: boostTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });
  disposables.push(boostTex, boostMat);
  const boostPads: BoostPadInstance[] = [];

  for (const bp of config.boostPads) {
    const frame = spline.getFrameAtT(bp.t);
    const lat = bp.lateral * frame.halfWidth;
    const pos = frame.position.clone().addScaledVector(frame.right, lat);
    const padGeo = new THREE.PlaneGeometry(4.9, bp.length ?? 10.2);
    disposables.push(padGeo);
    const mesh = new THREE.Mesh(padGeo, boostMat);
    mesh.position.copy(pos).add(new THREE.Vector3(0, 0.16, 0));
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
    mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);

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
    curveSegments: 10,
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

    const rampGroup = new THREE.Group();
    rampGroup.position.copy(pos);
    rampGroup.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);

    const wedge = new THREE.Mesh(rampWedgeGeo, rampMat);
    rampGroup.add(wedge);

    const topStrip = new THREE.Mesh(rampTopGeo, boostMat);
    topStrip.position.set(0, 1.06, -0.15);
    topStrip.rotation.x = -Math.PI / 2 - 0.245;
    rampGroup.add(topStrip);

    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(rampRailGeo, rampRailMat);
      rail.position.set(s * 3.82, 1.15, -0.1);
      rail.rotation.x = -0.245;
      rampGroup.add(rail);
    }

    group.add(rampGroup);
    ramps.push({ t: rDef.t, lateral: lat, position: pos, radius: 4.9 });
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

  // 10c. HOA Cul-de-Sac Animated Oscillating Lawn Sprinklers spraying arching water fans!
  const sprinklers: SprinklerInstance[] = [];
  if (config.sprinklers && config.sprinklers.length > 0) {
    const spBaseGeo = new THREE.BoxGeometry(1.15, 0.24, 0.72);
    const spPipeGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.05, 8);
    spPipeGeo.rotateZ(Math.PI / 2);
    const spBaseMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 });
    const spBrassMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.7 });
    const dropGeo = new THREE.SphereGeometry(0.26, 8, 6);
    const dropMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.85,
    });
    disposables.push(spBaseGeo, spPipeGeo, spBaseMat, spBrassMat, dropGeo, dropMat);

    for (const sd of config.sprinklers) {
      const frame = spline.getFrameAtT(sd.t);
      const basePos = frame.position.clone().addScaledVector(frame.right, sd.side * (frame.halfWidth + 2.3));
      const inwardDir = frame.right.clone().multiplyScalar(-sd.side);

      const spGroup = new THREE.Group();
      spGroup.position.set(basePos.x, basePos.y + 0.14, basePos.z);
      spGroup.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);
      const base = new THREE.Mesh(spBaseGeo, spBaseMat);
      const pipe = new THREE.Mesh(spPipeGeo, spBrassMat);
      pipe.position.y = 0.24;
      spGroup.add(base, pipe);
      group.add(spGroup);

      // 14 shimmering animated water beads forming 2 arching jet streams sweeping across the lane!
      const droplets: THREE.Mesh[] = [];
      for (let d = 0; d < 14; d++) {
        const drop = new THREE.Mesh(dropGeo, dropMat);
        drop.position.copy(basePos);
        group.add(drop);
        droplets.push(drop);
      }

      sprinklers.push({
        basePos,
        inwardDir,
        sprayPos: basePos.clone().addScaledVector(inwardDir, 6.5),
        sprayRadius: 4.2,
        phase: sd.phase,
        droplets,
      });
    }
  }

  // 11. Embossed Mirror-Gleaming Gold Mario Coins (raised rim + vertical slot + CubeTexture sheen!)
  const coins: CoinInstance[] = [];
  const coinFaceCanvas = document.createElement('canvas');
  coinFaceCanvas.width = 256;
  coinFaceCanvas.height = 256;
  const cctx = coinFaceCanvas.getContext('2d')!;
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

  const coinGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.24, 22);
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
  for (const line of config.coinLines) {
    for (let k = 0; k < line.count; k++) {
      const t = (line.tStart + k * 0.0085) % 1;
      const frame = spline.getFrameAtT(t);
      const pos = frame.position.clone().addScaledVector(frame.right, line.lateral * frame.halfWidth);
      pos.y += 1.25;
      const mesh = new THREE.Mesh(coinGeo, coinMats);
      mesh.position.copy(pos);
      group.add(mesh);
      coins.push({ id: coinId++, position: pos, mesh, active: true, respawnTimer: 0 });
    }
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

  scene.add(group);

  return {
    group,
    boostPads,
    ramps,
    coins,
    thwomps,
    mowers,
    sprinklers,
    startLights,
    lakitu,
    spawnSpilledCoins,
    updateVisuals: (time: number, dt: number) => {
      for (const sm of shaderMaterials) {
        sm.uniforms.uTime.value = time;
      }
      boostTex.offset.y = -(time * 2.5) % 1;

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

      // Coins
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        if (c.temporary) {
          c.life = (c.life ?? 0) - dt;
          if (!c.active || c.life <= 0) {
            group.remove(c.mesh);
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
          c.mesh.position.copy(c.position);
          c.mesh.rotation.y = time * 6 + c.id;
          continue;
        }
        if (!c.active) {
          c.respawnTimer -= dt;
          if (c.respawnTimer <= 0) {
            c.active = true;
            c.mesh.visible = true;
          }
        } else {
          c.mesh.rotation.y = time * 3.4 + c.id * 0.5;
          c.mesh.position.y = c.position.y + Math.sin(time * 4 + c.id) * 0.2;
        }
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

      // Animated Oscillating Lawn Sprinklers (HOA Cul-de-Sac)
      for (const sp of sprinklers) {
        // Oscillating spray reach sweeps smoothly between 3.5 and 11.5 units across the asphalt!
        const sweep = 0.5 + 0.5 * Math.sin(time * 1.9 + sp.phase);
        const reach = 4.0 + sweep * 7.5;
        const apexH = 3.2 + (1 - sweep * 0.35) * 2.2;
        sp.sprayPos.copy(sp.basePos).addScaledVector(sp.inwardDir, reach);
        const count = sp.droplets.length;
        for (let i = 0; i < count; i++) {
          const jetIdx = i % 2; // two slightly offset streams for a fan look
          const u = ((i / count) + time * 1.65 + sp.phase * 0.13) % 1;
          const dist = u * reach;
          const yArc = 0.45 + Math.sin(u * Math.PI) * apexH;
          const sideFan = (jetIdx === 0 ? -0.9 : 0.9) * u;
          const drop = sp.droplets[i];
          drop.position.set(
            sp.basePos.x + sp.inwardDir.x * dist - sp.inwardDir.z * sideFan,
            sp.basePos.y + yArc,
            sp.basePos.z + sp.inwardDir.z * dist + sp.inwardDir.x * sideFan,
          );
          const sc = 0.72 + Math.sin(u * Math.PI) * 0.65;
          drop.scale.setScalar(sc);
        }
      }

      for (const p of animatedProps) p.rotation.z += dt * 0.55;
      for (const f of fireProps) {
        const s = 0.88 + Math.sin(time * 18 + f.position.x) * 0.22;
        f.scale.set(s, 0.95 + Math.cos(time * 22 + f.position.z) * 0.25, s);
      }
    },
    dispose: () => {
      scene.remove(group);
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
  orbiters: { obj: THREE.Object3D; cx: number; cz: number; rx: number; rz: number; baseY: number; speed: number; phase: number; bobAmp: number; faceTangent: boolean }[],
  envMap?: THREE.CubeTexture,
) {
  const theme = spline.config.id;
  const frames = spline.frames;

  if (theme === 'mario_circuit') {
    // Glossy Metallic Green Warp Pipes, Bark-Textured Organic Leafy Trees, Modern Stadium Grandstands & Peach's Castle!
    const pipeMat = new THREE.MeshPhongMaterial({
      color: 0x16a34a,
      specular: 0xdcfce7,
      shininess: 125,
      envMap: envMap ?? null,
      reflectivity: 0.16,
      combine: THREE.AddOperation,
    });
    const pipeHoleMat = new THREE.MeshBasicMaterial({ color: 0x052e16 });
    const pipeBodyGeo = new THREE.CylinderGeometry(2.15, 2.15, 6.4, 20);
    const pipeRimGeo = new THREE.CylinderGeometry(2.6, 2.6, 1.55, 20);
    const pipeHoleGeo = new THREE.CircleGeometry(1.92, 18);
    pipeHoleGeo.rotateX(-Math.PI / 2);

    const piranhaMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const piranhaHeadGeo = new THREE.SphereGeometry(1.45, 14, 12);
    const lipGeo = new THREE.TorusGeometry(1.12, 0.25, 10, 14);
    const qTex = createQBlockTexture();
    const qGeo = new THREE.BoxGeometry(2.7, 2.7, 2.7);
    const qMat = new THREE.MeshStandardMaterial({
      map: qTex,
      roughness: 0.25,
      metalness: 0.35,
    });

    const barkTex = createBarkTexture(false);
    const foliageTex = createFoliageTexture();
    const treeTrunkGeo = new THREE.CylinderGeometry(0.58, 1.05, 5.6, 10);
    const treeTrunkMat = new THREE.MeshLambertMaterial({ map: barkTex });
    const leafGeo = new THREE.DodecahedronGeometry(2.7, 1);
    const leafMat1 = new THREE.MeshLambertMaterial({ map: foliageTex, color: 0xd8f8c4 });
    const leafMat2 = new THREE.MeshLambertMaterial({ map: foliageTex, color: 0xa7e888 });

    const makeShroomCapTex = (bg: string, hi: string) => {
      const mc = document.createElement('canvas');
      mc.width = 512;
      mc.height = 256;
      const mctx = mc.getContext('2d')!;
      const mg = mctx.createLinearGradient(0, 0, 0, 256);
      mg.addColorStop(0, hi);
      mg.addColorStop(0.7, bg);
      mg.addColorStop(1, '#1e1b4b');
      mctx.fillStyle = mg;
      mctx.fillRect(0, 0, 512, 256);
      // Iconic big round glossy white Mario mushroom spots cleanly painted into the cap!
      mctx.fillStyle = '#fffef5';
      for (const [sx, sy, rx, ry] of [
        [64, 138, 38, 32],
        [192, 138, 38, 32],
        [320, 138, 38, 32],
        [448, 138, 38, 32],
        [128, 62, 34, 24],
        [256, 62, 34, 24],
        [384, 62, 34, 24],
      ]) {
        mctx.beginPath();
        mctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        mctx.fill();
      }
      // Cream gill trim along the underside lip
      mctx.fillStyle = '#fef3c7';
      mctx.fillRect(0, 232, 512, 24);
      const t = new THREE.CanvasTexture(mc);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const shroomRedTex = makeShroomCapTex('#dc2626', '#f87171');
    const shroomBlueTex = makeShroomCapTex('#2563eb', '#60a5fa');

    const tentCapGeo = new THREE.SphereGeometry(5.8, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const tentStemGeo = new THREE.CylinderGeometry(2.8, 3.6, 5.4, 18);
    const tentCapRed = new THREE.MeshPhongMaterial({ map: shroomRedTex, specular: 0xffffff, shininess: 95 });
    const tentCapBlue = new THREE.MeshPhongMaterial({ map: shroomBlueTex, specular: 0xffffff, shininess: 95 });
    const tentStemMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.58 });
    const spotGeo = new THREE.SphereGeometry(0.1, 4, 4);

    disposables.push(
      pipeMat, pipeHoleMat, pipeBodyGeo, pipeRimGeo, pipeHoleGeo,
      piranhaMat, whiteMat, piranhaHeadGeo, lipGeo, qTex, qGeo, qMat,
      barkTex, foliageTex, treeTrunkGeo, treeTrunkMat, leafGeo, leafMat1, leafMat2,
      shroomRedTex, shroomBlueTex, tentCapGeo, tentStemGeo, tentCapRed, tentCapBlue, tentStemMat, spotGeo,
    );

    // Architectural Modern Racing Stadium Grandstands (Steel Struts + Curved Roof Canopy + Concrete Seating Tiers!)
    const tierTex = createStadiumTierTexture();
    const tierMat = new THREE.MeshLambertMaterial({ map: tierTex });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.28,
      metalness: 0.25,
    });
    const strutSteelMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.8,
      roughness: 0.25,
    });
    const floodLightMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    disposables.push(tierTex, tierMat, canopyMat, strutSteelMat, floodLightMat);

    const startF = frames[0];
    const startYaw = Math.atan2(startF.tangent.x, startF.tangent.z);
    for (const side of [-1, 1]) {
      const stand = new THREE.Group();
      const sp = startF.position.clone().addScaledVector(startF.right, side * (startF.halfWidth + 24));
      stand.position.set(sp.x, sp.y, sp.z);
      stand.rotation.y = startYaw;

      // True 3D stepped concrete stadium seating tiers!
      const tierCount = 6;
      for (let t = 0; t < tierCount; t++) {
        const tierH = 1.45;
        const tierW = 1.75;
        const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(tierW, (t + 1) * tierH, 42), tierMat);
        stepMesh.position.set(-side * 3.8 + side * t * 1.65, ((t + 1) * tierH) * 0.5, 0);
        stand.add(stepMesh);
      }
      // Back concrete retaining wall
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 10.2, 42.4), canopyMat);
      backWall.position.set(side * 5.6, 5.1, 0);
      stand.add(backWall);

      // Angled white tubular steel roof columns
      for (let z = -18; z <= 18; z += 9) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 13.5, 8), strutSteelMat);
        col.position.set(side * 5.2, 6.75, z);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.32, 0.32), strutSteelMat);
        arm.position.set(side * 0.4, 13.0, z);
        arm.rotation.z = side * 0.14;
        stand.add(col, arm);
      }

      // Sleek overhanging curved white fiberglass stadium canopy roof + racing color fascia
      const roof = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.55, 44), canopyMat);
      roof.position.set(side * 0.2, 13.3, 0);
      roof.rotation.z = side * 0.14;
      const fascia = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 1.05, 44),
        side > 0 ? tentCapRed : tentCapBlue,
      );
      fascia.position.set(-side * 5.7, 12.5, 0);
      stand.add(roof, fascia);

      // Stadium Floodlight Banks with crisp additive daylight glare halos!
      for (const fz of [-20, 20]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 22, 10), strutSteelMat);
        tower.position.set(side * 6.0, 11, fz);
        const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.2, 4.2), floodLightMat);
        lampHead.position.set(side * 5.4, 21.5, fz);
        lampHead.rotation.z = side * 0.45;
        const lampGlow = makeGlowSprite(0xfffbeb, 10.5, 0.48);
        lampGlow.position.set(side * 4.8, 21.3, fz);
        stand.add(tower, lampHead, lampGlow);
      }
      group.add(stand);
    }

    // Detailed Peach's Castle Landmark with painted masonry, stained-glass medallion, battlements & pennants!
    const castle = new THREE.Group();
    castle.position.set(112, 1, -34);
    const cwCanvas = document.createElement('canvas');
    cwCanvas.width = 256;
    cwCanvas.height = 256;
    const cwCtx = cwCanvas.getContext('2d')!;
    cwCtx.fillStyle = '#faf5ef';
    cwCtx.fillRect(0, 0, 256, 256);
    cwCtx.strokeStyle = 'rgba(180, 162, 142, 0.45)';
    cwCtx.lineWidth = 2;
    for (let y = 0; y < 256; y += 32) {
      cwCtx.beginPath(); cwCtx.moveTo(0, y); cwCtx.lineTo(256, y); cwCtx.stroke();
      const off = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = off; x < 256; x += 64) {
        cwCtx.beginPath(); cwCtx.moveTo(x, y); cwCtx.lineTo(x, y + 32); cwCtx.stroke();
      }
    }
    // Arched palace windows painted cleanly into masonry
    for (const wx of [48, 128, 208]) {
      cwCtx.fillStyle = '#38bdf8';
      cwCtx.beginPath();
      cwCtx.arc(wx, 120, 14, Math.PI, 0);
      cwCtx.lineTo(wx + 14, 152);
      cwCtx.lineTo(wx - 14, 152);
      cwCtx.closePath();
      cwCtx.fill();
      cwCtx.strokeStyle = '#facc15';
      cwCtx.lineWidth = 3;
      cwCtx.stroke();
    }
    const castleWallTex = new THREE.CanvasTexture(cwCanvas);
    castleWallTex.wrapS = THREE.RepeatWrapping;
    castleWallTex.wrapT = THREE.RepeatWrapping;
    castleWallTex.repeat.set(2, 1.5);
    castleWallTex.colorSpace = THREE.SRGBColorSpace;

    const glassCanvas = document.createElement('canvas');
    glassCanvas.width = 256;
    glassCanvas.height = 256;
    const gctx = glassCanvas.getContext('2d')!;
    const gg = gctx.createRadialGradient(128, 128, 12, 128, 128, 126);
    gg.addColorStop(0, '#fef08a');
    gg.addColorStop(0.45, '#f472b6');
    gg.addColorStop(0.75, '#38bdf8');
    gg.addColorStop(1, '#1d4ed8');
    gctx.fillStyle = gg;
    gctx.fillRect(0, 0, 256, 256);
    gctx.strokeStyle = '#facc15';
    gctx.lineWidth = 8;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      gctx.beginPath(); gctx.moveTo(128, 128); gctx.lineTo(128 + Math.cos(a) * 126, 128 + Math.sin(a) * 126); gctx.stroke();
    }
    gctx.fillStyle = '#facc15';
    gctx.beginPath(); gctx.arc(128, 128, 36, 0, Math.PI * 2); gctx.fill();
    const stainedGlassTex = new THREE.CanvasTexture(glassCanvas);
    stainedGlassTex.colorSpace = THREE.SRGBColorSpace;

    const castleWallMat = new THREE.MeshStandardMaterial({ map: castleWallTex, roughness: 0.55 });
    const castleRoofMat = new THREE.MeshStandardMaterial({ color: 0xe62429, roughness: 0.26, metalness: 0.2 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.14 });
    const glassMat = new THREE.MeshStandardMaterial({
      map: stainedGlassTex,
      emissiveMap: stainedGlassTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
      roughness: 0.1,
    });
    const castleGateMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78 });
    const pennantMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4, side: THREE.DoubleSide });
    disposables.push(castleWallTex, stainedGlassTex, castleWallMat, castleRoofMat, goldMat, glassMat, castleGateMat, pennantMat);

    const keep = new THREE.Mesh(new THREE.BoxGeometry(36, 24, 28), castleWallMat);
    keep.position.y = 12;
    const upperKeep = new THREE.Mesh(new THREE.BoxGeometry(24, 14, 20), castleWallMat);
    upperKeep.position.y = 28;
    // Crenellated stone battlements along the keep roof!
    for (let bx = -16; bx <= 16; bx += 4) {
      const mF = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 1.4), castleWallMat);
      mF.position.set(bx, 25.0, 13.6);
      const mB = mF.clone();
      mB.position.z = -13.6;
      castle.add(mF, mB);
    }
    // Grand oak entrance door
    const gate = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 1.2, 16, 1, false, 0, Math.PI), castleGateMat);
    gate.rotation.x = Math.PI / 2;
    gate.rotation.z = Math.PI / 2;
    gate.position.set(0, 6.5, 14.1);
    const gateBase = new THREE.Mesh(new THREE.BoxGeometry(11, 7, 1.2), castleGateMat);
    gateBase.position.set(0, 3.5, 14.1);

    const centralTower = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.4, 46, 18), castleWallMat);
    centralTower.position.y = 23;
    const centralSpire = new THREE.Mesh(new THREE.ConeGeometry(8.8, 19, 18), castleRoofMat);
    centralSpire.position.y = 55;
    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(2.8, 0), goldMat);
    crown.position.y = 66;
    const crownGlow = makeGlowSprite(0xfef08a, 14, 0.55);
    crownGlow.position.y = 66;
    const windowDisc = new THREE.Mesh(new THREE.CircleGeometry(4.8, 22), glassMat);
    windowDisc.position.set(0, 22, 14.35);
    const windowRim = new THREE.Mesh(new THREE.TorusGeometry(4.9, 0.55, 8, 24), goldMat);
    windowRim.position.set(0, 22, 14.35);
    castle.add(keep, upperKeep, gate, gateBase, centralTower, centralSpire, crown, crownGlow, windowDisc, windowRim);

    const pennantGeo = new THREE.PlaneGeometry(5.5, 2.2);
    disposables.push(pennantGeo);
    for (const [tx, tz] of [[-18, 14], [18, 14], [-18, -14], [18, -14]]) {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.9, 34, 16), castleWallMat);
      tw.position.set(tx, 17, tz);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(5.9, 13, 16), castleRoofMat);
      sp.position.set(tx, 40, tz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5.5, 6), goldMat);
      pole.position.set(tx, 48.5, tz);
      const flag = new THREE.Mesh(pennantGeo, pennantMat);
      flag.position.set(tx + 2.8, 50.2, tz);
      castle.add(tw, sp, pole, flag);
    }
    group.add(castle);

    // Circling MIDLIFE GP Airship Blimp soaring high above the sunlit valley!
    const blimp = new THREE.Group();
    const blimpTex = createBlimpTexture();
    const blimpMat = new THREE.MeshPhongMaterial({ map: blimpTex, shininess: 65, specular: 0xffffff });
    const blimpHull = new THREE.Mesh(new THREE.SphereGeometry(11, 20, 14), blimpMat);
    blimpHull.scale.set(0.95, 0.85, 2.35);
    const blimpGondola = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 8.5), strutSteelMat);
    blimpGondola.position.set(0, -9.8, 0);
    const finGeo = new THREE.BoxGeometry(0.4, 7.5, 8.5);
    const finTop = new THREE.Mesh(finGeo, tentCapRed);
    finTop.position.set(0, 6.2, -18.5);
    const finSide = new THREE.Mesh(new THREE.BoxGeometry(15, 0.4, 8.0), tentCapBlue);
    finSide.position.set(0, 0, -18.5);
    blimp.add(blimpHull, blimpGondola, finTop, finSide);
    group.add(blimp);
    disposables.push(blimpTex, blimpMat, finGeo);
    orbiters.push({ obj: blimp, cx: 110, cz: -30, rx: 145, rz: 135, baseY: 82, speed: 0.08, phase: 2.35, bobAmp: 3.5, faceTangent: true });

    // 3 Colorful Mario-Style Hot-Air Balloons bobbing in the distant sky!
    const balloonColors = [0xef4444, 0xfacc15, 0x3b82f6];
    const balloonEnvGeo = new THREE.SphereGeometry(7.2, 16, 12);
    const balloonBasketGeo = new THREE.BoxGeometry(2.6, 2.2, 2.6);
    disposables.push(balloonEnvGeo, balloonBasketGeo);
    for (let b = 0; b < 3; b++) {
      const bal = new THREE.Group();
      const bMat = new THREE.MeshStandardMaterial({ color: balloonColors[b], roughness: 0.42 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
      disposables.push(bMat, stripeMat);
      const env = new THREE.Mesh(balloonEnvGeo, bMat);
      env.scale.set(1, 1.18, 1);
      const band = new THREE.Mesh(new THREE.TorusGeometry(7.25, 0.8, 8, 20), stripeMat);
      band.rotation.x = Math.PI / 2;
      const basket = new THREE.Mesh(balloonBasketGeo, treeTrunkMat);
      basket.position.y = -11.5;
      bal.add(env, band, basket);
      group.add(bal);
      orbiters.push({
        obj: bal,
        cx: 95 + (b - 1) * 90,
        cz: -135 + b * 45,
        rx: 28,
        rz: 22,
        baseY: 56 + b * 11,
        speed: 0.06 + b * 0.015,
        phase: b * 2.1,
        bobAmp: 4.0,
        faceTangent: false,
      });
    }

    // Overhead Festival Bunting Flags spanning the track + Trackside Sponsor Billboards!
    const flagColors = [0xef4444, 0xfacc15, 0x2563eb, 0x22c55e, 0xf97316];
    const flagGeo = new THREE.ConeGeometry(0.95, 1.85, 3);
    flagGeo.rotateX(Math.PI);
    const flagMats = flagColors.map((c) => new THREE.MeshLambertMaterial({ color: c }));
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
    const flagPoleGeo = new THREE.CylinderGeometry(0.18, 0.24, 15, 8);
    disposables.push(flagGeo, wireMat, flagPoleGeo, ...flagMats);
    for (const fi of [22, 72, 130, 195]) {
      if (fi >= frames.length) continue;
      const f = frames[fi];
      const span = new THREE.Group();
      span.position.copy(f.position);
      span.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
      const hw = f.halfWidth + 2.4;
      for (const s of [-1, 1]) {
        const pole = new THREE.Mesh(flagPoleGeo, strutSteelMat);
        pole.position.set(s * hw, 7.5, 0);
        span.add(pole);
      }
      const wire = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.1, 0.1), wireMat);
      wire.position.set(0, 13.6, 0);
      span.add(wire);
      for (let k = -6; k <= 6; k++) {
        const fl = new THREE.Mesh(flagGeo, flagMats[Math.abs(k + fi) % flagMats.length]);
        fl.position.set(k * (hw * 0.145), 12.6 - Math.cos((k / 6) * 1.1) * 0.9, 0);
        span.add(fl);
      }
      group.add(span);
    }

    // Trackside Sponsor Billboards
    const billboardDefs = [
      { idx: 44, side: 1, label: 'SUPER TURBO', a: '#dc2626', b: '#7f1d1d', acc: '#facc15' },
      { idx: 105, side: -1, label: 'MIDLIFE GP', a: '#1d4ed8', b: '#0f172a', acc: '#38bdf8' },
      { idx: 168, side: 1, label: 'COUPON KING', a: '#059669', b: '#064e3b', acc: '#fde047' },
    ];
    const bbGeo = new THREE.BoxGeometry(11.5, 4.4, 0.5);
    disposables.push(bbGeo);
    for (const bd of billboardDefs) {
      if (bd.idx >= frames.length) continue;
      const f = frames[bd.idx];
      const tex = createSponsorBillboardTexture(bd.label, bd.a, bd.b, bd.acc);
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 });
      disposables.push(tex, mat);
      const bbGroup = new THREE.Group();
      const pos = f.position.clone().addScaledVector(f.right, bd.side * (f.halfWidth + 11));
      bbGroup.position.set(pos.x, pos.y, pos.z);
      bbGroup.rotation.y = Math.atan2(f.tangent.x, f.tangent.z) - bd.side * 0.45;
      const board = new THREE.Mesh(bbGeo, mat);
      board.position.y = 4.6;
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.6, 8), strutSteelMat);
      legL.position.set(-4.2, 2.3, 0);
      const legR = legL.clone();
      legR.position.set(4.2, 2.3, 0);
      bbGroup.add(board, legL, legR);
      group.add(bbGroup);
    }

    // Roadside Scenery: Batched with InstancedMesh for silky-smooth 60 FPS!
    const dummy = new THREE.Object3D();
    const pipePos: THREE.Vector3[] = [];
    const piranhaPos: THREE.Vector3[] = [];
    const tentRedPos: THREE.Vector3[] = [];
    const tentBluePos: THREE.Vector3[] = [];
    const qBlockPos: THREE.Vector3[] = [];
    const treePos: THREE.Vector3[] = [];

    for (let i = 24; i < frames.length - 20; i += 14) {
      const f = frames[i];
      for (const side of [-1, 1]) {
        const dist = f.halfWidth + 16 + ((i * 5) % 12);
        const pos = f.position.clone().addScaledVector(f.right, side * dist);
        const proj = spline.project(pos);
        if (Math.abs(proj.lateral) < proj.frame.halfWidth + 8) continue;

        const kind = (i + (side > 0 ? 1 : 0)) % 4;
        if (kind === 0) {
          pipePos.push(pos);
          if (i % 28 === 10) piranhaPos.push(pos);
        } else if (kind === 1) {
          if (i % 2 === 0) tentRedPos.push(pos);
          else tentBluePos.push(pos);
        } else if (kind === 2) {
          for (let b = -1; b <= 1; b++) {
            qBlockPos.push(new THREE.Vector3(pos.x + b * 2.9, pos.y + 6.6, pos.z));
          }
        } else {
          treePos.push(pos);
        }
      }
    }

    const addInstanced = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      items: { pos: THREE.Vector3; sx?: number; sy?: number; sz?: number; ox?: number; oy?: number; oz?: number }[],
    ) => {
      if (items.length === 0) return;
      const im = new THREE.InstancedMesh(geo, mat, items.length);
      for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        dummy.position.set(it.pos.x + (it.ox ?? 0), it.pos.y + (it.oy ?? 0), it.pos.z + (it.oz ?? 0));
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1);
        dummy.updateMatrix();
        im.setMatrixAt(idx, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      group.add(im);
    };

    // Pipes & Piranha Plants
    addInstanced(pipeBodyGeo, pipeMat, pipePos.map((pos) => ({ pos, oy: 3.2 })));
    addInstanced(pipeRimGeo, pipeMat, pipePos.map((pos) => ({ pos, oy: 6.4 })));
    addInstanced(pipeHoleGeo, pipeHoleMat, pipePos.map((pos) => ({ pos, oy: 7.2 })));
    addInstanced(piranhaHeadGeo, piranhaMat, piranhaPos.map((pos) => ({ pos, oy: 8.6 })));
    addInstanced(lipGeo, whiteMat, piranhaPos.map((pos) => ({ pos, oy: 8.9, oz: 0.9 })));

    // Mushroom Tents (glossy painted spotted caps + cream stalks!)
    const allTents = [...tentRedPos, ...tentBluePos];
    addInstanced(tentStemGeo, tentStemMat, allTents.map((pos) => ({ pos, oy: 2.7 })));
    addInstanced(tentCapGeo, tentCapRed, tentRedPos.map((pos) => ({ pos, oy: 5.2 })));
    addInstanced(tentCapGeo, tentCapBlue, tentBluePos.map((pos) => ({ pos, oy: 5.2 })));

    // Floating ?-Blocks
    addInstanced(qGeo, qMat, qBlockPos.map((pos) => ({ pos })));

    // Organic Bark-Textured Trees with Dappled Multi-Lobe Foliage Crowns
    addInstanced(treeTrunkGeo, treeTrunkMat, treePos.map((pos) => ({ pos, oy: 2.8 })));
    addInstanced(leafGeo, leafMat1, [
      ...treePos.map((pos) => ({ pos, oy: 6.4, sx: 1.25, sy: 0.95, sz: 1.25 })),
      ...treePos.map((pos) => ({ pos, oy: 9.2, sx: 0.72, sy: 0.72, sz: 0.72 })),
    ]);
    addInstanced(leafGeo, leafMat2, [
      ...treePos.map((pos) => ({ pos, ox: 1.5, oy: 7.8, oz: 0.9, sx: 0.85, sy: 0.8, sz: 0.85 })),
      ...treePos.map((pos) => ({ pos, ox: -1.4, oy: 7.6, oz: -0.8, sx: 0.82, sy: 0.78, sz: 0.82 })),
    ]);
  } else if (theme === 'koopa_beach') {
    // 1. Sculpted Giant Koopa Shell Rock Monument with raised hexagonal emerald shell scutes!
    const shellRock = new THREE.Group();
    shellRock.position.set(112, 0, -45);
    const rockFoliage = createFoliageTexture();
    const rockGreen = new THREE.MeshLambertMaterial({ map: rockFoliage, color: 0x76e076 });
    const scuteMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55, metalness: 0.08 });
    const scuteEdgeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
    const rockCream = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
    const rockHole = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const hexPlateGeo = new THREE.CylinderGeometry(8.5, 9.6, 2.8, 6);
    disposables.push(rockFoliage, rockGreen, scuteMat, scuteEdgeMat, rockCream, rockHole, hexPlateGeo);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(35, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
      rockGreen,
    );
    dome.scale.set(1.15, 0.92, 1.35);
    // Raised hexagonal Koopa shell scute plates across the dome!
    const topScute = new THREE.Mesh(hexPlateGeo, scuteMat);
    topScute.position.set(0, 32.0, 0);
    topScute.scale.set(1.35, 1.0, 1.5);
    shellRock.add(topScute);
    for (let sIdx = 0; sIdx < 6; sIdx++) {
      const a = (sIdx / 6) * Math.PI * 2;
      const sc = new THREE.Mesh(hexPlateGeo, scuteMat);
      sc.position.set(Math.cos(a) * 23, 21.5, Math.sin(a) * 27);
      sc.lookAt(0, 4, 0);
      sc.rotateX(Math.PI / 2);
      sc.scale.set(1.15, 0.95, 1.15);
      shellRock.add(sc);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(36.5, 5.5, 12, 26), rockCream);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.12, 1.32, 1);
    rim.position.y = 4;
    const cave = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 6, 16), rockHole);
    cave.rotation.x = Math.PI / 2;
    cave.position.set(0, 6, 44);
    shellRock.add(dome, rim, cave);
    // Animated GLSL Cascading Waterfall pouring down the Giant Koopa Shell Rock into a foaming splash pool!
    const waterfallMat = createWaterfallMaterial();
    shaderMaterials.push(waterfallMat);
    const waterfallGeo = new THREE.PlaneGeometry(14, 34, 1, 6);
    const wPos = waterfallGeo.attributes.position;
    for (let wi = 0; wi < wPos.count; wi++) {
      const wy = wPos.getY(wi);
      const frac = (wy + 17) / 34; // 0 bottom -> 1 top
      wPos.setZ(wi, Math.sin((1 - frac) * Math.PI * 0.5) * 6.5);
    }
    waterfallGeo.computeVertexNormals();
    const waterfall = new THREE.Mesh(waterfallGeo, waterfallMat);
    waterfall.position.set(-22, 16, 36);
    waterfall.rotation.y = -0.58;
    const splashRingGeo = new THREE.TorusGeometry(8.5, 1.8, 8, 20);
    splashRingGeo.rotateX(Math.PI / 2);
    const splashMat = new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.78 });
    const splashRing = new THREE.Mesh(splashRingGeo, splashMat);
    splashRing.position.set(-25, 0.6, 40);
    shellRock.add(waterfall, splashRing);
    disposables.push(waterfallMat, waterfallGeo, splashRingGeo, splashMat);
    group.add(shellRock);

    // Sunlit Wooden Beach Pier + Coastal Surfboards near the start bay!
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92603c, roughness: 0.86 });
    const tikiFlameMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
    disposables.push(woodMat, tikiFlameMat);
    const pier = new THREE.Group();
    pier.position.set(-48, 0.6, 52);
    pier.rotation.y = -0.55;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.55, 38), woodMat);
    deck.position.set(0, 2.2, 0);
    pier.add(deck);
    for (let pz = -16; pz <= 16; pz += 8) {
      for (const px of [-4.2, 4.2]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 6.2, 8), woodMat);
        piling.position.set(px, 0.4, pz);
        pier.add(piling);
      }
    }
    group.add(pier);

    // Roadside Flickering Tiki Torches with warm additive flame halos!
    const torchPoleGeo = new THREE.CylinderGeometry(0.22, 0.3, 5.2, 8);
    const torchCupGeo = new THREE.CylinderGeometry(0.52, 0.28, 0.85, 8);
    const torchFlameGeo = new THREE.ConeGeometry(0.45, 1.35, 7);
    disposables.push(torchPoleGeo, torchCupGeo, torchFlameGeo);
    for (let i = 6; i < frames.length; i += 24) {
      const f = frames[i];
      const side = (i / 24) % 2 === 0 ? 1 : -1;
      const tp = f.position.clone().addScaledVector(f.right, side * (f.halfWidth + 8.5));
      const torch = new THREE.Group();
      torch.position.set(tp.x, tp.y - 0.3, tp.z);
      const pole = new THREE.Mesh(torchPoleGeo, woodMat);
      pole.position.y = 2.6;
      const cup = new THREE.Mesh(torchCupGeo, woodMat);
      cup.position.y = 5.3;
      const fl = new THREE.Mesh(torchFlameGeo, tikiFlameMat);
      fl.position.y = 6.2;
      const flGlow = makeGlowSprite(0xfb923c, 5.2, 0.62);
      flGlow.position.y = 6.3;
      torch.add(pole, cup, fl, flGlow);
      fireProps.push(fl);
      group.add(torch);
    }

    // Animated Circling Coastal Seagulls gliding through the tropical sky!
    const gullWingGeo = new THREE.BoxGeometry(2.6, 0.12, 0.65);
    const gullMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    disposables.push(gullWingGeo, gullMat);
    for (let g = 0; g < 6; g++) {
      const gull = new THREE.Group();
      const wL = new THREE.Mesh(gullWingGeo, gullMat);
      wL.position.set(1.1, 0.25, 0);
      wL.rotation.z = 0.28;
      const wR = new THREE.Mesh(gullWingGeo, gullMat);
      wR.position.set(-1.1, 0.25, 0);
      wR.rotation.z = -0.28;
      gull.add(wL, wR);
      group.add(gull);
      orbiters.push({
        obj: gull,
        cx: 65 + (g % 2) * 85,
        cz: -60 + (g % 3) * 45,
        rx: 55 + g * 8,
        rz: 48 + g * 6,
        baseY: 28 + (g % 3) * 7,
        speed: 0.28 + (g % 3) * 0.05,
        phase: g * 1.15,
        bobAmp: 2.0,
        faceTangent: true,
      });
    }

    // Red/White Striped Coastal Lighthouse with radiant beacon glow halo!
    const lh = new THREE.Group();
    lh.position.set(-140, -0.5, -140);
    const lhWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const lhRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
    const lhGlow = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    disposables.push(lhWhite, lhRed, lhGlow);
    for (let s = 0; s < 5; s++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(5.5 - s * 0.65, 6.2 - s * 0.65, 9, 16),
        s % 2 === 0 ? lhWhite : lhRed,
      );
      seg.position.y = 4.5 + s * 9;
      lh.add(seg);
    }
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 5, 14), lhGlow);
    lantern.position.y = 47.5;
    const beaconHalo = makeGlowSprite(0xfef08a, 24, 0.72);
    beaconHalo.position.y = 47.5;
    const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 5, 14), lhRed);
    lhRoof.position.y = 52.5;
    lh.add(lantern, beaconHalo, lhRoof);
    group.add(lh);

    // 2. REALISTIC Arched Feathered-Frond Tropical Palm Trees + Ringed Bark Trunks + Coconuts!
    const palmBarkTex = createBarkTexture(true);
    const palmFrondTex = createPalmFrondTexture();
    const segGeo = new THREE.CylinderGeometry(0.42, 0.56, 2.95, 10);
    const trunkMat = new THREE.MeshLambertMaterial({ map: palmBarkTex });
    const frondGeo = buildCurvedPalmFrondGeo();
    const frondMat = new THREE.MeshLambertMaterial({
      map: palmFrondTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
    });
    const cocoGeo = new THREE.SphereGeometry(0.44, 8, 8);
    const cocoMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.65 });
    const umbGeo = new THREE.ConeGeometry(3.9, 1.7, 12);
    const umbPoleGeo = new THREE.CylinderGeometry(0.14, 0.14, 3.6, 8);
    const umbColors = [0xef4444, 0x3b82f6, 0xfacc15, 0xec4899];
    disposables.push(palmBarkTex, palmFrondTex, segGeo, trunkMat, frondGeo, frondMat, cocoGeo, cocoMat, umbGeo, umbPoleGeo);

    for (let i = 8; i < frames.length; i += 13) {
      const f = frames[i];
      for (const side of [-1, 1]) {
        const dist = f.halfWidth + 14 + ((i * 5) % 14);
        const pos = f.position.clone().addScaledVector(f.right, side * dist);
        const proj = spline.project(pos);
        if (Math.abs(proj.lateral) < proj.frame.halfWidth + 8) continue;

        if (i % 2 === 0) {
          const palm = new THREE.Group();
          palm.position.set(pos.x, pos.y - 0.3, pos.z);
          for (let seg = 0; seg < 5; seg++) {
            const tMesh = new THREE.Mesh(segGeo, trunkMat);
            tMesh.position.set(-side * seg * 0.34, 1.35 + seg * 2.35, 0);
            tMesh.rotation.z = side * (0.06 + seg * 0.045);
            tMesh.scale.setScalar(1 - seg * 0.075);
            palm.add(tMesh);
          }
          const crown = new THREE.Group();
          crown.position.set(-side * 1.55, 12.2, 0);
          for (let c = 0; c < 3; c++) {
            const co = new THREE.Mesh(cocoGeo, cocoMat);
            const ang = (c / 3) * Math.PI * 2;
            co.position.set(Math.cos(ang) * 0.58, -0.45, Math.sin(ang) * 0.58);
            crown.add(co);
          }
          // 9 lush gracefully arching feathered palm fronds in two natural layers!
          for (let fr = 0; fr < 9; fr++) {
            const frond = new THREE.Mesh(frondGeo, frondMat);
            frond.rotation.y = (fr / 9) * Math.PI * 2 + (i % 3) * 0.4;
            frond.rotation.x = fr % 2 === 0 ? 0.14 : -0.18;
            frond.scale.setScalar(fr % 2 === 0 ? 1.24 : 1.05);
            crown.add(frond);
          }
          palm.add(crown);
          swayingPalms.push(crown);
          group.add(palm);
        } else {
          const uMat = new THREE.MeshStandardMaterial({ color: umbColors[i % umbColors.length], roughness: 0.45 });
          disposables.push(uMat);
          const umbGroup = new THREE.Group();
          umbGroup.position.set(pos.x, pos.y, pos.z);
          const pole = new THREE.Mesh(umbPoleGeo, trunkMat);
          pole.position.y = 1.8;
          const umb = new THREE.Mesh(umbGeo, uMat);
          umb.position.y = 3.7;
          umbGroup.add(pole, umb);
          group.add(umbGroup);
        }
      }
    }
  } else if (theme === 'bowsers_castle') {
    // Craggy Volcanic Peaks with glowing caldera rims + Masonry Fortress + Fire Braziers with Additive Glow Halos!
    const peakMat = new THREE.MeshLambertMaterial({ color: 0x261518 });
    const calderaMat = new THREE.MeshBasicMaterial({ color: 0xff5500 });
    const peakGeo = new THREE.ConeGeometry(88, 136, 9, 4);
    const pPos = peakGeo.attributes.position;
    for (let pi = 0; pi < pPos.count; pi++) {
      const py = pPos.getY(pi);
      if (py > -60) {
        const j = 1 + Math.sin(pi * 3.7) * 0.14 + Math.cos(pi * 2.1) * 0.1;
        pPos.setX(pi, pPos.getX(pi) * j);
        pPos.setZ(pi, pPos.getZ(pi) * j);
      }
    }
    peakGeo.computeVertexNormals();
    const calderaGeo = new THREE.TorusGeometry(10, 2.2, 6, 12);
    calderaGeo.rotateX(Math.PI / 2);
    disposables.push(peakMat, calderaMat, peakGeo, calderaGeo);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const pk = new THREE.Mesh(peakGeo, peakMat);
      pk.position.set(110 + Math.cos(a) * 430, 48, Math.sin(a) * 430);
      pk.scale.set(1 + (i % 3) * 0.35, 0.8 + (i % 2) * 0.45, 1);
      if (i % 2 === 0) {
        const glow = makeGlowSprite(0xff5500, 65, 0.45);
        glow.position.y = 66;
        pk.add(glow);
      }
      group.add(pk);
    }

    const stoneTex = createStoneMasonryTexture();
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.72, metalness: 0.22 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.35 });
    const fireMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const fireCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const pillarGeo = new THREE.BoxGeometry(4.6, 22, 4.6);
    const capGeo = new THREE.BoxGeometry(5.6, 1.6, 5.6);
    const bowlGeo = new THREE.CylinderGeometry(2.8, 1.5, 1.8, 10);
    const flameGeo = new THREE.ConeGeometry(2.2, 5.8, 8);
    const coreGeo = new THREE.ConeGeometry(1.15, 3.6, 8);
    disposables.push(stoneTex, stoneMat, darkStoneMat, fireMat, fireCoreMat, pillarGeo, capGeo, bowlGeo, flameGeo, coreGeo);

    const fortress = new THREE.Group();
    fortress.position.set(110, -2, 10);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(26, 36, 50, 10), stoneMat);
    base.position.y = 25;
    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(26, 3.2, 10, 16), darkStoneMat);
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.y = 50;
    const megaFlame = new THREE.Mesh(new THREE.ConeGeometry(15, 32, 10), fireMat);
    megaFlame.position.y = 61;
    const megaCore = new THREE.Mesh(new THREE.ConeGeometry(8, 22, 8), fireCoreMat);
    megaCore.position.y = 57;
    const megaGlow = makeGlowSprite(0xff6b00, 68, 0.72);
    megaGlow.position.y = 62;
    fortress.add(base, crownRing, megaFlame, megaCore, megaGlow);
    fireProps.push(megaFlame, megaCore);
    group.add(fortress);

    // Towering Spiked Gothic Stone Fortress Archways spanning OVER the bridge!
    const archPillarGeo = new THREE.BoxGeometry(5.2, 26, 5.2);
    const archBeamGeo = new THREE.BoxGeometry(36, 4.6, 5.6);
    const archSpikeGeo = new THREE.ConeGeometry(1.5, 4.2, 6);
    const crestEyeMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
    const crestEyeGeo = new THREE.SphereGeometry(1.3, 10, 10);
    disposables.push(archPillarGeo, archBeamGeo, archSpikeGeo, crestEyeMat, crestEyeGeo);

    for (let i = 20; i < frames.length; i += 40) {
      const f = frames[i];
      const arch = new THREE.Group();
      arch.position.copy(f.position);
      arch.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
      const hw = f.halfWidth + 5.6;

      for (const s of [-1, 1]) {
        const col = new THREE.Mesh(archPillarGeo, stoneMat);
        col.position.set(s * hw, 10, 0);
        const capSpk = new THREE.Mesh(archSpikeGeo, darkStoneMat);
        capSpk.position.set(s * hw, 25, 0);
        arch.add(col, capSpk);
      }
      const beam = new THREE.Mesh(archBeamGeo, stoneMat);
      beam.position.set(0, 21.5, 0);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 6, 1.2, 6.2), darkStoneMat);
      trim.position.set(0, 24.1, 0);
      arch.add(beam, trim);
      for (let sp = -3; sp <= 3; sp++) {
        const spk = new THREE.Mesh(archSpikeGeo, darkStoneMat);
        spk.position.set(sp * 4.6, 26.2, 0);
        arch.add(spk);
      }
      // Glowing horned fortress crest eyes + fiery additive bloom halos facing oncoming racers!
      for (const es of [-1, 1]) {
        const eye = new THREE.Mesh(crestEyeGeo, crestEyeMat);
        eye.position.set(es * 3.4, 21.6, 2.9);
        const eyeGlowF = makeGlowSprite(0xff9500, 7.5, 0.78);
        eyeGlowF.position.set(es * 3.4, 21.6, 3.4);
        const eyeBack = eye.clone();
        eyeBack.position.z = -2.9;
        const eyeGlowB = makeGlowSprite(0xff9500, 7.5, 0.78);
        eyeGlowB.position.set(es * 3.4, 21.6, -3.4);
        arch.add(eye, eyeGlowF, eyeBack, eyeGlowB);
      }
      group.add(arch);
    }

    for (let i = 10; i < frames.length; i += 18) {
      const f = frames[i];
      for (const side of [-1, 1]) {
        const dist = f.halfWidth + 10.5;
        const pos = f.position.clone().addScaledVector(f.right, side * dist);
        const proj = spline.project(pos);
        if (Math.abs(proj.lateral) < proj.frame.halfWidth + 5) continue;

        const brazier = new THREE.Group();
        brazier.position.set(pos.x, pos.y - 4, pos.z);
        const pil = new THREE.Mesh(pillarGeo, stoneMat);
        pil.position.y = 11;
        const cap = new THREE.Mesh(capGeo, darkStoneMat);
        cap.position.y = 21.6;
        const bowl = new THREE.Mesh(bowlGeo, darkStoneMat);
        bowl.position.y = 23.2;
        const flame = new THREE.Mesh(flameGeo, fireMat);
        flame.position.y = 26.4;
        const core = new THREE.Mesh(coreGeo, fireCoreMat);
        core.position.y = 25.6;
        const fireHalo = makeGlowSprite(0xff6b00, 14.5, 0.68);
        fireHalo.position.y = 26.2;
        brazier.add(pil, cap, bowl, flame, core, fireHalo);
        fireProps.push(flame, core);
        group.add(brazier);
      }
    }
  } else if (theme === 'rainbow_road') {
    const ringColors = [0xff3b5c, 0xfacc15, 0x22e56b, 0x38bdf8, 0xa855f7, 0xf472b6];
    const ringGeo = new THREE.TorusGeometry(19.5, 0.78, 12, 42);
    const innerRingGeo = new THREE.TorusGeometry(18.1, 0.28, 8, 36);
    const starGeo = new THREE.OctahedronGeometry(3.8, 0);
    const planetGeo = new THREE.SphereGeometry(20, 24, 18);
    const planetRingGeo = new THREE.TorusGeometry(31, 2.5, 10, 36);
    disposables.push(ringGeo, innerRingGeo, starGeo, planetGeo, planetRingGeo);

    const planetTex = createGasGiantTexture();
    const planetMat = new THREE.MeshStandardMaterial({
      map: planetTex,
      emissive: 0x3b1768,
      emissiveMap: planetTex,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const pRingMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const pRingOuterMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const pRingOuterGeo = new THREE.RingGeometry(36, 44, 40);
    disposables.push(planetTex, planetMat, pRingMat, pRingOuterMat, pRingOuterGeo);
    const planet = new THREE.Group();
    planet.position.set(125, 48, -16);
    const pSphere = new THREE.Mesh(planetGeo, planetMat);
    pSphere.scale.setScalar(1.35);
    planet.add(pSphere);
    const pRing = new THREE.Mesh(planetRingGeo, pRingMat);
    pRing.rotation.x = 1.25;
    pRing.rotation.y = 0.4;
    pRing.scale.setScalar(1.25);
    const pRingOuter = new THREE.Mesh(pRingOuterGeo, pRingOuterMat);
    pRingOuter.rotation.x = 1.25;
    pRingOuter.rotation.y = 0.4;
    planet.add(pRing, pRingOuter);
    group.add(planet);

    // 2 Orbiting Cosmic Moons + 2 Radiant Streaking Comets!
    const moonGeo = new THREE.SphereGeometry(5.5, 16, 12);
    const moonMat1 = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.3 });
    const moonMat2 = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xbe185d, emissiveIntensity: 0.55, roughness: 0.3 });
    const cometHeadGeo = new THREE.SphereGeometry(1.8, 10, 10);
    const cometTailGeo = new THREE.ConeGeometry(1.6, 18, 8);
    cometTailGeo.rotateX(-Math.PI / 2);
    const cometHeadMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const cometTailMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });
    disposables.push(moonGeo, moonMat1, moonMat2, cometHeadGeo, cometTailGeo, cometHeadMat, cometTailMat);

    const moon1 = new THREE.Mesh(moonGeo, moonMat1);
    const moon2 = new THREE.Mesh(moonGeo, moonMat2);
    moon2.scale.setScalar(0.7);
    group.add(moon1, moon2);
    orbiters.push(
      { obj: moon1, cx: 125, cz: -16, rx: 64, rz: 52, baseY: 56, speed: 0.22, phase: 0.5, bobAmp: 6, faceTangent: false },
      { obj: moon2, cx: 125, cz: -16, rx: 82, rz: 68, baseY: 42, speed: -0.16, phase: 2.8, bobAmp: 8, faceTangent: false },
    );
    for (let cm = 0; cm < 2; cm++) {
      const comet = new THREE.Group();
      const head = new THREE.Mesh(cometHeadGeo, cometHeadMat);
      const tail = new THREE.Mesh(cometTailGeo, cometTailMat);
      tail.position.z = -9;
      const cHalo = makeGlowSprite(0x7dd3fc, 16, 0.85);
      comet.add(head, tail, cHalo);
      group.add(comet);
      orbiters.push({
        obj: comet,
        cx: 110,
        cz: -10,
        rx: 260 + cm * 55,
        rz: 240 + cm * 45,
        baseY: 74 + cm * 26,
        speed: 0.36 + cm * 0.14,
        phase: cm * 3.1,
        bobAmp: 12,
        faceTangent: true,
      });
    }

    // Translucent Iridescent Star-Studded Prism Gate Arches with Additive Starlight Flares!
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    disposables.push(whiteMat);
    for (let i = 18; i < frames.length; i += 38) {
      const f = frames[i];
      const col = ringColors[(i / 4) % ringColors.length | 0];
      const rMat = new THREE.MeshPhongMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.65,
        specular: 0xffffff,
        shininess: 140,
        transparent: true,
        opacity: 0.82,
      });
      disposables.push(rMat);
      const gate = new THREE.Group();
      gate.position.copy(f.position).add(new THREE.Vector3(0, 6.8, 0));
      gate.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
      const outer = new THREE.Mesh(ringGeo, rMat);
      const inner = new THREE.Mesh(innerRingGeo, whiteMat);
      gate.add(outer, inner);
      // 4 glowing starlight flares crowning the holographic gate!
      for (const ang of [Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75]) {
        const flare = makeGlowSprite(col, 9.5, 0.82);
        flare.position.set(Math.cos(ang) * 19.5, Math.sin(ang) * 19.5, 0);
        gate.add(flare);
      }
      group.add(gate);
      animatedProps.push(outer);
    }

    for (let i = 0; i < 60; i++) {
      const f = frames[(i * 8) % frames.length];
      const col = ringColors[i % ringColors.length];
      const sMat = new THREE.MeshBasicMaterial({ color: col });
      disposables.push(sMat);
      const star = new THREE.Mesh(starGeo, sMat);
      const side = i % 2 === 0 ? 1 : -1;
      const dist = f.halfWidth + 28 + (i % 5) * 14;
      const pos = f.position.clone().addScaledVector(f.right, side * dist);
      star.position.set(pos.x, pos.y + ((i % 7) - 3) * 8, pos.z);
      if (i % 2 === 0) {
        star.add(makeGlowSprite(col, 13, 0.62));
      }
      group.add(star);
      animatedProps.push(star);
    }
  } else if (theme === 'hoa_cul_de_sac') {
    // 1. Iconic Cul-de-Sac Landscaped Monument Island ("SHADY PINES HOA • EST. 1984")!
    const brickMat = new THREE.MeshStandardMaterial({ color: 0xa64432, roughness: 0.82 });
    const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
    const hedgeMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
    const flowerMatA = new THREE.MeshLambertMaterial({ color: 0xf43f5e });
    const flowerMatB = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
    const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 });
    const lampGlobeMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.35 });
    const flamingoLegMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.6 });
    disposables.push(
      brickMat, stoneTrimMat, hedgeMat, flowerMatA, flowerMatB,
      lampPostMat, lampGlobeMat, pinkMat, flamingoLegMat,
    );

    const makeHoaSignTex = (topLine: string, mainLine: string, accent: string) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 18;
      ctx.strokeRect(12, 12, 488, 232);
      ctx.fillStyle = accent;
      ctx.fillRect(22, 22, 468, 66);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(topLine, 256, 56, 440);
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 50px system-ui, sans-serif';
      ctx.fillText(mainLine, 256, 162, 446);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const makeFlamingo = () => {
      const fg = new THREE.Group();
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 6), flamingoLegMat);
      leg.position.y = 0.52;
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), pinkMat);
      body.scale.set(0.85, 0.72, 1.35);
      body.position.set(0, 1.05, 0);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.72, 8), pinkMat);
      neck.position.set(0, 1.45, 0.34);
      neck.rotation.x = 0.25;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), pinkMat);
      head.position.set(0, 1.8, 0.44);
      fg.add(leg, body, neck, head);
      return fg;
    };

    // Cul-de-Sac Center Monument Island inside the north turnaround loop
    const island = new THREE.Group();
    island.position.set(44, 2.2, -226);
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(20, 21.5, 1.8, 24), brickMat);
    planter.position.y = 0.9;
    const planterCap = new THREE.Mesh(new THREE.TorusGeometry(20.4, 0.55, 8, 28), stoneTrimMat);
    planterCap.rotation.x = Math.PI / 2;
    planterCap.position.y = 1.85;
    const islandTurf = new THREE.Mesh(new THREE.CylinderGeometry(19.5, 19.5, 0.4, 24), hedgeMat);
    islandTurf.position.y = 1.75;
    island.add(planter, planterCap, islandTurf);

    // Brick Monument Wall + "SHADY PINES HOA" plaque facing oncoming racers
    const monWall = new THREE.Mesh(new THREE.BoxGeometry(15.5, 5.4, 2.2), brickMat);
    monWall.position.set(0, 4.4, 0);
    const monCap = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.65, 2.8), stoneTrimMat);
    monCap.position.set(0, 7.3, 0);
    const monTex = makeHoaSignTex('SHADY PINES HOA • EST. 1984', 'WELCOME NEIGHBORS!', '#15803d');
    const monMat = new THREE.MeshStandardMaterial({ map: monTex, roughness: 0.35 });
    const monPlaqueGeo = new THREE.PlaneGeometry(13.6, 4.1);
    disposables.push(monTex, monMat, monPlaqueGeo);
    const monFront = new THREE.Mesh(monPlaqueGeo, monMat);
    monFront.position.set(0, 4.6, 1.15);
    const monBack = new THREE.Mesh(monPlaqueGeo, monMat);
    monBack.position.set(0, 4.6, -1.15);
    monBack.rotation.y = Math.PI;
    island.add(monWall, monCap, monFront, monBack);

    // Ornamental bushes, flowerbeds, colonial lamp & lawn flamingos on the island
    const bushGeo = new THREE.SphereGeometry(2.1, 10, 8);
    const flowerGeo = new THREE.SphereGeometry(0.75, 8, 6);
    disposables.push(bushGeo, flowerGeo);
    for (let b = 0; b < 8; b++) {
      const a = (b / 8) * Math.PI * 2;
      const bush = new THREE.Mesh(bushGeo, hedgeMat);
      bush.position.set(Math.cos(a) * 14.2, 2.7, Math.sin(a) * 14.2);
      bush.scale.set(1.1, 0.85, 1.1);
      island.add(bush);
      const fl = new THREE.Mesh(flowerGeo, b % 2 === 0 ? flowerMatA : flowerMatB);
      fl.position.set(Math.cos(a + 0.3) * 16.4, 2.3, Math.sin(a + 0.3) * 16.4);
      island.add(fl);
    }
    for (const [fx, fz, rot] of [[-7.2, 8.5, 0.4], [6.8, 7.2, -0.6], [0.5, -10.5, 2.4]]) {
      const flm = makeFlamingo();
      flm.position.set(fx, 1.9, fz);
      flm.rotation.y = rot;
      flm.scale.setScalar(1.45);
      island.add(flm);
    }
    group.add(island);

    // 2. Comedic HOA Bylaw Signs right along visible corners & straightaways!
    const bylawDefs: { t: number; side: -1 | 1; top: string; msg: string; accent: string }[] = [
      { t: 0.065, side: -1, top: '⚠ HOA BYLAW #42', msg: 'GRASS MAX 3 INCHES!', accent: '#dc2626' },
      { t: 0.22, side: 1, top: '🏡 SHADY PINES HOA', msg: 'HOA SPEED LIMIT 15', accent: '#1d4ed8' },
      { t: 0.48, side: -1, top: '⚠ NOISE ORDINANCE', msg: 'NO SHELLS AFTER 9 PM', accent: '#b45309' },
      { t: 0.80, side: 1, top: '🗑 REMINDER', msg: 'BINS IN BY 6:00 PM!', accent: '#15803d' },
    ];
    const bylawBoardGeo = new THREE.BoxGeometry(8.8, 4.4, 0.45);
    const bylawPostGeo = new THREE.BoxGeometry(0.42, 6.2, 0.42);
    const whiteWoodMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    disposables.push(bylawBoardGeo, bylawPostGeo, whiteWoodMat);

    const bylawPositions: THREE.Vector3[] = [];
    for (const bd of bylawDefs) {
      const f = spline.getFrameAtT(bd.t);
      const pos = f.position.clone().addScaledVector(f.right, bd.side * (f.halfWidth + 7.2));
      bylawPositions.push(pos);
      const tex = makeHoaSignTex(bd.top, bd.msg, bd.accent);
      const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 });
      disposables.push(tex, faceMat);
      const signMats = [whiteWoodMat, whiteWoodMat, whiteWoodMat, whiteWoodMat, faceMat, faceMat];
      const sg = new THREE.Group();
      sg.position.set(pos.x, pos.y, pos.z);
      sg.rotation.y = Math.atan2(f.tangent.x, f.tangent.z) + (bd.side > 0 ? -0.35 : 0.35);
      const board = new THREE.Mesh(bylawBoardGeo, signMats);
      board.position.y = 5.0;
      const pL = new THREE.Mesh(bylawPostGeo, whiteWoodMat);
      pL.position.set(-3.2, 3.0, 0);
      const pR = new THREE.Mesh(bylawPostGeo, whiteWoodMat);
      pR.position.set(3.2, 3.0, 0);
      sg.add(board, pL, pR);
      group.add(sg);
    }

    // 3. Charming 2-Story Suburban Houses, Mailboxes, Streetlamps, Flamingos & Maple Yard Trees!
    // Crisp 4-pane colonial window texture with navy shutters & white cross mullions
    const winCanvas = document.createElement('canvas');
    winCanvas.width = 128;
    winCanvas.height = 128;
    const wctx = winCanvas.getContext('2d')!;
    wctx.fillStyle = '#1e3a5f'; // colonial dark shutters on sides
    wctx.fillRect(0, 0, 128, 128);
    wctx.fillStyle = '#f8fafc'; // white window frame
    wctx.fillRect(20, 8, 88, 112);
    const glassGrad = wctx.createLinearGradient(26, 14, 102, 114);
    glassGrad.addColorStop(0, '#1e40af');
    glassGrad.addColorStop(0.55, '#38bdf8');
    glassGrad.addColorStop(1, '#bae6fd');
    wctx.fillStyle = glassGrad;
    wctx.fillRect(26, 14, 76, 100);
    // White cross-mullions + sill
    wctx.fillStyle = '#ffffff';
    wctx.fillRect(61, 14, 6, 100);
    wctx.fillRect(26, 61, 76, 6);
    wctx.fillRect(16, 114, 96, 10);
    const winTex = new THREE.CanvasTexture(winCanvas);
    winTex.colorSpace = THREE.SRGBColorSpace;

    // Paneled suburban garage door texture with top transom windows!
    const garCanvas = document.createElement('canvas');
    garCanvas.width = 256;
    garCanvas.height = 192;
    const gctx = garCanvas.getContext('2d')!;
    gctx.fillStyle = '#f1f5f9';
    gctx.fillRect(0, 0, 256, 192);
    gctx.strokeStyle = '#94a3b8';
    gctx.lineWidth = 4;
    for (let row = 0; row < 4; row++) {
      const y = row * 48;
      gctx.strokeRect(4, y + 4, 248, 40);
      for (let col = 0; col < 4; col++) {
        if (row === 0) {
          gctx.fillStyle = '#334155';
          gctx.fillRect(16 + col * 58, 12, 46, 22);
        } else {
          gctx.strokeStyle = '#cbd5e1';
          gctx.strokeRect(16 + col * 58, y + 10, 46, 26);
        }
      }
      gctx.strokeStyle = '#94a3b8';
    }
    const garTex = new THREE.CanvasTexture(garCanvas);
    garTex.colorSpace = THREE.SRGBColorSpace;

    const houseColors = [0xfef08a, 0xbfdbfe, 0xbbf7d0, 0xfde68a, 0xfecaca, 0xf1f5f9, 0xe9d5ff];
    const roofColors = [0x334155, 0x7c2d12, 0x475569, 0x57534e];
    const doorColors = [0xdc2626, 0x1d4ed8, 0x15803d, 0x92400e, 0x7c3aed];
    const houseMats = houseColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }));
    const roofMats = roofColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 }));
    const doorMats = doorColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.48 }));
    const winMat = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.28, metalness: 0.1 });
    const garageMat = new THREE.MeshStandardMaterial({ map: garTex, roughness: 0.55 });
    const drivewayMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });

    const houseBaseGeo = new THREE.BoxGeometry(16, 9.6, 12.5);
    const roofGeo = new THREE.ConeGeometry(12.2, 5.4, 4);
    roofGeo.rotateY(Math.PI / 4);
    const chimneyGeo = new THREE.BoxGeometry(1.7, 4.2, 1.7);
    const doorGeo = new THREE.BoxGeometry(2.1, 3.8, 0.25);
    const winGeo = new THREE.BoxGeometry(3.1, 2.35, 0.24);
    const garageGeo = new THREE.BoxGeometry(5.2, 3.8, 0.25);
    const porchRoofGeo = new THREE.BoxGeometry(6.2, 0.42, 2.8);
    const porchColGeo = new THREE.CylinderGeometry(0.18, 0.18, 3.8, 8);
    const driveGeo = new THREE.BoxGeometry(5.8, 0.12, 11.5);

    const mbPostGeo = new THREE.BoxGeometry(0.24, 2.1, 0.24);
    const mbBoxGeo = new THREE.BoxGeometry(0.55, 0.52, 1.05);
    const mbFlagGeo = new THREE.BoxGeometry(0.08, 0.42, 0.24);
    const mbBoxMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.55 });
    const mbRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const woodPostMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });

    const barkTex = createBarkTexture(false);
    const foliageTex = createFoliageTexture();
    const treeTrunkGeo = new THREE.CylinderGeometry(0.52, 0.88, 5.2, 8);
    const treeTrunkMat = new THREE.MeshLambertMaterial({ map: barkTex });
    const canopyGeo = new THREE.SphereGeometry(3.8, 12, 10);
    const treeMats = [
      new THREE.MeshLambertMaterial({ map: foliageTex, color: 0x4ade80 }),
      new THREE.MeshLambertMaterial({ map: foliageTex, color: 0x86efac }),
      new THREE.MeshLambertMaterial({ map: foliageTex, color: 0xfbbf24 }), // golden autumn maple!
    ];

    const lampPoleGeo = new THREE.CylinderGeometry(0.14, 0.22, 6.4, 8);
    const lampGlobeGeo = new THREE.SphereGeometry(0.62, 10, 8);

    disposables.push(
      winTex, garTex,
      ...houseMats, ...roofMats, ...doorMats, winMat, garageMat, drivewayMat,
      houseBaseGeo, roofGeo, chimneyGeo, doorGeo, winGeo, garageGeo, porchRoofGeo, porchColGeo, driveGeo,
      mbPostGeo, mbBoxGeo, mbFlagGeo, mbBoxMat, mbRedMat, woodPostMat,
      barkTex, foliageTex, treeTrunkGeo, treeTrunkMat, canopyGeo, ...treeMats,
      lampPoleGeo, lampGlobeGeo,
    );

    let houseCount = 0;
    for (let i = 6; i < frames.length; i += 14) {
      const f = frames[i];
      for (const side of [-1, 1]) {
        const houseDist = f.halfWidth + 27.5;
        const hPos = f.position.clone().addScaledVector(f.right, side * houseDist);
        const proj = spline.project(hPos);
        // Never overlap any road segment or the cul-de-sac island!
        if (Math.abs(proj.lateral) < proj.frame.halfWidth + 16) continue;
        if (Math.hypot(hPos.x - 44, hPos.z + 226) < 34) continue;

        const hGroup = new THREE.Group();
        hGroup.position.set(hPos.x, hPos.y - 0.35, hPos.z);
        // Face the front of the house cleanly toward the street!
        const faceDir = f.right.clone().multiplyScalar(-side);
        hGroup.rotation.y = Math.atan2(faceDir.x, faceDir.z);

        const body = new THREE.Mesh(houseBaseGeo, houseMats[houseCount % houseMats.length]);
        body.position.y = 4.8;
        const roof = new THREE.Mesh(roofGeo, roofMats[houseCount % roofMats.length]);
        roof.position.y = 12.2;
        roof.scale.set(1.06, 1.0, 0.88);
        const chimney = new THREE.Mesh(chimneyGeo, brickMat);
        chimney.position.set(4.5, 13.0, -2.0);

        const door = new THREE.Mesh(doorGeo, doorMats[houseCount % doorMats.length]);
        door.position.set(-2.4, 2.0, 6.32);
        const porchRoof = new THREE.Mesh(porchRoofGeo, whiteWoodMat);
        porchRoof.position.set(-2.4, 4.3, 7.5);
        const pc1 = new THREE.Mesh(porchColGeo, whiteWoodMat);
        pc1.position.set(-5.0, 2.2, 8.6);
        const pc2 = new THREE.Mesh(porchColGeo, whiteWoodMat);
        pc2.position.set(0.2, 2.2, 8.6);
        const porchGlow = makeGlowSprite(0xfef08a, 3.2, 0.65);
        porchGlow.position.set(-2.4, 3.7, 7.1);

        const garage = new THREE.Mesh(garageGeo, garageMat);
        garage.position.set(4.1, 2.0, 6.32);
        const driveway = new THREE.Mesh(driveGeo, drivewayMat);
        driveway.position.set(4.1, 0.08, 12.0);

        hGroup.add(body, roof, chimney, door, porchRoof, pc1, pc2, porchGlow, garage, driveway);

        // Upstairs & downstairs shuttered 4-pane windows
        for (const [wx, wy] of [[-4.8, 7.2], [0, 7.2], [4.8, 7.2], [-5.2, 2.8]]) {
          const w = new THREE.Mesh(winGeo, winMat);
          w.position.set(wx, wy, 6.32);
          hGroup.add(w);
        }

        // Mailbox at curb edge of driveway
        const mb = new THREE.Group();
        mb.position.set(1.0, 0, 14.5);
        const mp = new THREE.Mesh(mbPostGeo, woodPostMat);
        mp.position.y = 1.05;
        const mbox = new THREE.Mesh(mbBoxGeo, mbBoxMat);
        mbox.position.y = 2.15;
        const mflag = new THREE.Mesh(mbFlagGeo, mbRedMat);
        mflag.position.set(0.32, 2.38, 0.1);
        mb.add(mp, mbox, mflag);
        hGroup.add(mb);

        // Occasional front-yard pink flamingo!
        if (houseCount % 2 === 0) {
          const flm = makeFlamingo();
          flm.position.set(-5.2, 0.1, 11.2);
          flm.rotation.y = (houseCount % 5) * 0.7;
          hGroup.add(flm);
        }

        group.add(hGroup);
        houseCount++;
      }
    }

    // Suburban Streetlamps (keeping clear of HOA bylaw signs!) + Leafy Maple/Oak Shade Trees between houses
    for (let i = 10; i < frames.length; i += 16) {
      const f = frames[i];
      const side = (i / 16) % 2 === 0 ? 1 : -1;
      const lpPos = f.position.clone().addScaledVector(f.right, side * (f.halfWidth + 4.4));
      const nearBylaw = bylawPositions.some((bp) => bp.distanceTo(lpPos) < 18);
      if (!nearBylaw) {
        const lp = new THREE.Group();
        lp.position.set(lpPos.x, lpPos.y, lpPos.z);
        const pole = new THREE.Mesh(lampPoleGeo, lampPostMat);
        pole.position.y = 3.2;
        const globe = new THREE.Mesh(lampGlobeGeo, lampGlobeMat);
        globe.position.y = 6.7;
        const halo = makeGlowSprite(0xfef3c7, 5.2, 0.45);
        halo.position.y = 6.7;
        lp.add(pole, globe, halo);
        group.add(lp);
      }

      // Shade tree on the opposite yard
      const trPos = f.position.clone().addScaledVector(f.right, -side * (f.halfWidth + 16.5));
      const proj = spline.project(trPos);
      if (Math.abs(proj.lateral) >= proj.frame.halfWidth + 10) {
        const tree = new THREE.Group();
        tree.position.set(trPos.x, trPos.y - 0.3, trPos.z);
        const trunk = new THREE.Mesh(treeTrunkGeo, treeTrunkMat);
        trunk.position.y = 2.6;
        const tMat = treeMats[(i / 16) % treeMats.length | 0];
        const c1 = new THREE.Mesh(canopyGeo, tMat);
        c1.position.set(0, 7.2, 0);
        const c2 = new THREE.Mesh(canopyGeo, tMat);
        c2.position.set(2.0, 5.8, 1.2);
        c2.scale.setScalar(0.72);
        const c3 = new THREE.Mesh(canopyGeo, tMat);
        c3.position.set(-1.9, 6.0, -1.1);
        c3.scale.setScalar(0.75);
        tree.add(trunk, c1, c2, c3);
        group.add(tree);
      }
    }

    // Floating Neighborhood Party Balloons drifting over the cul-de-sac sky!
    const balGeo = new THREE.SphereGeometry(2.8, 12, 10);
    const balColors = [0xef4444, 0x3b82f6, 0xfacc15, 0xec4899, 0x22c55e];
    disposables.push(balGeo);
    for (let b = 0; b < 4; b++) {
      const bGroup = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        const bm = new THREE.MeshStandardMaterial({ color: balColors[(b + k) % balColors.length], roughness: 0.22 });
        disposables.push(bm);
        const sp = new THREE.Mesh(balGeo, bm);
        sp.scale.set(0.88, 1.15, 0.88);
        sp.position.set((k - 1) * 2.4, (k % 2) * 1.4, (k - 1) * 1.1);
        bGroup.add(sp);
      }
      group.add(bGroup);
      orbiters.push({
        obj: bGroup,
        cx: 65,
        cz: -120,
        rx: 120 + b * 24,
        rz: 110 + b * 20,
        baseY: 46 + b * 8,
        speed: 0.14 + b * 0.03,
        phase: b * 1.6,
        bobAmp: 4.5,
        faceTangent: false,
      });
    }
  }
}
