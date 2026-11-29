import * as THREE from 'three';
import { RacerConfig } from '../data/racers';
import { buildDriver } from './DriverMesh';
import {
  MAIN_BODY,
  SIDE_POD,
  FRONT_WING,
  loftBody,
  createLiveryTexture,
  plateText,
  makeGlowSprite,
  buildAirfoilGeo,
  buildSweptEndplateGeo,
  getTyreGeometry,
  getTreadTexture,
  getRimTexture,
  getDashTexture,
} from './KartBody';

export interface KartVisualRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bulletBillGroup: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheels: THREE.Mesh[];
  driverGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  combOver?: THREE.Mesh;
  ponytail?: THREE.Mesh;
  sparkLeft: THREE.Mesh;
  sparkRight: THREE.Mesh;
  flameLeft: THREE.Group;
  flameRight: THREE.Group;
  starMaterials: (THREE.MeshStandardMaterial | THREE.MeshPhongMaterial)[];
  baseColors: Map<THREE.MeshStandardMaterial | THREE.MeshPhongMaterial, THREE.Color>;
  updateAnimation: (params: {
    dt: number;
    time: number;
    speed: number;
    steer: number;
    driftDir: number;
    driftTier: number;
    isBoosting: boolean;
    isGrounded: boolean;
    starTimer: number;
    shrinkTimer: number;
    spinoutTimer: number;
    squishTimer: number;
    bulletTimer: number;
    trickTimer: number;
    slopePitch: number;
    hitFlash: number;
    isBraking?: boolean;
    landingSquash?: number;
  }) => void;
}

// ==================== SHARED REALISTIC PROCEDURAL TEXTURES ====================

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTex) return sharedShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 16, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  sharedShadowTex = new THREE.CanvasTexture(c);
  return sharedShadowTex;
}

let sharedTireTex: THREE.CanvasTexture | null = null;
function getTireTreadTexture(): THREE.CanvasTexture {
  if (sharedTireTex) return sharedTireTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(0, 0, 256, 128);
  // Realistic chevron rubber tread blocks & center rain channels
  ctx.fillStyle = '#101216';
  ctx.fillRect(0, 44, 256, 8);
  ctx.fillRect(0, 76, 256, 8);
  ctx.strokeStyle = '#0d0f13';
  ctx.lineWidth = 6;
  for (let x = 0; x < 256; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, 6);
    ctx.lineTo(x + 12, 44);
    ctx.moveTo(x + 12, 84);
    ctx.lineTo(x, 122);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 400; i++) {
    ctx.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
  }
  sharedTireTex = new THREE.CanvasTexture(c);
  sharedTireTex.wrapS = THREE.RepeatWrapping;
  sharedTireTex.wrapT = THREE.RepeatWrapping;
  sharedTireTex.repeat.set(3, 1);
  sharedTireTex.colorSpace = THREE.SRGBColorSpace;
  return sharedTireTex;
}

let sharedWheelSideTex: THREE.CanvasTexture | null = null;
function getAlloyWheelSideTexture(): THREE.CanvasTexture {
  if (sharedWheelSideTex) return sharedWheelSideTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  // Rubber tire sidewall with subtle tread shoulder
  ctx.fillStyle = '#181b20';
  ctx.fillRect(0, 0, 256, 256);
  const swGrad = ctx.createRadialGradient(cx, cy, 78, cx, cy, 128);
  swGrad.addColorStop(0, '#111318');
  swGrad.addColorStop(0.35, '#262b33');
  swGrad.addColorStop(0.85, '#191c22');
  swGrad.addColorStop(1, '#0e1014');
  ctx.fillStyle = swGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 128, 0, Math.PI * 2);
  ctx.fill();

  // Outer machined alloy rim lip
  const rimGrad = ctx.createRadialGradient(cx, cy, 56, cx, cy, 84);
  rimGrad.addColorStop(0, '#334155');
  rimGrad.addColorStop(0.7, '#cbd5e1');
  rimGrad.addColorStop(0.88, '#f8fafc');
  rimGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 82, 0, Math.PI * 2);
  ctx.fill();

  // Dark inner barrel + drilled metallic brake rotor
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(cx, cy, 69, 0, Math.PI * 2);
  ctx.fill();

  const rotorGrad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 58);
  rotorGrad.addColorStop(0, '#475569');
  rotorGrad.addColorStop(0.55, '#94a3b8');
  rotorGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = rotorGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fill();

  // Red performance brake caliper
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, cy, 58, -0.55, 0.55);
  ctx.arc(cx, cy, 38, 0.55, -0.55, true);
  ctx.closePath();
  ctx.fill();

  // 5 sculpted concave brushed-alloy racing spokes
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i / 5) * Math.PI * 2);
    const spGrad = ctx.createLinearGradient(-12, 0, 12, 0);
    spGrad.addColorStop(0, '#94a3b8');
    spGrad.addColorStop(0.45, '#f8fafc');
    spGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = spGrad;
    ctx.beginPath();
    ctx.moveTo(-10, 18);
    ctx.lineTo(-14, 72);
    ctx.lineTo(14, 72);
    ctx.lineTo(10, 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Center racing hub + 5 chrome lug nuts
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.31;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 15, cy + Math.sin(a) * 15, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();

  sharedWheelSideTex = new THREE.CanvasTexture(c);
  sharedWheelSideTex.colorSpace = THREE.SRGBColorSpace;
  return sharedWheelSideTex;
}

let sharedFabricTex: THREE.CanvasTexture | null = null;
function getFabricTexture(): THREE.CanvasTexture {
  if (sharedFabricTex) return sharedFabricTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 128, 1);
  for (let x = 0; x < 128; x += 4) ctx.fillRect(x, 0, 1, 128);
  sharedFabricTex = new THREE.CanvasTexture(c);
  sharedFabricTex.wrapS = THREE.RepeatWrapping;
  sharedFabricTex.wrapT = THREE.RepeatWrapping;
  sharedFabricTex.repeat.set(3, 3);
  sharedFabricTex.colorSpace = THREE.SRGBColorSpace;
  return sharedFabricTex;
}

let sharedHairTex: THREE.CanvasTexture | null = null;
function getHairStrandTexture(): THREE.CanvasTexture {
  if (sharedHairTex) return sharedHairTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d4d4d8';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 64; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i * 2, 0);
    ctx.bezierCurveTo(i * 2 + 6, 42, i * 2 - 6, 84, i * 2, 128);
    ctx.stroke();
  }
  sharedHairTex = new THREE.CanvasTexture(c);
  sharedHairTex.wrapS = THREE.RepeatWrapping;
  sharedHairTex.wrapT = THREE.RepeatWrapping;
  sharedHairTex.repeat.set(2, 2);
  sharedHairTex.colorSpace = THREE.SRGBColorSpace;
  return sharedHairTex;
}

const curlyHairTexCache = new Map<string, THREE.CanvasTexture>();
function getCurlyHairTexture(style: 'blonde' | 'afro' | 'auburn' | 'saltpepper' | 'silver'): THREE.CanvasTexture {
  const existing = curlyHairTexCache.get(style);
  if (existing) return existing;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const palettes: Record<typeof style, [string, string, string, string]> = {
    blonde: ['#b9893e', '#e5be6a', '#f7df99', '#7d5620'],
    afro: ['#141012', '#262024', '#3d3439', '#090708'],
    auburn: ['#5c2317', '#8c3b28', '#b95c40', '#3d150c'],
    saltpepper: ['#3e3a38', '#686460', '#c7c5c2', '#242120'],
    silver: ['#737882', '#a8aeb8', '#e5e9f0', '#484d57'],
  };
  const [base, mid, hi, dark] = palettes[style];
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  // Layered organic curl ringlets & highlights with deep dark shadow crevices
  const count = style === 'afro' ? 520 : 340;
  for (let i = 0; i < count; i++) {
    const x = ((i * 73) % 256);
    const y = ((i * 139 + Math.floor(i / 4) * 19) % 256);
    const r = style === 'afro' ? 5 + (i % 6) : 8 + (i % 10);
    ctx.strokeStyle = i % 4 === 0 ? dark : i % 3 === 0 ? hi : mid;
    ctx.lineWidth = style === 'afro' ? 2.6 : 3.2;
    ctx.beginPath();
    ctx.arc(x, y, r, (i % 6) * 0.6, (i % 6) * 0.6 + Math.PI * 1.45);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  curlyHairTexCache.set(style, tex);
  return tex;
}

const outfitTexCache = new Map<string, THREE.CanvasTexture>();
function getCharacterOutfitTexture(id: string): THREE.CanvasTexture {
  const cached = outfitTexCache.get(id);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  if (id === 'barb') {
    // Portrait #1: Golden-tan LEOPARD-PRINT cardigan!
    ctx.fillStyle = '#d49a45';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 68; i++) {
      const x = (i * 53 + (i % 5) * 17) % 256;
      const y = (i * 89 + (i % 7) * 13) % 256;
      const rx = 7 + (i % 5);
      const ry = 5 + (i % 4);
      ctx.fillStyle = '#8b511c';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, (i % 4) * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1f1208';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(x, y, rx + 1.5, 0.2, Math.PI * 1.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, rx + 1.2, Math.PI * 1.65, Math.PI * 2.05);
      ctx.stroke();
    }
  } else if (id === 'gary') {
    // Portrait #2: Crisp BLUE & WHITE horizontal striped polo + dark navy crossbody fanny-pack strap!
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#1d6fd6';
    for (let y = 0; y < 256; y += 28) {
      ctx.fillRect(0, y, 256, 14);
    }
    // Diagonal dark blue crossbody strap
    ctx.strokeStyle = '#0f2544';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(240, 256);
    ctx.stroke();
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(240, 256);
    ctx.stroke();
  } else if (id === 'brenda') {
    // Portrait #3: Fluffy POWDER-BLUE terrycloth bathrobe with crisp white plush trim!
    ctx.fillStyle = '#92c9e8';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(65,120,160,0.14)';
      ctx.fillRect((i * 37) % 256, (i * 61) % 256, 3, 3);
    }
    // White plush robe seam piping down the center
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(118, 0, 20, 256);
  } else if (id === 'rick') {
    // Portrait #4: Fiery RED/ORANGE/YELLOW flame shirt + BLACK BBQ APRON!
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#dc2626');
    g.addColorStop(0.55, '#f97316');
    g.addColorStop(1, '#facc15');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    // Bold cartoon flame tongues
    for (let x = 0; x < 256; x += 28) {
      ctx.fillStyle = x % 56 === 0 ? '#fef08a' : '#ef4444';
      ctx.beginPath();
      ctx.moveTo(x, 256);
      ctx.quadraticCurveTo(x + 14, 70, x + 28, 256);
      ctx.fill();
    }
    // Black BBQ apron over the lower torso & black shoulder straps!
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 150, 256, 106);
    ctx.fillRect(58, 0, 22, 160);
    ctx.fillRect(176, 0, 22, 160);
  } else if (id === 'linda') {
    // Portrait #5: 80s retro color-block TEAL + HOT PINK + ELECTRIC PURPLE windbreaker jacket!
    ctx.fillStyle = '#0ea5a4';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(256, 128);
    ctx.lineTo(256, 198);
    ctx.lineTo(0, 118);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7e22ce';
    ctx.beginPath();
    ctx.moveTo(0, 118);
    ctx.lineTo(256, 198);
    ctx.lineTo(256, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();
    // Crisp white 80s piping lines
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(256, 128);
    ctx.moveTo(0, 118);
    ctx.lineTo(256, 198);
    ctx.stroke();
  } else if (id === 'vern') {
    // Portrait #6: Glossy BURGUNDY/MAROON gold-patterned satin disco party shirt!
    const bg = ctx.createLinearGradient(0, 0, 256, 256);
    bg.addColorStop(0, '#6e112e');
    bg.addColorStop(0.5, '#9d174d');
    bg.addColorStop(1, '#580d24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 42; i++) {
      const x = (i * 61) % 256;
      const y = (i * 97) % 256;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 8 + (i % 6), 0, Math.PI * 1.5);
      ctx.stroke();
    }
  } else if (id === 'debra') {
    // Portrait #7: Neon HOT-PINK & ELECTRIC-PURPLE striped 80s Zumba fitness top!
    ctx.fillStyle = '#9333ea';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#ec4899';
    for (let y = -128; y < 384; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y + 60);
      ctx.lineTo(256, y + 73);
      ctx.lineTo(0, y + 13);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#a3e635';
    ctx.fillRect(0, 116, 256, 14);
  } else {
    // Portrait #8 (Carl): Crisp WHITE dress shirt with BRIGHT RED SUSPENDERS (front & crossed back X!)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#e2e8f0';
    for (let x = 0; x < 256; x += 16) ctx.fillRect(x, 0, 2, 256);
    // Bold red suspenders straps
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(46, 0, 20, 256);
    ctx.fillRect(190, 0, 20, 256);
    // Back X-cross suspenders so Carl is instantly recognizable from behind!
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(100, 0);
    ctx.lineTo(156, 256);
    ctx.moveTo(156, 0);
    ctx.lineTo(100, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  outfitTexCache.set(id, tex);
  return tex;
}

/**
 * Builds an organically displaced, ruffled curly hair volume (zero detached plastic spheres!).
 */
function buildDisplacedHairVolume(
  radius: number,
  scaleX: number,
  scaleY: number,
  scaleZ: number,
  bumpAmp: number,
  bumpFreq: number,
  seed = 1.0,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 3);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / radius;
    const ny = v.y / radius;
    const nz = v.z / radius;
    // Multi-frequency organic curly puffiness
    const bump =
      Math.sin(nx * bumpFreq + seed) * Math.cos(ny * bumpFreq * 1.15 - seed) * Math.sin(nz * bumpFreq * 0.95 + seed * 2) * bumpAmp +
      Math.sin((nx + ny) * bumpFreq * 1.85 + seed * 3) * (bumpAmp * 0.45);
    const rScale = 1 + bump;
    pos.setXYZ(i, v.x * scaleX * rScale, v.y * scaleY * rScale, v.z * scaleZ * rScale);
  }
  geo.computeVertexNormals();
  return geo;
}

let sharedEngineTex: THREE.CanvasTexture | null = null;
function getEngineBlockTexture(): THREE.CanvasTexture {
  if (sharedEngineTex) return sharedEngineTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 128, 128);
  // Cooling fins
  for (let y = 8; y < 120; y += 10) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(6, y, 116, 4);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(6, y + 4, 116, 3);
  }
  sharedEngineTex = new THREE.CanvasTexture(c);
  sharedEngineTex.colorSpace = THREE.SRGBColorSpace;
  return sharedEngineTex;
}

function createHoodDecalTexture(racer: RacerConfig, racerNum: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = `#${racer.kartHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = `#${racer.accentHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(92, 0, 24, 256);
  ctx.fillRect(140, 0, 24, 256);

  // Subtle hood panel crease lines
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.beginPath();
  ctx.arc(128, 132, 60, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 74px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(racerNum), 128, 136);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLicensePlateTexture(racer: RacerConfig): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 72;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fefce8';
  ctx.fillRect(0, 0, 160, 72);
  ctx.fillStyle = racer.color;
  ctx.fillRect(0, 0, 160, 18);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 156, 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MIDLIFE GP', 80, 10);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(plateText(racer.id), 80, 46, 144);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Sleek, unobtrusive Mario Kart 8 Online-style compact horizontal rival tag
function createPortraitBadgeSprite(racer: RacerConfig): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 220;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const drawBadge = (img?: HTMLImageElement) => {
    ctx.clearRect(0, 0, 220, 72);
    // Sleek dark translucent pill
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.roundRect(8, 12, 204, 48, 24);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = racer.color;
    ctx.stroke();

    // Mini circular avatar on left
    ctx.save();
    ctx.beginPath();
    ctx.arc(36, 36, 22, 0, Math.PI * 2);
    ctx.clip();
    if (img) {
      ctx.drawImage(img, 14, 14, 44, 44);
    } else {
      ctx.fillStyle = racer.color;
      ctx.fillRect(14, 14, 44, 44);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(36, 36, 22, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Crisp driver name
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(racer.name, 68, 37, 134);
    tex.needsUpdate = true;
  };

  const loadPortrait = () => {
    if (!racer.portrait) return;
    const img = new Image();
    img.onload = () => drawBadge(img);
    img.src = racer.portrait;
  };

  drawBadge();
  loadPortrait();
  const onReady = (ev: Event) => {
    if ((ev as CustomEvent<string>).detail === racer.id) {
      loadPortrait();
      window.removeEventListener('mk-portrait-ready', onReady);
    }
  };
  window.addEventListener('mk-portrait-ready', onReady);

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.77, 1);
  sprite.position.set(0, 3.65, -0.1);
  return sprite;
}

// Cached v2.0 sculpted loft geometries
let cachedMainBodyGeo: THREE.BufferGeometry | null = null;
let cachedPodLeftGeo: THREE.BufferGeometry | null = null;
let cachedPodRightGeo: THREE.BufferGeometry | null = null;
let cachedFrontWingGeo: THREE.BufferGeometry | null = null;
let cachedMainAirfoilGeo: THREE.BufferGeometry | null = null;
let cachedFlapAirfoilGeo: THREE.BufferGeometry | null = null;
let cachedFrontEndplateGeo: THREE.BufferGeometry | null = null;
let cachedRearEndplateGeo: THREE.BufferGeometry | null = null;

function getSculptedBodyGeos() {
  if (!cachedMainBodyGeo) cachedMainBodyGeo = loftBody(MAIN_BODY, 6, 40);
  if (!cachedPodLeftGeo) cachedPodLeftGeo = loftBody(SIDE_POD(1), 5, 24);
  if (!cachedPodRightGeo) cachedPodRightGeo = loftBody(SIDE_POD(-1), 5, 24);
  if (!cachedFrontWingGeo) cachedFrontWingGeo = loftBody(FRONT_WING, 4, 24);
  if (!cachedMainAirfoilGeo) cachedMainAirfoilGeo = buildAirfoilGeo(2.22, 0.5, 0.14);
  if (!cachedFlapAirfoilGeo) cachedFlapAirfoilGeo = buildAirfoilGeo(2.18, 0.28, 0.12);
  if (!cachedFrontEndplateGeo) cachedFrontEndplateGeo = buildSweptEndplateGeo(0.56, 0.24, 0.048);
  if (!cachedRearEndplateGeo) cachedRearEndplateGeo = buildSweptEndplateGeo(0.76, 0.48, 0.055);
  return {
    mainBody: cachedMainBodyGeo,
    podLeft: cachedPodLeftGeo,
    podRight: cachedPodRightGeo,
    frontWing: cachedFrontWingGeo,
    mainAirfoil: cachedMainAirfoilGeo,
    flapAirfoil: cachedFlapAirfoilGeo,
    frontEndplate: cachedFrontEndplateGeo,
    rearEndplate: cachedRearEndplateGeo,
  };
}

function buildBoostFlameGroup(): THREE.Group {
  const g = new THREE.Group();
  const outerGeo = new THREE.ConeGeometry(0.28, 1.95, 10);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.88,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.z = -0.66;

  const innerGeo = new THREE.ConeGeometry(0.16, 1.2, 8);
  innerGeo.rotateX(-Math.PI / 2);
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.z = -0.32;

  const glow = makeGlowSprite(0x38bdf8, 1.45, 0.85);
  glow.position.z = -0.4;

  g.add(outer, inner, glow);
  g.visible = false;
  return g;
}

export function buildKartMesh(
  racer: RacerConfig,
  showBadge = true,
  racerNum = 1,
  envMap?: THREE.CubeTexture,
): KartVisualRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  if (showBadge) {
    root.add(createPortraitBadgeSprite(racer));
  }

  // Soft grounded contact shadow underneath kart
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.45, 4.7),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.08, 0.08);
  root.add(contactShadow);

  const starMaterials: (THREE.MeshStandardMaterial | THREE.MeshPhongMaterial)[] = [];
  const baseColors = new Map<THREE.MeshStandardMaterial | THREE.MeshPhongMaterial, THREE.Color>();

  const makePaintMat = (color: number, roughness = 0.16, metalness = 0.32, envIntensity = 1.15) => {
    const c = new THREE.Color(color);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    if (hsl.s > 0.25 && hsl.l > 0.32) {
      c.setHSL(hsl.h, Math.min(1, hsl.s * 1.18), hsl.l * 0.74);
    }
    const m = new THREE.MeshPhongMaterial({
      color: c,
      specular: new THREE.Color(metalness > 0.7 ? 0xffffff : 0xf1f5f9),
      shininess: Math.round(150 - roughness * 135),
      envMap: envMap ?? null,
      reflectivity: envMap ? Math.min(0.42, (0.07 + metalness * 0.32) * envIntensity) : 0,
      combine: THREE.AddOperation,
    });
    starMaterials.push(m);
    baseColors.set(m, c.clone());
    return m;
  };

  const makeMat = (color: number, roughness = 0.55, metalness = 0.12, map?: THREE.Texture) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, map: map ?? null });
    starMaterials.push(m);
    baseColors.set(m, new THREE.Color(color));
    return m;
  };

  const kartMat = makePaintMat(racer.kartHex, 0.15, 0.34, 1.0);
  const accentMat = makePaintMat(racer.accentHex, 0.2, 0.28, 0.9);
  const darkMetalMat = makePaintMat(0x1f2937, 0.35, 0.65, 0.65);
  const chromeMat = makePaintMat(0xf8fafc, 0.08, 0.95, 1.15);
  const heatTipMat = makePaintMat(0x60a5fa, 0.14, 0.9, 1.05);
  const seatMat = makeMat(0x14181f, 0.82, 0.05, getFabricTexture());
  const engineMat = makeMat(0x94a3b8, 0.38, 0.72, getEngineBlockTexture());

  const liveryMat = new THREE.MeshPhongMaterial({
    map: createLiveryTexture(racer, racerNum),
    color: 0xffffff,
    specular: 0xf8fafc,
    shininess: 140,
    envMap: envMap ?? null,
    reflectivity: envMap ? 0.1 : 0,
    combine: THREE.AddOperation,
  });
  starMaterials.push(liveryMat);
  baseColors.set(liveryMat, new THREE.Color(0xffffff));

  // ==================== v2.0 SCULPTED MARIO KART 8 MONOCOQUE CHASSIS ====================
  const geos = getSculptedBodyGeos();
  const chassisMesh = new THREE.Mesh(geos.mainBody, liveryMat);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  bodyGroup.add(chassisMesh);

  // Sculpted aerodynamic front wing + swept endplates + nose mounting pylons
  const frontWing = new THREE.Mesh(geos.frontWing, accentMat);
  bodyGroup.add(frontWing);
  for (const s of [-1, 1]) {
    const fep = new THREE.Mesh(geos.frontEndplate, kartMat);
    fep.position.set(s * 1.24, 0.28, 2.08);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.24), darkMetalMat);
    pylon.position.set(s * 0.24, 0.34, 1.96);
    bodyGroup.add(fep, pylon);
  }

  // Sculpted curved side pods with dark metallic air-intake louvers
  const podL = new THREE.Mesh(geos.podLeft, accentMat);
  const podR = new THREE.Mesh(geos.podRight, accentMat);
  bodyGroup.add(podL, podR);
  for (const s of [-1, 1]) {
    const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.08), darkMetalMat);
    ventFrame.position.set(s * 0.92, 0.4, 0.62);
    ventFrame.rotation.y = s * 0.22;
    bodyGroup.add(ventFrame);
  }

  // Sleek tinted curved cockpit mini windscreen + illuminated RPM tachometer dial!
  const windScreenMat = new THREE.MeshPhongMaterial({
    color: 0x0ea5e9,
    specular: 0xffffff,
    shininess: 160,
    envMap: envMap ?? null,
    reflectivity: 0.35,
    combine: THREE.AddOperation,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  });
  const windScreen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.64, 0.28, 20, 1, true, -0.78, 1.56),
    windScreenMat,
  );
  windScreen.position.set(0, 1.0, 0.58);
  windScreen.rotation.x = -0.35;
  const dashPod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.14, 16), darkMetalMat);
  dashPod.rotation.x = Math.PI / 2 - 0.45;
  dashPod.position.set(0, 1.05, 0.66);
  const dashFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 18),
    new THREE.MeshBasicMaterial({ map: getDashTexture() }),
  );
  dashFace.position.set(0, 1.08, 0.59);
  dashFace.rotation.y = Math.PI;
  dashFace.rotation.x = 0.45;
  bodyGroup.add(windScreen, dashPod, dashFace);

  // ==================== EXPOSED REAR ENGINE BAY & MECHANICALS ====================
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.62), engineMat);
  engineBlock.position.set(0, 0.9, -1.24);
  const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.46), accentMat);
  valveCover.position.set(0, 1.22, -1.24);
  const airIntake = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.38, 12), chromeMat);
  airIntake.rotation.x = Math.PI / 2;
  airIntake.position.set(0, 1.15, -0.98);
  bodyGroup.add(engineBlock, valveCover, airIntake);

  // Rear black carbon diffuser + aero strake fins + personalized license plate!
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 0.36), darkMetalMat);
  diffuser.position.set(0, 0.32, -1.58);
  for (const fx of [-0.56, -0.22, 0.22, 0.56]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.44), darkMetalMat);
    fin.position.set(fx, 0.28, -1.64);
    bodyGroup.add(fin);
  }
  const plateMat = new THREE.MeshStandardMaterial({
    map: createLicensePlateTexture(racer),
    roughness: 0.35,
  });
  const licensePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.34), plateMat);
  licensePlate.rotation.y = Math.PI;
  licensePlate.position.set(0, 0.6, -1.73);
  bodyGroup.add(diffuser, licensePlate);

  // Rear suspension coilover shock absorbers (red springs!) + differential box
  const diffBox = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), darkMetalMat);
  diffBox.position.set(0, 0.48, -1.08);
  bodyGroup.add(diffBox);
  const shockMat = makePaintMat(0xdc2626, 0.25, 0.35, 0.8);
  for (const s of [-1, 1]) {
    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.54, 8), shockMat);
    shock.position.set(s * 0.72, 0.66, -1.08);
    shock.rotation.z = s * 0.35;
    bodyGroup.add(shock);
  }

  // Headlights & Sleek Dual-Bar LED Rear Taillights + Additive Glow Halos!
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef9c3,
    emissiveIntensity: 1.8,
    roughness: 0.08,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1a1a,
    emissive: 0xff2222,
    emissiveIntensity: 2.0,
    roughness: 0.1,
  });
  const tailGlows: THREE.Sprite[] = [];
  for (const s of [-1, 1]) {
    const hlHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.16, 14), chromeMat);
    hlHousing.rotation.x = Math.PI / 2;
    hlHousing.position.set(s * 0.44, 0.56, 1.84);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), headLightMat);
    hl.scale.set(1, 0.88, 0.55);
    hl.position.set(s * 0.44, 0.56, 1.92);
    const hlGlow = makeGlowSprite(0xfef9c3, 0.72, 0.45);
    hlGlow.position.set(s * 0.44, 0.56, 1.98);

    const tlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.1), darkMetalMat);
    tlBezel.position.set(s * 0.6, 0.75, -1.66);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.085, 0.12), tailLightMat);
    tl.position.set(s * 0.6, 0.75, -1.67);
    const tlGlow = makeGlowSprite(0xff2222, 0.78, 0.55);
    tlGlow.position.set(s * 0.6, 0.75, -1.78);
    tailGlows.push(tlGlow);
    bodyGroup.add(hlHousing, hl, hlGlow, tlBezel, tl, tlGlow);
  }

  // Stitched Racing Bucket Seat with contoured bolster shoulders
  const seatBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.52, 6, 12), seatMat);
  seatBack.scale.set(1.32, 1.02, 0.42);
  seatBack.position.set(0, 1.12, -0.76);
  seatBack.rotation.x = -0.2;
  bodyGroup.add(seatBack);

  // Sculpted NACA Airfoil Dual-Plane Rear Wing + Swept Endplates + Swan-Neck Struts
  const strutGeo = new THREE.BoxGeometry(0.08, 0.68, 0.34);
  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(strutGeo, darkMetalMat);
    strut.position.set(s * 0.62, 1.2, -1.48);
    strut.rotation.x = -0.22;
    const ep = new THREE.Mesh(geos.rearEndplate, kartMat);
    ep.position.set(s * 1.12, 1.56, -1.56);
    ep.rotation.x = 0.08;
    bodyGroup.add(strut, ep);
  }
  const wingMain = new THREE.Mesh(geos.mainAirfoil, accentMat);
  wingMain.position.set(0, 1.46, -1.5);
  wingMain.rotation.x = 0.14;
  const wingFlap = new THREE.Mesh(geos.flapAirfoil, kartMat);
  wingFlap.position.set(0, 1.62, -1.74);
  wingFlap.rotation.x = 0.32;
  bodyGroup.add(wingMain, wingFlap);

  // Curved Bent-Pipe Chrome Megaphone Twin Exhausts with Heat-Blued Titanium Tips & Hollow Bores!
  const boreMat = new THREE.MeshBasicMaterial({ color: 0x05070c });
  const tipRingGeo = new THREE.TorusGeometry(0.165, 0.036, 8, 14);
  const boreGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.24, 10);
  boreGeo.rotateX(Math.PI / 2 - 0.34);

  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.34, 0.86, -1.24),
      new THREE.Vector3(s * 0.48, 0.9, -1.58),
      new THREE.Vector3(s * 0.52, 1.05, -1.94),
      new THREE.Vector3(s * 0.54, 1.17, -2.18),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 12, 0.135, 10, false);
    const pipe = new THREE.Mesh(tubeGeo, chromeMat);
    const mufflerCone = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.135, 0.42, 12), chromeMat);
    mufflerCone.rotation.x = Math.PI / 2 - 0.34;
    mufflerCone.position.set(s * 0.53, 1.11, -2.02);
    const tip = new THREE.Mesh(tipRingGeo, heatTipMat);
    tip.position.set(s * 0.54, 1.18, -2.2);
    tip.rotation.x = -0.34;
    const bore = new THREE.Mesh(boreGeo, boreMat);
    bore.position.set(s * 0.54, 1.17, -2.16);
    bodyGroup.add(pipe, mufflerCone, tip, bore);
  }

  // ==================== PER-RACER SIGNATURE CUSTOM KART FLAIR ====================
  if (racer.id === 'rick') {
    // Big Rick's twin chrome BBQ smoker stacks behind the seat!
    for (const s of [-1, 1]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.92, 12), chromeMat);
      stack.position.set(s * 0.84, 1.32, -1.16);
      stack.rotation.z = -s * 0.12;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.07, 12), darkMetalMat);
      cap.position.set(s * 0.89, 1.79, -1.16);
      cap.rotation.z = -s * 0.3;
      bodyGroup.add(stack, cap);
    }
  } else if (racer.id === 'vern') {
    // Uncle Vern's gleaming chrome V8 supercharger blower scoop on the hood!
    const blower = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.62), chromeMat);
    blower.position.set(0, 0.92, 1.16);
    const scoop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.34, 12), chromeMat);
    scoop.rotation.x = Math.PI / 2;
    scoop.position.set(0, 1.07, 1.24);
    const butterfly = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.05), makePaintMat(0xdc2626, 0.15, 0.4, 0.9));
    butterfly.position.set(0, 1.07, 1.41);
    bodyGroup.add(blower, scoop, butterfly);
  } else if (racer.id === 'brenda') {
    // Brenda's jumbo 64oz iced-coffee tumbler + straw mounted right on the cockpit rail!
    const cupHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.14, 14), darkMetalMat);
    cupHolder.position.set(0.62, 0.86, 0.42);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.095, 0.44, 14), makePaintMat(0xc4b5fd, 0.16, 0.45, 1.0));
    cup.position.set(0.62, 1.06, 0.42);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.04, 14), makeMat(0xf8fafc, 0.3, 0.05));
    lid.position.set(0.62, 1.29, 0.42);
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8), makeMat(0xff5ca8, 0.35, 0.05));
    straw.position.set(0.62, 1.4, 0.42);
    straw.rotation.z = -0.18;
    bodyGroup.add(cupHolder, cup, lid, straw);
  } else if (racer.id === 'debra') {
    // Debra's glowing neon-lime fitness chassis underglow strips!
    const neonMat = new THREE.MeshBasicMaterial({ color: 0xa3e635 });
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 1.65), neonMat);
      strip.position.set(s * 0.98, 0.2, -0.18);
      bodyGroup.add(strip);
    }
  } else if (racer.id === 'barb') {
    // Barb's golden HOA crest hood ornament!
    const goldMat = makePaintMat(0xfacc15, 0.08, 0.95, 1.4);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.08, 12), goldMat);
    pedestal.position.set(0, 0.72, 1.72);
    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), goldMat);
    crown.position.set(0, 0.85, 1.72);
    bodyGroup.add(pedestal, crown);
  } else if (racer.id === 'gary') {
    // Gary's rear chrome turf-striper roller bar & twin green side roll hoops!
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.45, 14), chromeMat);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(0, 0.22, -1.78);
    bodyGroup.add(roller);
  } else if (racer.id === 'carl') {
    // Carl's glowing green mini telemetry tablet on the cockpit dash!
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.03), darkMetalMat);
    stand.position.set(-0.46, 1.05, 0.56);
    stand.rotation.y = 0.35;
    stand.rotation.x = -0.25;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.16), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    screen.position.set(-0.45, 1.05, 0.54);
    screen.rotation.y = Math.PI + 0.35;
    screen.rotation.x = 0.25;
    bodyGroup.add(stand, screen);
  } else if (racer.id === 'linda') {
    // Linda's retro 80s neon-pink aero dorsal shark fin behind the seat!
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.65), makePaintMat(0xff4d94, 0.15, 0.3, 1.0));
    fin.position.set(0, 1.38, -1.18);
    fin.rotation.x = 0.24;
    bodyGroup.add(fin);
  }

  // Dual-layer plasma exhaust flames
  const flameLeft = buildBoostFlameGroup();
  flameLeft.position.set(0.54, 1.18, -2.24);
  const flameRight = buildBoostFlameGroup();
  flameRight.position.set(-0.54, 1.18, -2.24);
  bodyGroup.add(flameLeft, flameRight);

  // Steering column (DriverMesh owns the turning steering wheel at the top of the column!)
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.72, 10), darkMetalMat);
  col.position.set(0, 1.02, 0.66);
  col.rotation.x = -0.45;
  bodyGroup.add(col);

  // Visible front & rear metal axles
  const axleGeo = new THREE.CylinderGeometry(0.085, 0.085, 2.38, 10);
  axleGeo.rotateZ(Math.PI / 2);
  const frontAxle = new THREE.Mesh(axleGeo, darkMetalMat);
  frontAxle.position.set(0, 0.42, 1.2);
  const rearAxle = new THREE.Mesh(axleGeo, darkMetalMat);
  rearAxle.position.set(0, 0.48, -1.06);
  bodyGroup.add(frontAxle, rearAxle);

  // ==================== v2.0 BALLOON TIRES & 6-SPLIT-SPOKE ACCENT RIMS ====================
  const tireGeo = getTyreGeometry();
  const tireMat = new THREE.MeshStandardMaterial({
    map: getTreadTexture(),
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.08,
  });
  const rimMat = new THREE.MeshPhongMaterial({
    map: getRimTexture(racer.accentHex),
    specular: 0xf8fafc,
    shininess: 120,
    envMap: envMap ?? null,
    reflectivity: 0.18,
    combine: THREE.AddOperation,
  });
  const rimDiscGeo = new THREE.CircleGeometry(0.305, 24);

  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  const wheelDefs = [
    { x: 1.22, y: 0.45, z: 1.22, front: true, scale: 0.94 },
    { x: -1.22, y: 0.45, z: 1.22, front: true, scale: 0.94 },
    { x: 1.28, y: 0.52, z: -1.06, front: false, scale: 1.16 },
    { x: -1.28, y: 0.52, z: -1.06, front: false, scale: 1.16 },
  ];

  for (const wd of wheelDefs) {
    const pivot = new THREE.Group();
    pivot.position.set(wd.x, wd.y, wd.z);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.scale.setScalar(wd.scale);
    const rimOuter = new THREE.Mesh(rimDiscGeo, rimMat);
    rimOuter.rotation.y = Math.PI / 2;
    rimOuter.position.x = 0.215;
    const rimInner = new THREE.Mesh(rimDiscGeo, rimMat);
    rimInner.rotation.y = -Math.PI / 2;
    rimInner.position.x = -0.215;
    tire.add(rimOuter, rimInner);

    pivot.add(tire);
    bodyGroup.add(pivot);
    wheels.push(tire);
    if (wd.front) frontWheelPivots.push(pivot);
  }

  // Drift Spark Clusters behind rear tires with additive glow halos!
  const sparkGeo = new THREE.OctahedronGeometry(0.4, 0);
  const sparkLeft = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  sparkLeft.position.set(1.28, 0.34, -1.62);
  sparkLeft.add(makeGlowSprite(0x38bdf8, 1.55, 0.9));
  sparkLeft.visible = false;
  const sparkRight = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  sparkRight.position.set(-1.28, 0.34, -1.62);
  sparkRight.add(makeGlowSprite(0x38bdf8, 1.55, 0.9));
  sparkRight.visible = false;
  bodyGroup.add(sparkLeft, sparkRight);

  // ==================== v2.0 SCULPTED, EXPRESSIVE MIDDLE-AGED DRIVER ====================
  const driver = buildDriver(racer, {
    makeMat,
    makePaintMat,
    register: (m) => {
      starMaterials.push(m);
      baseColors.set(m, m.color.clone());
    },
    envMap,
  });
  const { driverGroup, headGroup, combOver, ponytail } = driver;
  const leftArm = driver.leftArm;
  const rightArm = driver.rightArm;
  bodyGroup.add(driverGroup);

  // ==================== BULLET BILL TRANSFORMATION MESH ====================
  const bulletBillGroup = new THREE.Group();
  bulletBillGroup.visible = false;
  const bbBodyMat = makePaintMat(0x0f172a, 0.14, 0.82, 1.3);
  const bbWhiteMat = makePaintMat(0xf8fafc, 0.24, 0.15, 0.8);
  const bbFlameMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 });
  const bbCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });

  const bbCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 3.6, 20), bbBodyMat);
  bbCyl.rotation.x = Math.PI / 2;
  bbCyl.position.set(0, 1.55, -0.1);
  const bbNose = new THREE.Mesh(new THREE.SphereGeometry(1.35, 20, 14), bbBodyMat);
  bbNose.position.set(0, 1.55, 1.7);
  const bbTailRing = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.15, 0.5, 18), chromeMat);
  bbTailRing.rotation.x = Math.PI / 2;
  bbTailRing.position.set(0, 1.55, -1.95);
  const bbFlame = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.8, 12), bbFlameMat);
  bbFlame.rotation.x = -Math.PI / 2;
  bbFlame.position.set(0, 1.55, -3.9);
  const bbCore = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.2, 10), bbCoreMat);
  bbCore.rotation.x = -Math.PI / 2;
  bbCore.position.set(0, 1.55, -3.1);

  for (const s of [-1, 1]) {
    const bEye = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), bbWhiteMat);
    bEye.scale.set(0.35, 0.85, 1.15);
    bEye.position.set(s * 1.26, 1.85, 1.1);
    const bPupil = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), pupilMat);
    bPupil.position.set(s * 1.37, 1.82, 1.25);
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), bbWhiteMat);
    fist.position.set(s * 1.48, 1.15, -0.35);
    bulletBillGroup.add(bEye, bPupil, fist);
  }
  bulletBillGroup.add(bbCyl, bbNose, bbTailRing, bbFlame, bbCore);
  root.add(bulletBillGroup);

  let wheelAngle = 0;

  return {
    root,
    bodyGroup,
    bulletBillGroup,
    frontWheelPivots,
    wheels,
    driverGroup,
    headGroup,
    leftArm,
    rightArm,
    combOver,
    ponytail,
    sparkLeft,
    sparkRight,
    flameLeft,
    flameRight,
    starMaterials,
    baseColors,
    updateAnimation: (p) => {
      const isBullet = p.bulletTimer > 0;
      bulletBillGroup.visible = isBullet;
      bodyGroup.visible = !isBullet;
      if (isBullet) {
        const fScale = 0.85 + Math.sin(p.time * 65) * 0.25;
        bbFlame.scale.set(1, 1, fScale);
        bulletBillGroup.position.y = Math.sin(p.time * 16) * 0.14;
        bulletBillGroup.rotation.z = -p.steer * 0.18;
        bulletBillGroup.rotation.x = THREE.MathUtils.lerp(bulletBillGroup.rotation.x, p.slopePitch, 0.2);
        return;
      }

      wheelAngle += p.speed * p.dt * 2.0;
      for (const w of wheels) w.rotation.x = wheelAngle;
      for (const piv of frontWheelPivots) {
        piv.rotation.y = THREE.MathUtils.lerp(piv.rotation.y, p.steer * 0.42, 0.28);
      }

      const targetSlideYaw = p.driftDir !== 0 ? p.driftDir * 0.36 + p.steer * 0.14 : p.steer * 0.06;
      if (p.spinoutTimer > 0) {
        bodyGroup.rotation.y = p.spinoutTimer * 15;
      } else if (p.trickTimer > 0) {
        bodyGroup.rotation.y = (1 - p.trickTimer / 0.55) * Math.PI * 2;
      } else {
        bodyGroup.rotation.y = THREE.MathUtils.lerp(bodyGroup.rotation.y, targetSlideYaw, 0.22);
      }

      const targetRoll = -(p.steer * 0.11 + p.driftDir * 0.13);
      bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, targetRoll, 0.2);

      const targetPitch = p.trickTimer > 0 ? -0.35 * Math.sin((p.trickTimer / 0.55) * Math.PI) : p.slopePitch;
      bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, targetPitch, 0.2);

      driver.update({
        dt: p.dt,
        time: p.time,
        speed: p.speed,
        steer: p.steer,
        driftDir: p.driftDir,
        isBoosting: p.isBoosting,
        isGrounded: p.isGrounded,
        spinoutTimer: p.spinoutTimer,
        trickTimer: p.trickTimer,
        hitFlash: p.hitFlash,
        squishTimer: p.squishTimer,
      });

      let targetXZ = p.shrinkTimer > 0 ? 0.54 : p.squishTimer > 0 ? 1.3 : 1.0;
      let targetY = p.squishTimer > 0 ? 0.28 : p.shrinkTimer > 0 ? 0.54 : 1.0;
      if (p.landingSquash && p.landingSquash > 0.001 && p.squishTimer <= 0 && p.shrinkTimer <= 0) {
        // Elastic squash-and-stretch curve on ramp & hop landings!
        const s = p.landingSquash;
        targetY *= 1 - s * 0.28;
        targetXZ *= 1 + s * 0.18;
      }
      root.scale.x = THREE.MathUtils.lerp(root.scale.x, targetXZ, 0.28);
      root.scale.z = THREE.MathUtils.lerp(root.scale.z, targetXZ, 0.28);
      root.scale.y = THREE.MathUtils.lerp(root.scale.y, targetY, 0.32);

      if (p.driftTier > 0 && p.isGrounded) {
        // High-contrast Mario Kart 8 mini-turbo spark palette readable from chase camera!
        const sparkColor =
          p.driftTier === 1 ? 0x38bdf8 :
          p.driftTier === 2 ? 0xfb923c : 0xf0abfc;
        (sparkLeft.material as THREE.MeshBasicMaterial).color.setHex(sparkColor);
        (sparkRight.material as THREE.MeshBasicMaterial).color.setHex(sparkColor);
        const slGlow = sparkLeft.children[0] as THREE.Sprite | undefined;
        const srGlow = sparkRight.children[0] as THREE.Sprite | undefined;
        if (slGlow) {
          slGlow.material.color.setHex(sparkColor);
          slGlow.scale.setScalar(1.7 + p.driftTier * 0.55);
        }
        if (srGlow) {
          srGlow.material.color.setHex(sparkColor);
          srGlow.scale.setScalar(1.7 + p.driftTier * 0.55);
        }
        sparkLeft.visible = true;
        sparkRight.visible = true;
        const sc = 0.95 + p.driftTier * 0.42 + Math.sin(p.time * 48) * 0.26;
        sparkLeft.scale.setScalar(sc);
        sparkRight.scale.setScalar(sc);
        sparkLeft.rotation.y += p.dt * 16;
        sparkRight.rotation.y -= p.dt * 16;
      } else {
        sparkLeft.visible = false;
        sparkRight.visible = false;
      }

      flameLeft.visible = p.isBoosting;
      flameRight.visible = p.isBoosting;
      if (p.isBoosting) {
        const fScale = 0.92 + Math.sin(p.time * 62) * 0.32;
        flameLeft.scale.set(1, 1, fScale);
        flameRight.scale.set(1, 1, fScale);
      }

      // Reactive rear LED brake/drift flare & incandescent exhaust heat glow!
      const brakeFlare = Boolean(p.isBraking || p.driftDir !== 0);
      tailLightMat.emissiveIntensity = p.isBraking ? 4.8 : brakeFlare ? 3.5 : 1.7;
      const gScale = p.isBraking ? 1.62 : brakeFlare ? 1.24 : 0.72;
      for (const tg of tailGlows) {
        tg.scale.setScalar(gScale);
        tg.material.opacity = p.isBraking ? 0.95 : brakeFlare ? 0.82 : 0.48;
      }
      if (p.starTimer <= 0 && p.hitFlash <= 0) {
        heatTipMat.emissive.setHex(p.isBoosting ? 0xff5500 : 0x000000);
        heatTipMat.emissiveIntensity = p.isBoosting ? 1.2 : 0;
      }

      if (p.starTimer > 0) {
        const hue = (p.time * 2.8) % 1;
        for (const m of starMaterials) {
          m.emissive.setHSL(hue, 0.95, 0.45);
          m.emissiveIntensity = 1.0;
        }
      } else if (p.hitFlash > 0) {
        const flash = Math.sin(p.time * 45) > 0 ? 0.55 : 0;
        for (const m of starMaterials) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = flash;
        }
      } else {
        for (const m of starMaterials) {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      }
    },
  };
}
