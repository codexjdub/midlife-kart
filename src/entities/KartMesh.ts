import * as THREE from 'three';
import { RacerConfig } from '../data/racers';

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

function createLicensePlateTexture(racerNum: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 128, 14);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 60);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`MK-0${racerNum}`, 64, 41);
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

  drawBadge();
  const img = new Image();
  img.onload = () => drawBadge(img);
  img.src = racer.portrait;

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.77, 1);
  sprite.position.set(0, 3.65, -0.1);
  return sprite;
}

let cachedChassisGeo: THREE.ExtrudeGeometry | null = null;
function buildSculptedChassisGeo(): THREE.ExtrudeGeometry {
  if (cachedChassisGeo) return cachedChassisGeo;
  const shape = new THREE.Shape();
  shape.moveTo(-1.42, 0.28);
  shape.lineTo(1.38, 0.25);
  shape.quadraticCurveTo(2.02, 0.30, 2.04, 0.56);
  shape.quadraticCurveTo(1.88, 0.88, 0.96, 0.94);
  shape.lineTo(0.45, 0.88);
  shape.lineTo(0.32, 0.54);
  shape.lineTo(-0.70, 0.54);
  shape.lineTo(-0.84, 0.96);
  shape.quadraticCurveTo(-1.35, 0.94, -1.52, 0.62);
  shape.lineTo(-1.42, 0.28);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.52,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.76);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  cachedChassisGeo = geo;
  return geo;
}

let cachedSidePodGeo: THREE.ExtrudeGeometry | null = null;
function buildSidePodGeo(): THREE.ExtrudeGeometry {
  if (cachedSidePodGeo) return cachedSidePodGeo;
  const shape = new THREE.Shape();
  shape.moveTo(-0.92, 0.0);
  shape.lineTo(0.85, 0.0);
  shape.quadraticCurveTo(1.08, 0.06, 1.02, 0.26);
  shape.quadraticCurveTo(0.68, 0.40, -0.82, 0.38);
  shape.quadraticCurveTo(-1.05, 0.30, -0.92, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -0.17);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  cachedSidePodGeo = geo;
  return geo;
}

function buildBoostFlameGroup(): THREE.Group {
  const g = new THREE.Group();
  const outerGeo = new THREE.ConeGeometry(0.28, 1.85, 10);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.z = -0.62;

  const innerGeo = new THREE.ConeGeometry(0.16, 1.15, 8);
  innerGeo.rotateX(-Math.PI / 2);
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.z = -0.28;

  g.add(outer, inner);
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
    new THREE.PlaneGeometry(3.3, 4.5),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.08, 0.05);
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

  // ==================== REALISTIC MARIO KART 8 STANDARD CHASSIS ====================
  const chassisMesh = new THREE.Mesh(buildSculptedChassisGeo(), kartMat);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  bodyGroup.add(chassisMesh);

  // Hood racing number & stripes plate
  const hoodDecalMat = new THREE.MeshPhongMaterial({
    map: createHoodDecalTexture(racer, racerNum),
    specular: 0xe2e8f0,
    shininess: 110,
    envMap: envMap ?? null,
    reflectivity: 0.14,
    combine: THREE.AddOperation,
  });
  const hoodPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.08), hoodDecalMat);
  hoodPlate.rotation.x = -Math.PI / 2 + 0.12;
  hoodPlate.position.set(0, 0.99, 1.28);
  bodyGroup.add(hoodPlate);

  // Tubular chrome wrap-around front bumper
  const bumperTube = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.12, 10, 20, Math.PI), chromeMat);
  bumperTube.rotation.x = Math.PI / 2;
  bumperTube.position.set(0, 0.34, 1.48);
  bumperTube.scale.set(1.16, 0.84, 1);
  bodyGroup.add(bumperTube);

  // Sculpted side pods with air-intake vents
  const podGeo = buildSidePodGeo();
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(podGeo, accentMat);
    pod.position.set(s * 0.96, 0.30, -0.05);
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.08), darkMetalMat);
    vent.position.set(s * 0.98, 0.48, 0.88);
    bodyGroup.add(pod, vent);
  }

  // ==================== EXPOSED REAR ENGINE BAY & MECHANICALS ====================
  // Finned twin-cylinder engine block nestled behind seat
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.62), engineMat);
  engineBlock.position.set(0, 0.86, -1.24);
  const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.44), accentMat);
  valveCover.position.set(0, 1.18, -1.24);
  const airIntake = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.38, 12), darkMetalMat);
  airIntake.rotation.x = Math.PI / 2;
  airIntake.position.set(0, 1.12, -0.98);
  bodyGroup.add(engineBlock, valveCover, airIntake);

  // Rear black carbon diffuser + aero strake fins + racing license plate!
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 0.36), darkMetalMat);
  diffuser.position.set(0, 0.32, -1.56);
  for (const fx of [-0.56, -0.22, 0.22, 0.56]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.42), darkMetalMat);
    fin.position.set(fx, 0.28, -1.62);
    bodyGroup.add(fin);
  }
  const plateMat = new THREE.MeshStandardMaterial({
    map: createLicensePlateTexture(racerNum),
    roughness: 0.35,
  });
  const licensePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.30), plateMat);
  licensePlate.rotation.y = Math.PI;
  licensePlate.position.set(0, 0.59, -1.70);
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

  // Headlights & Sleek Dual-Bar LED Rear Taillights
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef9c3,
    emissiveIntensity: 1.6,
    roughness: 0.1,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1a1a,
    emissive: 0xff2222,
    emissiveIntensity: 1.9,
    roughness: 0.12,
  });
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), headLightMat);
    hl.scale.set(1, 0.85, 0.6);
    hl.position.set(s * 0.64, 0.68, 1.9);
    const tlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.10), darkMetalMat);
    tlBezel.position.set(s * 0.60, 0.73, -1.64);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.09, 0.12), tailLightMat);
    tl.position.set(s * 0.60, 0.73, -1.65);
    bodyGroup.add(hl, tlBezel, tl);
  }

  // Stitched Racing Bucket Seat with contoured bolster shoulders
  const seatBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.52, 6, 12), seatMat);
  seatBack.scale.set(1.32, 1.02, 0.42);
  seatBack.position.set(0, 1.12, -0.76);
  seatBack.rotation.x = -0.2;
  bodyGroup.add(seatBack);

  // Sculpted Dual-Plane Aerodynamic Rear Wing Spoiler + Swept Endplates + Swan-Neck Struts
  const strutGeo = new THREE.BoxGeometry(0.09, 0.66, 0.34);
  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(strutGeo, darkMetalMat);
    strut.position.set(s * 0.64, 1.18, -1.46);
    strut.rotation.x = -0.22;
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.68), kartMat);
    ep.position.set(s * 1.12, 1.54, -1.56);
    ep.rotation.x = 0.08;
    bodyGroup.add(strut, ep);
  }
  const wingMain = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.09, 0.48), accentMat);
  wingMain.position.set(0, 1.46, -1.52);
  wingMain.rotation.x = 0.14;
  const wingFlap = new THREE.Mesh(new THREE.BoxGeometry(2.20, 0.07, 0.24), kartMat);
  wingFlap.position.set(0, 1.60, -1.72);
  wingFlap.rotation.x = 0.34;
  bodyGroup.add(wingMain, wingFlap);

  // Curved Bent-Pipe Chrome Megaphone Twin Exhausts with Heat-Blued Titanium Tips & Hollow Bores!
  const boreMat = new THREE.MeshBasicMaterial({ color: 0x05070c });
  const tipRingGeo = new THREE.TorusGeometry(0.165, 0.036, 8, 14);
  const boreGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.24, 10);
  boreGeo.rotateX(Math.PI / 2 - 0.34);

  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.34, 0.84, -1.24),
      new THREE.Vector3(s * 0.48, 0.88, -1.58),
      new THREE.Vector3(s * 0.52, 1.04, -1.94),
      new THREE.Vector3(s * 0.54, 1.16, -2.18),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 12, 0.135, 10, false);
    const pipe = new THREE.Mesh(tubeGeo, chromeMat);
    const mufflerCone = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.135, 0.42, 12), chromeMat);
    mufflerCone.rotation.x = Math.PI / 2 - 0.34;
    mufflerCone.position.set(s * 0.53, 1.10, -2.02);
    const tip = new THREE.Mesh(tipRingGeo, heatTipMat);
    tip.position.set(s * 0.54, 1.17, -2.20);
    tip.rotation.x = -0.34;
    const bore = new THREE.Mesh(boreGeo, boreMat);
    bore.position.set(s * 0.54, 1.16, -2.16);
    bodyGroup.add(pipe, mufflerCone, tip, bore);
  }

  // Dual-layer plasma exhaust flames
  const flameLeft = buildBoostFlameGroup();
  flameLeft.position.set(0.54, 1.17, -2.24);
  const flameRight = buildBoostFlameGroup();
  flameRight.position.set(-0.54, 1.17, -2.24);
  bodyGroup.add(flameLeft, flameRight);

  // Steering column + sports steering wheel
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.72, 10), darkMetalMat);
  col.position.set(0, 1.02, 0.66);
  col.rotation.x = -0.45;
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.056, 10, 20), seatMat);
  sw.position.set(0, 1.32, 0.48);
  sw.rotation.x = -0.45;
  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10), accentMat);
  swHub.position.set(0, 1.32, 0.48);
  swHub.rotation.x = Math.PI / 2 - 0.45;
  bodyGroup.add(col, sw, swHub);

  // Visible front & rear metal axles
  const axleGeo = new THREE.CylinderGeometry(0.085, 0.085, 2.38, 10);
  axleGeo.rotateZ(Math.PI / 2);
  const frontAxle = new THREE.Mesh(axleGeo, darkMetalMat);
  frontAxle.position.set(0, 0.42, 1.2);
  const rearAxle = new THREE.Mesh(axleGeo, darkMetalMat);
  rearAxle.position.set(0, 0.48, -1.06);
  bodyGroup.add(frontAxle, rearAxle);

  // ==================== TREADED TIRES & BRUSHED 5-SPOKE ALLOY RIMS ====================
  const tireGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.50, 18);
  tireGeo.rotateZ(Math.PI / 2);

  const tireMat = new THREE.MeshStandardMaterial({
    map: getTireTreadTexture(),
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.08,
  });
  const wheelSideMat = new THREE.MeshPhongMaterial({
    map: getAlloyWheelSideTexture(),
    specular: 0xe2e8f0,
    shininess: 95,
    envMap: envMap ?? null,
    reflectivity: 0.14,
    combine: THREE.AddOperation,
  });
  const wheelMats = [tireMat, wheelSideMat, wheelSideMat];

  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  const wheelDefs = [
    { x: 1.20, y: 0.45, z: 1.20, front: true, scale: 0.94 },
    { x: -1.20, y: 0.45, z: 1.20, front: true, scale: 0.94 },
    { x: 1.26, y: 0.51, z: -1.06, front: false, scale: 1.18 },
    { x: -1.26, y: 0.51, z: -1.06, front: false, scale: 1.18 },
  ];

  for (const wd of wheelDefs) {
    const pivot = new THREE.Group();
    pivot.position.set(wd.x, wd.y, wd.z);
    const tire = new THREE.Mesh(tireGeo, wheelMats);
    tire.scale.setScalar(wd.scale);

    pivot.add(tire);
    bodyGroup.add(pivot);
    wheels.push(tire);
    if (wd.front) frontWheelPivots.push(pivot);
  }

  // Drift Spark Clusters behind rear tires
  const sparkGeo = new THREE.OctahedronGeometry(0.42, 0);
  const sparkLeft = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  sparkLeft.position.set(1.28, 0.34, -1.60);
  sparkLeft.visible = false;
  const sparkRight = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  sparkRight.position.set(-1.28, 0.34, -1.60);
  sparkRight.visible = false;
  bodyGroup.add(sparkLeft, sparkRight);

  // ==================== PORTRAIT-ACCURATE 3D MIDDLE-AGED DRIVER ====================
  const app = racer.appearance;
  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 0.96, -0.15);
  bodyGroup.add(driverGroup);

  const skinMat = makeMat(app.skinColor, 0.56, 0.02);
  const outfitTex = getCharacterOutfitTexture(racer.id);
  const outfitMat = makeMat(0xffffff, 0.72, 0.05, outfitTex);
  const outfitAccMat = makeMat(app.outfitAccent, 0.55, 0.08, getFabricTexture());
  const hairTexStyle =
    racer.id === 'barb' ? 'blonde' :
    racer.id === 'debra' ? 'afro' :
    racer.id === 'brenda' ? 'auburn' :
    racer.id === 'carl' || racer.id === 'vern' ? 'silver' : 'saltpepper';
  const hairMat = makeMat(0xffffff, 0.68, 0.04, getCurlyHairTexture(hairTexStyle));

  // Character-matched gloves/hands (Uncle Vern wears black leather driving gloves!)
  const handMat =
    racer.id === 'vern'
      ? makeMat(0x18181b, 0.35, 0.2)
      : racer.id === 'barb'
        ? makeMat(0x271911, 0.4, 0.15)
        : skinMat;

  const torsoScale = racer.weightClass === 'Heavy' ? 1.2 : racer.weightClass === 'Light' ? 0.94 : 1.05;

  // Sculpted torso + broader realistic shoulders + neck!
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42 * torsoScale, 0.44, 8, 16), outfitMat);
  torso.scale.set(1.14, 1.0, 0.88);
  torso.position.set(0, 0.48, 0);
  driverGroup.add(torso);

  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.18 * torsoScale, 0.72 * torsoScale, 6, 12), outfitMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.set(0, 0.76, -0.02);
  driverGroup.add(shoulders);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.28, 12), skinMat);
  neck.position.set(0, 0.96, 0);
  driverGroup.add(neck);

  // Character-specific collars, robes, suspenders, jewelry & cockpit props!
  if (racer.id === 'brenda') {
    // Plush powder-blue bathrobe shawl lapel collar + giant 64oz iced coffee tumbler!
    const lapelGeo = new THREE.TorusGeometry(0.35 * torsoScale, 0.125, 10, 18);
    lapelGeo.rotateX(Math.PI / 2 - 0.22);
    const lapel = new THREE.Mesh(lapelGeo, makeMat(0x9bd1ef, 0.85, 0.02, getFabricTexture()));
    lapel.position.set(0, 0.88, 0.04);
    driverGroup.add(lapel);

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.42, 12), makePaintMat(0xc4b5fd, 0.2, 0.6, 1.0));
    cup.position.set(0.54, 0.46, 0.62);
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 6), makeMat(0xffffff, 0.3, 0.1));
    straw.position.set(0.54, 0.74, 0.62);
    straw.rotation.z = -0.2;
    driverGroup.add(cup, straw);
  } else if (racer.id === 'linda') {
    // High popped 80s neon-pink & teal windbreaker collar!
    const popCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.26, 16, 1, true),
      makeMat(0xec4899, 0.45, 0.15),
    );
    popCollar.position.set(0, 0.92, -0.02);
    driverGroup.add(popCollar);
  } else if (racer.id === 'carl') {
    // Crisp white dress collar + 3D bright RED suspenders (front & crossed back!) + navy tie!
    const whiteCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.075, 8, 16),
      makeMat(0xf8fafc, 0.5, 0.04),
    );
    whiteCollar.rotation.x = Math.PI / 2;
    whiteCollar.position.set(0, 0.90, 0);
    const redSuspMat = makeMat(0xdc2626, 0.45, 0.06);
    for (const s of [-1, 1]) {
      const fStrap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.06), redSuspMat);
      fStrap.position.set(s * 0.22, 0.54, 0.37);
      const bStrap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.66, 0.06), redSuspMat);
      bStrap.position.set(0, 0.52, -0.37);
      bStrap.rotation.z = s * 0.42;
      driverGroup.add(fStrap, bStrap);
    }
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.52, 0.07), makeMat(0x1e3a8a, 0.45, 0.08));
    tie.position.set(0, 0.56, 0.40);
    driverGroup.add(whiteCollar, tie);
  } else if (racer.id === 'rick') {
    // Black BBQ Apron neck loop & back cross straps over fiery flame shirt!
    const apronMat = makeMat(0x111827, 0.72, 0.06, getFabricTexture());
    const apronFront = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.54, 0.08), apronMat);
    apronFront.position.set(0, 0.42, 0.45);
    const neckLoop = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 16), apronMat);
    neckLoop.rotation.x = Math.PI / 2;
    neckLoop.position.set(0, 0.88, 0);
    driverGroup.add(apronFront, neckLoop);
  } else {
    const collarGeo = new THREE.TorusGeometry(0.30 * torsoScale, 0.085, 10, 16);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, outfitAccMat);
    collar.position.set(0, 0.88, 0);
    driverGroup.add(collar);
  }

  if (app.goldChain) {
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.042, 8, 18),
      makePaintMat(0xfacc15, 0.14, 0.92, 1.3),
    );
    chain.rotation.x = Math.PI / 2 - 0.58;
    chain.position.set(0, 0.82, 0.14);
    driverGroup.add(chain);
  }

  const buildArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.52 * torsoScale, 0.74, 0.06);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.36, 6, 10), outfitMat);
    sleeve.rotation.x = Math.PI / 2 - 0.35;
    sleeve.position.set(-side * 0.08, -0.12, 0.26);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), handMat);
    hand.position.set(-side * 0.18, -0.24, 0.52);
    arm.add(sleeve, hand);
    if (racer.id === 'debra') {
      // Iconic rainbow sweatbands on Debra's wrists!
      const wb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.125, 0.125, 0.12, 10),
        makeMat(0x84cc16, 0.65, 0.05),
      );
      wb.rotation.x = Math.PI / 2 - 0.35;
      wb.position.set(-side * 0.14, -0.20, 0.42);
      arm.add(wb);
    }
    return arm;
  };
  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);
  driverGroup.add(leftArm, rightArm);

  // ==================== EXPRESSIVE HEAD & PORTRAIT FACIAL FEATURES ====================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.38, 0.02);
  driverGroup.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.49, 22, 18), skinMat);
  headMesh.scale.set(0.98, 1.09, 0.96);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  const earGeo = new THREE.SphereGeometry(0.115, 10, 10);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(0.47, -0.02, -0.02);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(-0.47, -0.02, -0.02);
  headGroup.add(earL, earR);

  if (app.earringColor) {
    if (racer.id === 'linda') {
      // Portrait #5: Chunky white pearl drop earrings!
      const pearlMat = makePaintMat(0xf8fafc, 0.12, 0.4, 1.0);
      for (const s of [-1, 1]) {
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), pearlMat);
        pearl.position.set(s * 0.50, -0.17, 0.0);
        headGroup.add(pearl);
      }
    } else {
      // Portrait #1 (Barb): Big gold hoop earrings!
      const hoopGeo = new THREE.TorusGeometry(0.12, 0.03, 8, 14);
      const eMat = makePaintMat(app.earringColor, 0.16, 0.88, 1.2);
      for (const s of [-1, 1]) {
        const e = new THREE.Mesh(hoopGeo, eMat);
        e.position.set(s * 0.52, -0.18, 0.02);
        e.rotation.y = Math.PI / 2;
        headGroup.add(e);
      }
    }
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), skinMat);
  nose.scale.set(0.95, 1.1, 1.15);
  nose.position.set(0, -0.03, 0.48);
  headGroup.add(nose);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeGeo = new THREE.SphereGeometry(0.115, 12, 12);
  const pupilGeo = new THREE.SphereGeometry(0.058, 10, 10);
  const catchGeo = new THREE.SphereGeometry(0.022, 6, 6);
  const browGeo = new THREE.BoxGeometry(0.20, 0.05, 0.06);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, whiteMat);
    eye.position.set(s * 0.175, 0.09, 0.42);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(s * 0.175, 0.09, 0.50);
    const catchLight = new THREE.Mesh(catchGeo, catchMat);
    catchLight.position.set(s * 0.175 + 0.025, 0.115, 0.545);
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(s * 0.18, 0.24, 0.45);
    brow.rotation.z = s * (racer.id === 'carl' ? -0.18 : 0.14);
    headGroup.add(eye, pupil, catchLight, brow);
  }

  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 6, 8), whiteMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, -0.22, 0.43);
  headGroup.add(mouth);

  if (app.mustache) {
    // Portrait #4 (Big Rick): HUGE thick curled brown handlebar mustache!
    const stacheMat = makeMat(0x4a2c17, 0.72, 0.05, getHairStrandTexture());
    for (const s of [-1, 1]) {
      const mCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.11, 0.50),
        new THREE.Vector3(s * 0.18, -0.15, 0.50),
        new THREE.Vector3(s * 0.36, -0.11, 0.44),
        new THREE.Vector3(s * 0.43, -0.02, 0.39),
      ]);
      const stache = new THREE.Mesh(new THREE.TubeGeometry(mCurve, 10, 0.075, 8, false), stacheMat);
      headGroup.add(stache);
    }
  }

  if (racer.id === 'vern') {
    // Portrait #6 (Uncle Vern): Sculpted salt-and-pepper beard/goatee around jaw!
    const beardMat = makeMat(0x7c828c, 0.85, 0.02, getHairStrandTexture());
    const jawBeard = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42), beardMat);
    jawBeard.position.set(0, -0.08, 0.05);
    headGroup.add(jawBeard);
  }

  // ==================== PORTRAIT-MATCHED GLASSES & SUNGLASSES ====================
  if (app.glasses !== 'none') {
    const frameColor =
      app.glasses === 'cateye' ? 0xf43f7e :
      app.glasses === 'mirror' ? 0x1e293b :
      app.glasses === 'amber' ? 0xd97706 :
      app.glasses === 'aviator' ? 0x1e293b : 0x111827;
    const lensColor =
      app.glasses === 'mirror' ? 0xf97316 : // Big Rick's orange-gold sport shades!
      app.glasses === 'amber' ? 0xd97706 :  // Uncle Vern's amber aviators!
      app.glasses === 'cateye' ? 0xfda4af : // Barb's pink cat-eye shades!
      app.glasses === 'aviator' ? 0x0f172a : 0xe0f2fe;

    const frameMat = makePaintMat(frameColor, 0.2, 0.45, 0.9);
    const lensMat = new THREE.MeshStandardMaterial({
      color: lensColor,
      emissive: app.glasses === 'mirror' ? 0xb45309 : 0x000000,
      emissiveIntensity: app.glasses === 'mirror' ? 0.35 : 0,
      roughness: 0.08,
      metalness: app.glasses === 'mirror' ? 0.92 : 0.25,
      transparent: app.glasses !== 'mirror' && app.glasses !== 'aviator',
      opacity: app.glasses === 'thick' ? 0.48 : 0.78,
    });

    if (app.glasses === 'mirror') {
      // Big Rick's curved orange-gold mirrored sport shades
      const visorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.23, 0.12), lensMat);
      visorGlass.position.set(0, 0.10, 0.52);
      const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.06, 0.14), frameMat);
      visorFrame.position.set(0, 0.21, 0.52);
      headGroup.add(visorGlass, visorFrame);
    } else {
      const rimSize = app.glasses === 'thick' ? 0.215 : 0.165;
      const gY = app.glasses === 'aviator' ? 0.35 : 0.09; // Gary wears aviators pushed up on forehead!
      const gZ = app.glasses === 'aviator' ? 0.38 : 0.48;
      for (const s of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rimSize, app.glasses === 'thick' ? 0.042 : 0.032, 8, 16), frameMat);
        ring.position.set(s * 0.20, gY, gZ);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(rimSize * 0.88, 14), lensMat);
        lens.position.set(s * 0.20, gY, gZ + 0.01);
        headGroup.add(ring, lens);
        if (app.glasses === 'cateye') {
          // Barb's signature upturned pink cat-eye wing tips!
          const wing = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 6), frameMat);
          wing.position.set(s * 0.36, gY + 0.12, gZ);
          wing.rotation.z = -s * 1.1;
          headGroup.add(wing);
        }
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), frameMat);
      bridge.position.set(0, gY + 0.04, gZ);
      headGroup.add(bridge);
    }
  }

  // ==================== SCULPTED PORTRAIT-ACCURATE 3D HAIRSTYLES ====================
  let combOver: THREE.Mesh | undefined;
  let ponytail: THREE.Mesh | undefined;

  if (app.hairStyle === 'perm') {
    // Portrait #1 (Barb): Soft, fluffy, towering sculpted curly golden-blonde 80s perm!
    const crownGeo = buildDisplacedHairVolume(0.56, 1.06, 1.32, 1.02, 0.085, 6.2, 1.2);
    const crown = new THREE.Mesh(crownGeo, hairMat);
    crown.position.set(0, 0.56, -0.06);
    const backCascadeGeo = buildDisplacedHairVolume(0.52, 1.26, 1.14, 0.96, 0.09, 6.6, 3.4);
    const backCascade = new THREE.Mesh(backCascadeGeo, hairMat);
    backCascade.position.set(0, 0.12, -0.22);
    headGroup.add(crown, backCascade);
  } else if (app.hairStyle === 'combover') {
    // Portrait #2 (Gary): Brown-grey side/back hair + thick sculpted windblown swooping lock!
    const backHair = new THREE.Mesh(buildDisplacedHairVolume(0.44, 1.12, 0.82, 0.95, 0.06, 5.5, 2.0), hairMat);
    backHair.position.set(0, 0.08, -0.18);
    headGroup.add(backHair);

    const sweepCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.32, 0.44, 0.08),
      new THREE.Vector3(0.05, 0.62, 0.06),
      new THREE.Vector3(0.46, 0.58, -0.05),
      new THREE.Vector3(0.76, 0.66, -0.16),
    ]);
    combOver = new THREE.Mesh(new THREE.TubeGeometry(sweepCurve, 12, 0.17, 10, false), hairMat);
    combOver.scale.set(1.0, 0.68, 1.15);
    combOver.position.set(0, 0.04, 0);
    headGroup.add(combOver);
  } else if (app.hairStyle === 'curlers') {
    // Portrait #3 (Brenda): Rich curly auburn hair packed with bright pink foam hair rollers!
    const baseHair = new THREE.Mesh(buildDisplacedHairVolume(0.54, 1.10, 1.05, 1.04, 0.08, 6.5, 4.1), hairMat);
    baseHair.position.set(0, 0.16, -0.14);
    headGroup.add(baseHair);

    const curlerMat = makeMat(0xf45ca8, 0.55, 0.05);
    const curlerCoreMat = makeMat(0x9d174d, 0.6, 0.05);
    const curlerGeo = new THREE.CylinderGeometry(0.155, 0.155, 0.34, 12);
    const coreGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.36, 8);
    const curlerPos: [number, number, number, number, number][] = [
      [0, 0.68, 0.16, 0, Math.PI / 2],
      [0, 0.72, -0.16, 0, Math.PI / 2],
      [0.44, 0.54, 0.06, 0.25, 0.45],
      [-0.44, 0.54, 0.06, 0.25, -0.45],
      [0.54, 0.26, -0.06, 0.1, 0.25],
      [-0.54, 0.26, -0.06, 0.1, -0.25],
      [0.50, -0.04, -0.16, 0.1, 0.15],
      [-0.50, -0.04, -0.16, 0.1, -0.15],
      [0.24, 0.48, -0.46, 0.5, Math.PI / 2],
      [-0.24, 0.48, -0.46, 0.5, Math.PI / 2],
    ];
    for (const [x, y, z, rx, rz] of curlerPos) {
      const cMesh = new THREE.Mesh(curlerGeo, curlerMat);
      cMesh.position.set(x, y, z);
      cMesh.rotation.set(rx, 0, rz);
      const core = new THREE.Mesh(coreGeo, curlerCoreMat);
      cMesh.add(core);
      headGroup.add(cMesh);
    }
  } else if (app.hairStyle === 'spiky') {
    // Portrait #4 (Big Rick): Thick sculpted tousled salt-and-pepper hair!
    const cap = new THREE.Mesh(buildDisplacedHairVolume(0.53, 1.08, 1.04, 1.06, 0.095, 5.8, 5.3), hairMat);
    cap.position.set(0, 0.22, -0.10);
    headGroup.add(cap);
    const spikeGeo = new THREE.ConeGeometry(0.15, 0.44, 8);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const sp = new THREE.Mesh(spikeGeo, hairMat);
      sp.position.set(Math.sin(a) * 0.28, 0.58 + (i % 2) * 0.08, Math.cos(a) * 0.24 - 0.08);
      sp.rotation.z = -Math.sin(a) * 0.45;
      sp.rotation.x = Math.cos(a) * 0.25 - 0.22;
      headGroup.add(sp);
    }
  } else if (app.hairStyle === 'visor') {
    // Portrait #5 (Linda): Short spiky salt-and-pepper pixie cut + glossy translucent HOT-PINK sun visor!
    const cap = new THREE.Mesh(buildDisplacedHairVolume(0.49, 1.04, 0.96, 1.02, 0.085, 6.2, 6.1), hairMat);
    cap.position.set(0, 0.24, -0.10);
    headGroup.add(cap);
    const spikeGeo = new THREE.ConeGeometry(0.11, 0.34, 7);
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Mesh(spikeGeo, hairMat);
      sp.position.set((i - 3.5) * 0.12, 0.62 + (i % 2) * 0.06, -0.06 - (i % 2) * 0.1);
      sp.rotation.x = -0.35;
      headGroup.add(sp);
    }
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0xff3b9a,
      emissive: 0xbe185d,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.76,
      roughness: 0.1,
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.08, 10, 20), visorMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.28, 0);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 0.06, 18, 1, false, -0.95, 1.9), visorMat);
    brim.position.set(0, 0.25, 0.34);
    brim.rotation.x = 0.14;
    headGroup.add(band, brim);
  } else if (app.hairStyle === 'ponytail') {
    // Portrait #6 (Uncle Vern): Receding forehead with combed-back silver hair + tied low ponytail!
    const slickBack = new THREE.Mesh(buildDisplacedHairVolume(0.48, 1.05, 0.90, 1.02, 0.055, 5.2, 7.4), hairMat);
    slickBack.position.set(0, 0.14, -0.18);
    const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 14), makeMat(0x111827, 0.6, 0.1));
    hairTie.position.set(0, -0.02, -0.56);
    headGroup.add(slickBack, hairTie);

    ponytail = new THREE.Mesh(buildDisplacedHairVolume(0.24, 0.85, 0.85, 1.95, 0.075, 5.8, 8.2), hairMat);
    ponytail.position.set(0, -0.10, -0.82);
    ponytail.rotation.x = -0.35;
    headGroup.add(ponytail);
  } else if (app.hairStyle === 'afro') {
    // Portrait #7 (Debra): Lush soft voluminous jet-black curly afro framing her face + neon lime sweatband!
    const afroGeo = buildDisplacedHairVolume(0.74, 1.24, 1.12, 0.78, 0.085, 7.6, 9.1);
    const afroMesh = new THREE.Mesh(afroGeo, hairMat);
    afroMesh.position.set(0, 0.34, -0.34);
    const afroTopGeo = buildDisplacedHairVolume(0.56, 1.18, 0.72, 0.82, 0.08, 7.0, 4.7);
    const afroTop = new THREE.Mesh(afroTopGeo, hairMat);
    afroTop.position.set(0, 0.62, -0.10);
    headGroup.add(afroMesh, afroTop);

    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.49, 0.085, 10, 22),
      makeMat(0xa3e635, 0.58, 0.04, getFabricTexture()),
    );
    band.rotation.x = Math.PI / 2 - 0.12;
    band.position.set(0, 0.28, 0.03);
    headGroup.add(band);
  } else if (app.hairStyle === 'tufts') {
    // Portrait #8 (Carl): Smooth shiny bald dome + wild bushy silver-white Einstein side hair tufts!
    for (const s of [-1, 1]) {
      const sideBush = new THREE.Mesh(buildDisplacedHairVolume(0.26, 1.45, 0.95, 1.05, 0.15, 6.5, s * 2.5), hairMat);
      sideBush.position.set(s * 0.56, 0.16, -0.08);
      sideBush.rotation.z = s * 0.32;
      const upperWhisp = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.46, 7), hairMat);
      upperWhisp.position.set(s * 0.62, 0.34, -0.06);
      upperWhisp.rotation.z = -s * 0.95;
      headGroup.add(sideBush, upperWhisp);
    }
    const backFringe = new THREE.Mesh(buildDisplacedHairVolume(0.36, 1.25, 0.68, 0.82, 0.11, 6.2, 1.9), hairMat);
    backFringe.position.set(0, 0.04, -0.34);
    headGroup.add(backFringe);
  }

  // ==================== BULLET BILL TRANSFORMATION MESH ====================
  const bulletBillGroup = new THREE.Group();
  bulletBillGroup.visible = false;
  const bbBodyMat = makePaintMat(0x0f172a, 0.14, 0.82, 1.3);
  const bbWhiteMat = makePaintMat(0xf8fafc, 0.24, 0.15, 0.8);
  const bbFlameMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 });
  const bbCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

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

      driverGroup.rotation.z = THREE.MathUtils.lerp(driverGroup.rotation.z, -p.steer * 0.22 - p.driftDir * 0.16, 0.2);
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, p.steer * 0.35, 0.2);
      headGroup.position.y = 1.36 + Math.sin(p.time * 14) * Math.min(0.05, Math.abs(p.speed) * 0.0012);

      const armRaise = !p.isGrounded || p.isBoosting || p.spinoutTimer > 0 || p.trickTimer > 0 ? -1.15 : 0;
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, armRaise, 0.25);
      rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, armRaise, 0.25);

      if (combOver) {
        combOver.rotation.z = Math.sin(p.time * 22) * Math.min(0.18, Math.abs(p.speed) * 0.004);
      }
      if (ponytail) {
        ponytail.rotation.y = Math.sin(p.time * 15) * Math.min(0.35, Math.abs(p.speed) * 0.008);
      }

      const targetXZ = p.shrinkTimer > 0 ? 0.54 : p.squishTimer > 0 ? 1.3 : 1.0;
      const targetY = p.squishTimer > 0 ? 0.28 : p.shrinkTimer > 0 ? 0.54 : 1.0;
      root.scale.x = THREE.MathUtils.lerp(root.scale.x, targetXZ, 0.2);
      root.scale.z = THREE.MathUtils.lerp(root.scale.z, targetXZ, 0.2);
      root.scale.y = THREE.MathUtils.lerp(root.scale.y, targetY, 0.24);

      if (p.driftTier > 0 && p.isGrounded) {
        const sparkColor =
          p.driftTier === 1 ? 0x38bdf8 :
          p.driftTier === 2 ? 0xf97316 : 0xe879f9;
        (sparkLeft.material as THREE.MeshBasicMaterial).color.setHex(sparkColor);
        (sparkRight.material as THREE.MeshBasicMaterial).color.setHex(sparkColor);
        sparkLeft.visible = true;
        sparkRight.visible = true;
        const sc = 0.8 + p.driftTier * 0.32 + Math.sin(p.time * 42) * 0.22;
        sparkLeft.scale.setScalar(sc);
        sparkRight.scale.setScalar(sc);
        sparkLeft.rotation.y += p.dt * 14;
        sparkRight.rotation.y -= p.dt * 14;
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
