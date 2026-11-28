import * as THREE from 'three';
import { TrackSpline } from './TrackSpline';
import { TrackConfig } from '../data/tracks';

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
  startLights: THREE.MeshStandardMaterial[];
  lakitu: LakituRig;
  spawnSpilledCoins: (origin: THREE.Vector3, groundY: number, count: number) => void;
  updateVisuals: (time: number, dt: number) => void;
  dispose: () => void;
}

// ==================== PROCEDURAL PBR TEXTURES ====================

function createSkyTexture(topHex: string, bottomHex: string, theme: TrackConfig['id']): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.55, bottomHex);
  grad.addColorStop(0.85, theme === 'rainbow_road' ? '#1e1b4b' : bottomHex);
  grad.addColorStop(1, theme === 'bowsers_castle' ? '#9a3412' : bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (theme === 'rainbow_road') {
    const neb1 = ctx.createRadialGradient(280, 190, 20, 280, 190, 320);
    neb1.addColorStop(0, 'rgba(236, 72, 153, 0.32)');
    neb1.addColorStop(0.5, 'rgba(99, 102, 241, 0.16)');
    neb1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, 1024, 512);

    const neb2 = ctx.createRadialGradient(780, 210, 10, 780, 210, 280);
    neb2.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
    neb2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 950; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 470;
      const r = Math.random() * 1.7 + 0.4;
      ctx.fillStyle = i % 6 === 0 ? '#fde047' : i % 9 === 0 ? '#f472b6' : i % 13 === 0 ? '#38bdf8' : '#ffffff';
      ctx.globalAlpha = Math.random() * 0.7 + 0.3;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (theme === 'bowsers_castle') {
    const glow = ctx.createLinearGradient(0, 240, 0, 512);
    glow.addColorStop(0, 'rgba(234, 88, 12, 0)');
    glow.addColorStop(0.6, 'rgba(234, 88, 12, 0.38)');
    glow.addColorStop(1, 'rgba(251, 146, 60, 0.65)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 240, 1024, 272);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGrassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  // Soft stadium-mowed grass stripes + subtle grass blades + wildflowers
  const stripe = 128;
  for (let y = 0; y < 512; y += stripe) {
    for (let x = 0; x < 512; x += stripe) {
      ctx.fillStyle = (x / stripe + y / stripe) % 2 === 0 ? '#52c43a' : '#44b22f';
      ctx.fillRect(x, y, stripe, stripe);
    }
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(20,83,45,0.08)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 6);
  }
  // Cheerful Mario wildflowers
  const flowers = ['#fef08a', '#ffffff', '#f472b6', '#38bdf8'];
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = flowers[i % flowers.length];
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMarioHillTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#4ade80');
  grad.addColorStop(1, '#16a34a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Iconic Mario World vertical oval dark-green hill spots!
  ctx.fillStyle = 'rgba(21, 128, 61, 0.55)';
  for (let i = 0; i < 12; i++) {
    const x = (i * 47 + 22) % 256;
    const y = 60 + (i % 3) * 58;
    ctx.beginPath();
    ctx.ellipse(x, y, 12, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(0, 0, 512, 512);
  // Stylized tropical wave caustic bands
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const rx = 20 + Math.random() * 48;
    const ry = 8 + Math.random() * 14;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(186,230,253,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLavaTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 18 + Math.random() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.35, '#f97316');
    g.addColorStop(0.75, '#dc2626');
    g.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadTextures(config: TrackConfig): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bctx = bCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  if (config.id === 'rainbow_road') {
    const bands = ['#ff3b5c', '#ff8c24', '#ffe033', '#22e56b', '#2ec4ff', '#8b5cf6', '#f472b6'];
    const bandW = 1024 / bands.length;
    bands.forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.fillRect(idx * bandW, 0, bandW + 2, 1024);
    });
    // Glass prism lattice + diagonal shine + star sparkles
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 6;
    for (let y = 0; y < 1024; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      const s = 4 + (i % 5) * 2;
      ctx.fillRect(Math.random() * 960 + 32, Math.random() * 1024, s, s);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 26, 1024);
    ctx.fillRect(998, 0, 26, 1024);
  } else if (config.id === 'koopa_beach') {
    ctx.fillStyle = '#e7c582';
    ctx.fillRect(0, 0, 1024, 1024);
    // Warm beach sand texture + tire groove tracks + subtle seashells
    for (let i = 0; i < 1400; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 1024;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(166,112,48,0.14)';
      ctx.fillRect(x, y, 4, 4);
      if (i < 2200) {
        bctx.fillStyle = i % 2 === 0 ? '#969696' : '#6a6a6a';
        bctx.fillRect(x * 0.5, y * 0.5, 3, 3);
      }
    }
    // Packed racing groove lines
    ctx.fillStyle = 'rgba(180, 128, 64, 0.22)';
    ctx.fillRect(210, 0, 110, 1024);
    ctx.fillRect(704, 0, 110, 1024);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillRect(18, 0, 18, 1024);
    ctx.fillRect(988, 0, 18, 1024);
  } else if (config.id === 'bowsers_castle') {
    // Rich stone castle blocks with beveled mortar + glowing fiery runes/edges
    ctx.fillStyle = '#3b3647';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 6, 6);
    }
    ctx.strokeStyle = '#18151f';
    ctx.lineWidth = 10;
    bctx.strokeStyle = '#303030';
    bctx.lineWidth = 6;
    for (let row = 0; row < 8; row++) {
      const y = row * 128;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(0, y * 0.5);
      bctx.lineTo(512, y * 0.5);
      bctx.stroke();
      const offset = (row % 2) * 128;
      for (let x = offset; x < 1024; x += 256) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 128);
        ctx.stroke();
        bctx.beginPath();
        bctx.moveTo(x * 0.5, y * 0.5);
        bctx.lineTo(x * 0.5, (y + 128) * 0.5);
        bctx.stroke();
      }
    }
    // Glowing molten orange edge strips & metallic studs
    ctx.fillStyle = '#f97316';
    ctx.fillRect(16, 0, 24, 1024);
    ctx.fillRect(984, 0, 24, 1024);
    ctx.fillStyle = '#fb923c';
    for (let y = 40; y < 1024; y += 256) {
      ctx.fillRect(496, y, 32, 124);
    }
  } else {
    // High-detail Mario Circuit asphalt with mineral grain + dual racing-line tire wear!
    ctx.fillStyle = '#47505c';
    ctx.fillRect(0, 0, 1024, 1024);
    // Darker dual racing-line grooves
    const grooveL = ctx.createLinearGradient(160, 0, 380, 0);
    grooveL.addColorStop(0, 'rgba(15,23,42,0)');
    grooveL.addColorStop(0.5, 'rgba(15,23,42,0.18)');
    grooveL.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = grooveL;
    ctx.fillRect(160, 0, 220, 1024);

    const grooveR = ctx.createLinearGradient(644, 0, 864, 0);
    grooveR.addColorStop(0, 'rgba(15,23,42,0)');
    grooveR.addColorStop(0.5, 'rgba(15,23,42,0.18)');
    grooveR.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = grooveR;
    ctx.fillRect(644, 0, 220, 1024);

    // Asphalt mineral speckle + bump noise
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 1024;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(x, y, 4, 4);
      if (i < 900) {
        bctx.fillStyle = i % 2 === 0 ? '#9c9c9c' : '#646464';
        bctx.fillRect(x * 0.5, y * 0.5, 2, 2);
      }
    }
    // Crisp white road edges + glowing golden dashed center line
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(22, 0, 24, 1024);
    ctx.fillRect(978, 0, 24, 1024);
    ctx.fillStyle = '#fde047';
    for (let y = 40; y < 1024; y += 256) {
      ctx.fillRect(498, y, 28, 136);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  return { map, bump };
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
  // Subtle bevel shadow & highlight along curb edge
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 0, 14, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(114, 0, 14, 256);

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
    for (let x = 0; x < 512; x += 64) {
      ctx.fillRect(x, 0, 32, 36);
    }
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, 96, 512, 16);
  } else if (theme === 'koopa_beach') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(0, 0, 512, 34);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 92, 512, 22);
  } else if (theme === 'rainbow_road') {
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#fde047');
    grad.addColorStop(0.5, '#f472b6');
    grad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);
  } else {
    // Classic Mario Kart red/white/blue sponsor racing barrier!
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 256, 42);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(256, 0, 256, 42);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 104, 512, 24);
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1e293b';
    ctx.fillText('★ MIDLIFE GRAND PRIX ★', 256, 74);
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
  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#dc2626');
  grad.addColorStop(0.5, '#facc15');
  grad.addColorStop(1, '#2563eb');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  for (let x = 0; x < 1024; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? '#ffffff' : '#0f172a';
    ctx.fillRect(x, 0, 32, 28);
    ctx.fillRect(x, 228, 32, 28);
  }

  ctx.font = '900 92px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(title.toUpperCase(), 512, 132, 920);
  ctx.fillStyle = '#0f172a';
  ctx.fillText(title.toUpperCase(), 512, 132, 920);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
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

// ==================== GEOMETRY RIBBON BUILDERS ====================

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

// Continuous vertical 3D wall/barrier/deck-thickness ribbon along the spline!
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

function buildLakituRig(disposables: { dispose: () => void }[]): LakituRig {
  const group = new THREE.Group();

  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.22 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const blackMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 });
  disposables.push(cloudMat, shellMat, skinMat, blackMat, redMat);

  const puffGeo = new THREE.SphereGeometry(0.92, 14, 12);
  disposables.push(puffGeo);
  for (const [x, y, z, s] of [
    [0, 0, 0, 1.12],
    [-0.88, -0.05, 0.1, 0.82],
    [0.88, -0.05, 0.1, 0.82],
    [0, 0.14, -0.45, 0.82],
  ]) {
    const p = new THREE.Mesh(puffGeo, cloudMat);
    p.position.set(x, y, z);
    p.scale.setScalar(s);
    group.add(p);
  }

  const bodyGeo = new THREE.SphereGeometry(0.6, 12, 12);
  const headGeo = new THREE.SphereGeometry(0.52, 14, 12);
  const glassGeo = new THREE.TorusGeometry(0.18, 0.045, 8, 14);
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.06, 4.4, 8);
  const lineGeo = new THREE.CylinderGeometry(0.025, 0.025, 2.1, 6);
  const boxGeo = new THREE.BoxGeometry(0.76, 2.1, 0.76);
  const bulbGeo = new THREE.SphereGeometry(0.26, 12, 12);
  disposables.push(bodyGeo, headGeo, glassGeo, poleGeo, lineGeo, boxGeo, bulbGeo);

  const shell = new THREE.Mesh(bodyGeo, shellMat);
  shell.position.set(0, 0.75, -0.25);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 1.48, 0.15);
  const gL = new THREE.Mesh(glassGeo, blackMat);
  gL.position.set(-0.2, 1.54, 0.62);
  const gR = new THREE.Mesh(glassGeo, blackMat);
  gR.position.set(0.2, 1.54, 0.62);
  group.add(shell, head, gL, gR);

  const pole = new THREE.Mesh(poleGeo, redMat);
  pole.position.set(1.65, 2.1, 0.5);
  pole.rotation.z = -0.85;
  group.add(pole);

  const line = new THREE.Mesh(lineGeo, cloudMat);
  line.position.set(3.2, 2.1, 0.5);
  group.add(line);

  const signalHousing = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 }));
  signalHousing.position.set(3.2, 0.15, 0.5);
  group.add(signalHousing);

  const lights: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.15,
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

export function buildTrackScene(spline: TrackSpline, scene: THREE.Scene, envMap?: THREE.Texture): BuiltTrack {
  const config = spline.config;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // Sky dome
  const skyTex = createSkyTexture(config.skyTop, config.skyBottom, config.id);
  const skyGeo = new THREE.SphereGeometry(1050, 28, 18);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
  disposables.push(skyTex, skyGeo, skyMat);
  group.add(new THREE.Mesh(skyGeo, skyMat));

  scene.fog = new THREE.Fog(config.fogColor, config.fogNear, config.fogFar);

  // Volumetric 3D Fluffy Clouds + Glowing 3D Sun for daytime tracks!
  const driftingClouds: THREE.Group[] = [];
  if (config.id === 'mario_circuit' || config.id === 'koopa_beach') {
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb, fog: false });
    const sunHaloMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.28, fog: false });
    const sunGeo = new THREE.SphereGeometry(26, 20, 16);
    const haloGeo = new THREE.SphereGeometry(42, 20, 16);
    disposables.push(sunMat, sunHaloMat, sunGeo, haloGeo);
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    sunMesh.position.set(320, 290, -440);
    const haloMesh = new THREE.Mesh(haloGeo, sunHaloMat);
    haloMesh.position.copy(sunMesh.position);
    group.add(sunMesh, haloMesh);

    const cloudGeo = new THREE.SphereGeometry(1, 12, 10);
    const cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.55,
      fog: true,
    });
    disposables.push(cloudGeo, cloudMat);

    for (let i = 0; i < 20; i++) {
      const cGroup = new THREE.Group();
      const ang = (i / 20) * Math.PI * 2;
      const rad = 180 + (i % 4) * 115;
      cGroup.position.set(110 + Math.cos(ang) * rad, 88 + (i % 3) * 24, Math.sin(ang) * rad);
      const puffs: [number, number, number, number][] = [
        [0, 0, 0, 14],
        [-11, -2, 2, 10],
        [12, -1, -2, 11],
        [4, 5, 3, 9],
      ];
      for (const [px, py, pz, ps] of puffs) {
        const m = new THREE.Mesh(cloudGeo, cloudMat);
        m.position.set(px, py, pz);
        m.scale.set(ps * 1.25, ps * 0.72, ps * 0.9);
        cGroup.add(m);
      }
      group.add(cGroup);
      driftingClouds.push(cGroup);
    }
  }

  let lavaTex: THREE.CanvasTexture | null = null;
  let waterTex: THREE.CanvasTexture | null = null;

  // Ground / ocean / lava plane
  if (config.id === 'mario_circuit') {
    const grassTex = createGrassTexture();
    const groundGeo = new THREE.PlaneGeometry(2200, 2200);
    const groundMat = new THREE.MeshLambertMaterial({ map: grassTex });
    disposables.push(grassTex, groundGeo, groundMat);
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(110, -0.38, 0);
    ground.receiveShadow = true;
    group.add(ground);
  } else if (config.id === 'koopa_beach') {
    waterTex = createWaterTexture();
    const sandGeo = new THREE.CylinderGeometry(315, 340, 1.4, 40);
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xf4d380, roughness: 0.88 });
    const foamGeo = new THREE.RingGeometry(315, 346, 48);
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
    const seaGeo = new THREE.PlaneGeometry(2600, 2600);
    const seaMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      color: 0x06b6d4,
      roughness: 0.14,
      metalness: 0.12
    });
    disposables.push(waterTex, sandGeo, sandMat, foamGeo, foamMat, seaGeo, seaMat);

    const sand = new THREE.Mesh(sandGeo, sandMat);
    sand.position.set(110, -0.92, -15);
    sand.receiveShadow = true;
    group.add(sand);

    const foam = new THREE.Mesh(foamGeo, foamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(110, -0.95, -15);
    group.add(foam);

    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(110, -1.25, 0);
    group.add(sea);
  } else if (config.id === 'bowsers_castle') {
    lavaTex = createLavaTexture();
    const lavaGeo = new THREE.PlaneGeometry(2400, 2400);
    const lavaMat = new THREE.MeshStandardMaterial({
      map: lavaTex,
      emissive: 0xff4500,
      emissiveMap: lavaTex,
      emissiveIntensity: 1.35,
      roughness: 0.35,
    });
    disposables.push(lavaTex, lavaGeo, lavaMat);
    const lava = new THREE.Mesh(lavaGeo, lavaMat);
    lava.rotation.x = -Math.PI / 2;
    lava.position.set(110, -2.5, 0);
    group.add(lava);
  }

  // Main road ribbon with high-res PBR texture + bump relief!
  const { map: roadTex, bump: roadBump } = createRoadTextures(config);
  disposables.push(roadTex, roadBump);
  const roadGeo = buildRibbonGeometry(
    spline,
    (hw) => -hw,
    (hw) => hw,
    0.05,
    Math.round(spline.totalLength / 18),
  );
  const roadMat =
    config.id === 'rainbow_road'
      ? new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: 0.12,
          metalness: 0.25,
          emissive: 0x3b1768,
          emissiveMap: roadTex,
          emissiveIntensity: 0.62,
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: config.id === 'bowsers_castle' ? 0.58 : 0.78,
          metalness: config.id === 'bowsers_castle' ? 0.16 : 0.06,
        });
  disposables.push(roadGeo, roadMat);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // 3D Solid Road Deck Side-Thickness Skirt (so elevated roads/bridges have real thickness!)
  const deckWallMat = new THREE.MeshStandardMaterial({
    color:
      config.id === 'rainbow_road'
        ? 0xfde047
        : config.id === 'bowsers_castle'
          ? 0x1e293b
          : 0x64748b,
    emissive: config.id === 'rainbow_road' ? 0xfacc15 : 0x000000,
    emissiveIntensity: config.id === 'rainbow_road' ? 0.85 : 0,
    roughness: 0.5,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });
  const deckDrop = config.id === 'bowsers_castle' ? -4.5 : config.id === 'rainbow_road' ? -1.4 : -2.2;
  const leftDeckEdge = buildVerticalWallRibbon(spline, (hw) => -hw - 1.65, deckDrop, 0.14, 32, false);
  const rightDeckEdge = buildVerticalWallRibbon(spline, (hw) => hw + 1.65, deckDrop, 0.14, 32, false);
  disposables.push(deckWallMat, leftDeckEdge, rightDeckEdge);
  group.add(new THREE.Mesh(leftDeckEdge, deckWallMat), new THREE.Mesh(rightDeckEdge, deckWallMat));

  // Beveled Curbs on both edges
  const curbTex = createCurbTexture(config.curbA, config.curbB);
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.42 });
  const curbRepeat = Math.round(spline.totalLength / 6);
  const leftCurbGeo = buildRibbonGeometry(spline, (hw) => -hw - 1.7, (hw) => -hw, 0.13, curbRepeat);
  const rightCurbGeo = buildRibbonGeometry(spline, (hw) => hw, (hw) => hw + 1.7, 0.13, curbRepeat);
  disposables.push(curbTex, curbMat, leftCurbGeo, rightCurbGeo);
  const leftCurbMesh = new THREE.Mesh(leftCurbGeo, curbMat);
  const rightCurbMesh = new THREE.Mesh(rightCurbGeo, curbMat);
  leftCurbMesh.receiveShadow = true;
  rightCurbMesh.receiveShadow = true;
  group.add(leftCurbMesh, rightCurbMesh);

  // Off-road shoulder skirt (smooth slope from road to ground)
  if (config.id !== 'rainbow_road' && config.id !== 'bowsers_castle') {
    const skirtMat = new THREE.MeshLambertMaterial({ color: config.groundColor });
    const leftSkirt = buildRibbonGeometry(spline, (hw) => -hw - 22, (hw) => -hw - 1.6, -0.05, 12);
    const rightSkirt = buildRibbonGeometry(spline, (hw) => hw + 1.6, (hw) => hw + 22, -0.05, 12);
    disposables.push(skirtMat, leftSkirt, rightSkirt);
    const ls = new THREE.Mesh(leftSkirt, skirtMat);
    const rs = new THREE.Mesh(rightSkirt, skirtMat);
    ls.receiveShadow = true;
    rs.receiveShadow = true;
    group.add(ls, rs);
  }

  // Continuous Sleek 3D Racing Guardrails (instead of lonely disconnected pegs!)
  const railTex = createGuardRailTexture(config.id);
  const railMat = new THREE.MeshStandardMaterial({
    map: railTex,
    roughness: 0.35,
    metalness: config.id === 'rainbow_road' ? 0.5 : 0.25,
    emissive: config.id === 'rainbow_road' ? 0xf472b6 : 0x000000,
    emissiveIntensity: config.id === 'rainbow_road' ? 0.55 : 0,
    side: THREE.DoubleSide,
  });
  const railOffset = (hw: number) =>
    hw + (config.id === 'rainbow_road' ? 1.85 : config.id === 'bowsers_castle' ? 4.2 : config.offroadWidth * 0.54);
  const railHeight = config.id === 'bowsers_castle' ? 2.4 : 1.7;
  const railRepeats = Math.round(spline.totalLength / 26);
  const leftRailGeo = buildVerticalWallRibbon(spline, (hw) => -railOffset(hw), 0, railHeight, railRepeats, true, false);
  const rightRailGeo = buildVerticalWallRibbon(spline, (hw) => railOffset(hw), 0, railHeight, railRepeats, true, true);
  disposables.push(railTex, railMat, leftRailGeo, rightRailGeo);
  group.add(new THREE.Mesh(leftRailGeo, railMat), new THREE.Mesh(rightRailGeo, railMat));

  // Automatic Mario Kart Glowing Corner Chevron Signs (`>>>`) on sharp turns!
  const chevTex = createChevronSignTexture(config.id === 'rainbow_road');
  const chevGeo = new THREE.BoxGeometry(5.6, 2.6, 0.35);
  const chevMat = new THREE.MeshStandardMaterial({
    map: chevTex,
    emissiveMap: chevTex,
    emissive: config.id === 'rainbow_road' ? 0x38bdf8 : 0xfacc15,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.14, 3.2, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.25 });
  disposables.push(chevTex, chevGeo, chevMat, poleGeo, poleMat);

  for (let i = 10; i < spline.frames.length; i += 14) {
    const f = spline.frames[i];
    if (f.openEdge || Math.abs(f.curvature) < 0.13) continue;
    // Place sign on the OUTSIDE of the corner facing oncoming racers!
    const outsideSign = f.curvature > 0 ? -1 : 1;
    const dist = f.halfWidth + 4.4;
    const pos = f.position.clone().addScaledVector(f.right, outsideSign * dist);
    const signGroup = new THREE.Group();
    signGroup.position.set(pos.x, pos.y, pos.z);
    signGroup.rotation.y = Math.atan2(f.tangent.x, f.tangent.z) + (outsideSign > 0 ? -0.35 : 0.35);

    const board = new THREE.Mesh(chevGeo, chevMat);
    board.position.y = 3.2;
    if (f.curvature < 0) board.scale.x = -1; // Mirror arrows for left vs right turn!
    const p1 = new THREE.Mesh(poleGeo, poleMat);
    p1.position.set(-1.6, 1.5, 0);
    const p2 = new THREE.Mesh(poleGeo, poleMat);
    p2.position.set(1.6, 1.5, 0);
    signGroup.add(board, p1, p2);
    group.add(signGroup);
  }

  // Start/Finish Checkered Strip & Iconic Mario Kart Overhead Truss Gantry
  const startFrame = spline.frames[0];
  const startYaw = Math.atan2(startFrame.tangent.x, startFrame.tangent.z);
  const checkerTex = createCheckerTexture();
  const startLineGeo = new THREE.PlaneGeometry(startFrame.halfWidth * 2, 5.4);
  const startLineMat = new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.6 });
  disposables.push(checkerTex, startLineGeo, startLineMat);
  const startLine = new THREE.Mesh(startLineGeo, startLineMat);
  startLine.position.copy(startFrame.position).add(new THREE.Vector3(0, 0.14, 0));
  startLine.rotation.order = 'YXZ';
  startLine.rotation.y = startYaw;
  startLine.rotation.x = -Math.PI / 2;
  startLine.receiveShadow = true;
  group.add(startLine);

  const gantry = new THREE.Group();
  gantry.position.copy(startFrame.position);
  gantry.rotation.y = startYaw;

  const pillarGeo = new THREE.CylinderGeometry(0.8, 1.05, 14, 16);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: config.id === 'bowsers_castle' ? 0x475569 : 0xf8fafc,
    metalness: 0.45,
    roughness: 0.25
  });
  const capGeo = new THREE.SphereGeometry(1.15, 14, 12);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xe62429, roughness: 0.25 });
  disposables.push(pillarGeo, pillarMat, capGeo, capMat);

  for (const s of [-1, 1]) {
    const pil = new THREE.Mesh(pillarGeo, pillarMat);
    pil.position.set(s * (startFrame.halfWidth + 1.4), 7, 0);
    pil.castShadow = true;
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(s * (startFrame.halfWidth + 1.4), 14.3, 0);
    gantry.add(pil, cap);
  }

  const bannerTex = createBannerTexture(config.name);
  const bannerGeo = new THREE.BoxGeometry(startFrame.halfWidth * 2 + 4.0, 3.6, 1.3);
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.25 });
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
  const lakitu = buildLakituRig(disposables);
  group.add(lakitu.group);

  // Emissive Glowing Rainbow Boost Pads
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

  // Mario Kart Jump Trick Ramps
  const ramps: RampInstance[] = [];
  const rampMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x1e40af,
    emissiveIntensity: 0.35,
    roughness: 0.25
  });
  disposables.push(rampMat);

  for (const rDef of config.ramps) {
    const frame = spline.getFrameAtT(rDef.t);
    const lat = rDef.lateral * frame.halfWidth;
    const pos = frame.position.clone().addScaledVector(frame.right, lat);

    const rampGroup = new THREE.Group();
    rampGroup.position.copy(pos);
    rampGroup.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z);

    const wedgeGeo = new THREE.BoxGeometry(7.8, 0.7, 8.0);
    const topGeo = new THREE.PlaneGeometry(7.0, 7.4);
    disposables.push(wedgeGeo, topGeo);
    const wedge = new THREE.Mesh(wedgeGeo, rampMat);
    wedge.position.set(0, 0.72, 0);
    wedge.rotation.x = -0.22;
    wedge.castShadow = true;
    rampGroup.add(wedge);

    const topStrip = new THREE.Mesh(topGeo, boostMat);
    topStrip.position.set(0, 1.12, 0);
    topStrip.rotation.x = -Math.PI / 2 - 0.22;
    rampGroup.add(topStrip);

    group.add(rampGroup);
    ramps.push({ t: rDef.t, lateral: lat, position: pos, radius: 4.9 });
  }

  // Slamming Stone Thwomp Hazards (Bowser's Castle!)
  const thwomps: ThwompInstance[] = [];
  if (config.thwomps && config.thwomps.length > 0) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.75, metalness: 0.2 });
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.75 });
    const mouthMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const bodyGeo = new THREE.BoxGeometry(4.5, 5.3, 3.1);
    const spikeGeo = new THREE.ConeGeometry(0.62, 1.4, 6);
    const eyeGeo = new THREE.BoxGeometry(0.95, 0.58, 0.25);
    const browGeo = new THREE.BoxGeometry(1.15, 0.26, 0.32);
    const mouthGeo = new THREE.BoxGeometry(2.3, 0.78, 0.22);
    disposables.push(stoneMat, spikeMat, mouthMat, bodyGeo, spikeGeo, eyeGeo, browGeo, mouthGeo);

    for (const td of config.thwomps) {
      const frame = spline.getFrameAtT(td.t);
      const basePos = frame.position.clone().addScaledVector(frame.right, td.lateral * frame.halfWidth);
      const tGroup = new THREE.Group();
      tGroup.position.set(basePos.x, basePos.y + 8.5, basePos.z);
      tGroup.rotation.y = Math.atan2(frame.tangent.x, frame.tangent.z) + Math.PI;

      const body = new THREE.Mesh(bodyGeo, stoneMat);
      
      tGroup.add(body);

      for (const sx of [-2.45, 2.45]) {
        for (const sy of [-1.6, 0, 1.6]) {
          const sp = new THREE.Mesh(spikeGeo, spikeMat);
          sp.position.set(sx, sy, 0);
          sp.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
          tGroup.add(sp);
        }
      }
      for (const sx of [-1.4, 0, 1.4]) {
        const spTop = new THREE.Mesh(spikeGeo, spikeMat);
        spTop.position.set(sx, 2.95, 0);
        tGroup.add(spTop);
      }

      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
      disposables.push(eyeMat);
      for (const zSign of [1, -1]) {
        const eL = new THREE.Mesh(eyeGeo, eyeMat);
        eL.position.set(-0.95, 0.7, zSign * 1.56);
        const eR = new THREE.Mesh(eyeGeo, eyeMat);
        eR.position.set(0.95, 0.7, zSign * 1.56);
        const bL = new THREE.Mesh(browGeo, mouthMat);
        bL.position.set(-0.95, 1.18, zSign * 1.58);
        bL.rotation.z = -0.35 * zSign;
        const bR = new THREE.Mesh(browGeo, mouthMat);
        bR.position.set(0.95, 1.18, zSign * 1.58);
        bR.rotation.z = 0.35 * zSign;
        const mouth = new THREE.Mesh(mouthGeo, mouthMat);
        mouth.position.set(0, -1.0, zSign * 1.56);
        tGroup.add(eL, eR, bL, bR, mouth);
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

  // Gleaming Gold Mario Coins (reflecting environment map!)
  const coins: CoinInstance[] = [];
  const coinGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.24, 20);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    metalness: 0.92,
    roughness: 0.14,
    envMap: envMap ?? null,
    envMapIntensity: 1.3,
  });
  disposables.push(coinGeo, coinMat);

  let coinId = 0;
  for (const line of config.coinLines) {
    for (let k = 0; k < line.count; k++) {
      const t = (line.tStart + k * 0.0085) % 1;
      const frame = spline.getFrameAtT(t);
      const pos = frame.position.clone().addScaledVector(frame.right, line.lateral * frame.halfWidth);
      pos.y += 1.25;
      const mesh = new THREE.Mesh(coinGeo, coinMat);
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
      const mesh = new THREE.Mesh(coinGeo, coinMat);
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

  // Track-specific High-Craft 3D Scenery
  const animatedProps: THREE.Object3D[] = [];
  const fireProps: THREE.Object3D[] = [];
  buildTrackScenery(spline, group, disposables, animatedProps, fireProps, envMap);

  scene.add(group);

  return {
    group,
    boostPads,
    ramps,
    coins,
    thwomps,
    startLights,
    lakitu,
    spawnSpilledCoins,
    updateVisuals: (time: number, dt: number) => {
      boostTex.offset.y = -(time * 2.5) % 1;
      if (config.id === 'rainbow_road') {
        roadTex.offset.y = -(time * 0.25) % 1;
      }
      if (lavaTex) {
        lavaTex.offset.x = (time * 0.035) % 1;
        lavaTex.offset.y = Math.sin(time * 0.4) * 0.06;
      }
      if (waterTex) {
        waterTex.offset.x = (time * 0.015) % 1;
        waterTex.offset.y = (time * 0.01) % 1;
      }

      // Gently drift 3D clouds across the sky
      for (let i = 0; i < driftingClouds.length; i++) {
        driftingClouds[i].position.x += dt * (1.2 + (i % 3) * 0.45);
        if (driftingClouds[i].position.x > 640) driftingClouds[i].position.x = -420;
      }

      // Update coins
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

      // Animate Thwomps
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

      for (const p of animatedProps) {
        p.rotation.z += dt * 0.55;
      }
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

// ==================== HIGH-CRAFT SCENERY BUILDERS ====================

function buildTrackScenery(
  spline: TrackSpline,
  group: THREE.Group,
  disposables: { dispose: () => void }[],
  animatedProps: THREE.Object3D[],
  fireProps: THREE.Object3D[],
  envMap?: THREE.Texture,
) {
  const theme = spline.config.id;
  const frames = spline.frames;

  if (theme === 'mario_circuit') {
    // 1. Iconic Mario-World Rolling Spotted Green Dome Hills around the horizon!
    const hillTex = createMarioHillTexture();
    const hillMat = new THREE.MeshLambertMaterial({ map: hillTex });
    const hillGeo = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
    disposables.push(hillTex, hillMat, hillGeo);

    const hillDefs: [number, number, number, number][] = [
      [-180, -240, 75, 58],
      [60, -420, 95, 78],
      [330, -340, 82, 65],
      [440, -60, 105, 86],
      [410, 230, 88, 70],
      [210, 410, 98, 76],
      [-90, 360, 84, 62],
      [-230, 70, 92, 72],
      [115, 115, 36, 26], // Cheerful rolling infield knoll!
    ];
    for (const [hx, hz, hr, hh] of hillDefs) {
      const h = new THREE.Mesh(hillGeo, hillMat);
      h.position.set(hx, -1, hz);
      h.scale.set(hr, hh, hr);
      group.add(h);
    }

    // 2. Glossy Specular Green Warp Pipes + Piranha Plants + ?-Blocks + Multi-Canopy Trees
    const pipeMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.18,
      metalness: 0.25,
      envMap: envMap ?? null,
      envMapIntensity: 1.1,
    });
    const pipeHoleMat = new THREE.MeshBasicMaterial({ color: 0x052e16 });
    const pipeBodyGeo = new THREE.CylinderGeometry(2.15, 2.15, 6.4, 20);
    const pipeRimGeo = new THREE.CylinderGeometry(2.6, 2.6, 1.55, 20);
    const pipeHoleGeo = new THREE.CircleGeometry(1.92, 18);
    pipeHoleGeo.rotateX(-Math.PI / 2);

    const piranhaMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    const piranhaHeadGeo = new THREE.SphereGeometry(1.45, 14, 12);
    const qTex = createQBlockTexture();
    const qGeo = new THREE.BoxGeometry(2.7, 2.7, 2.7);
    const qMat = new THREE.MeshStandardMaterial({ map: qTex, roughness: 0.25, metalness: 0.25 });

    const treeTrunkGeo = new THREE.CylinderGeometry(0.65, 1.05, 5.2, 10);
    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const leafGeo = new THREE.SphereGeometry(2.6, 12, 10);
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 });

    const tentCapGeo = new THREE.SphereGeometry(5.8, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const tentStemGeo = new THREE.CylinderGeometry(3.2, 3.7, 5.2, 16);
    const tentCapRed = new THREE.MeshStandardMaterial({ color: 0xe62429, roughness: 0.28 });
    const tentCapBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.28 });
    const tentStemMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });

    disposables.push(
      pipeMat, pipeHoleMat, pipeBodyGeo, pipeRimGeo, pipeHoleGeo,
      piranhaMat, whiteMat, piranhaHeadGeo, qTex, qGeo, qMat,
      treeTrunkGeo, treeTrunkMat, leafGeo, leafMat1, leafMat2,
      tentCapGeo, tentStemGeo, tentCapRed, tentCapBlue, tentStemMat,
    );

    // 3. Detailed Peach's Castle Landmark!
    const castle = new THREE.Group();
    castle.position.set(112, 0, -34);
    const castleWallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const castleRoofMat = new THREE.MeshStandardMaterial({ color: 0xe62429, roughness: 0.28 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.16 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      roughness: 0.1,
    });
    disposables.push(castleWallMat, castleRoofMat, goldMat, glassMat);

    const keep = new THREE.Mesh(new THREE.BoxGeometry(36, 24, 28), castleWallMat);
    keep.position.y = 12;
    
    castle.add(keep);
    const upperKeep = new THREE.Mesh(new THREE.BoxGeometry(24, 14, 20), castleWallMat);
    upperKeep.position.y = 28;
    castle.add(upperKeep);
    const centralTower = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.4, 46, 18), castleWallMat);
    centralTower.position.y = 23;
    const centralSpire = new THREE.Mesh(new THREE.ConeGeometry(8.8, 19, 18), castleRoofMat);
    centralSpire.position.y = 55;
    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(2.8, 0), goldMat);
    crown.position.y = 66;
    const windowDisc = new THREE.Mesh(new THREE.CircleGeometry(4.8, 20), glassMat);
    windowDisc.position.set(0, 22, 14.3);
    const windowRim = new THREE.Mesh(new THREE.TorusGeometry(4.9, 0.55, 8, 24), goldMat);
    windowRim.position.set(0, 22, 14.3);
    castle.add(centralTower, centralSpire, crown, windowDisc, windowRim);

    for (const [tx, tz] of [[-18, 14], [18, 14], [-18, -14], [18, -14]]) {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.9, 34, 16), castleWallMat);
      tw.position.set(tx, 17, tz);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(5.9, 13, 16), castleRoofMat);
      sp.position.set(tx, 40, tz);
      castle.add(tw, sp);
    }
    group.add(castle);

    // 4. Open-Tiered Bright Mario Grandstands with Colorful Spectators & Pennants!
    const standCanvas = document.createElement('canvas');
    standCanvas.width = 256;
    standCanvas.height = 128;
    const sctx = standCanvas.getContext('2d')!;
    sctx.fillStyle = '#f1f5f9';
    sctx.fillRect(0, 0, 256, 128);
    const crowdColors = ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#ec4899', '#f97316'];
    for (let row = 0; row < 5; row++) {
      const y = 14 + row * 22;
      sctx.fillStyle = '#cbd5e1';
      sctx.fillRect(0, y + 12, 256, 5);
      for (let x = 10; x < 248; x += 14) {
        sctx.fillStyle = crowdColors[(x + row * 7) % crowdColors.length];
        sctx.beginPath();
        sctx.arc(x, y + 5, 5.2, 0, Math.PI * 2);
        sctx.fill();
      }
    }
    const standTex = new THREE.CanvasTexture(standCanvas);
    standTex.colorSpace = THREE.SRGBColorSpace;
    const standMat = new THREE.MeshStandardMaterial({ map: standTex, roughness: 0.7 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
    disposables.push(standTex, standMat, concreteMat);

    const startF = frames[0];
    const startYaw = Math.atan2(startF.tangent.x, startF.tangent.z);
    for (const side of [-1, 1]) {
      const stand = new THREE.Group();
      const sp = startF.position.clone().addScaledVector(startF.right, side * (startF.halfWidth + 24));
      stand.position.set(sp.x, sp.y, sp.z);
      stand.rotation.y = startYaw;

      // Stepped stadium tiers
      for (let tier = 0; tier < 3; tier++) {
        const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3.2 + tier * 2.6, 38), standMat);
        stepMesh.position.set(side * (tier * 2.8 - 2.8), (3.2 + tier * 2.6) * 0.5, 0);
        
        stand.add(stepMesh);
      }
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 1.0, 40),
        side > 0 ? tentCapRed : tentCapBlue,
      );
      roof.position.set(side * 0.5, 11.4, 0);
      roof.rotation.z = side * 0.14;
      stand.add(roof);
      group.add(stand);
    }

    // 5. Roadside Scenery Props (Pipes, Mushroom Tents, ?-Blocks, Multi-Canopy Trees)
    for (let i = 10; i < frames.length; i += 14) {
      const f = frames[i];
      for (const side of [-1, 1]) {
        const dist = f.halfWidth + 16 + ((i * 5) % 12);
        const pos = f.position.clone().addScaledVector(f.right, side * dist);
        const proj = spline.project(pos);
        if (Math.abs(proj.lateral) < proj.frame.halfWidth + 8) continue;

        const kind = (i + (side > 0 ? 1 : 0)) % 4;
        if (kind === 0) {
          const pipe = new THREE.Group();
          pipe.position.set(pos.x, pos.y, pos.z);
          const body = new THREE.Mesh(pipeBodyGeo, pipeMat);
          body.position.y = 3.2;
          
          const rim = new THREE.Mesh(pipeRimGeo, pipeMat);
          rim.position.y = 6.4;
          
          const hole = new THREE.Mesh(pipeHoleGeo, pipeHoleMat);
          hole.position.y = 7.2;
          pipe.add(body, rim, hole);
          if (i % 28 === 10) {
            const pHead = new THREE.Mesh(piranhaHeadGeo, piranhaMat);
            pHead.position.y = 8.6;
            const lip = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.25, 10, 14), whiteMat);
            lip.position.set(0, 8.9, 0.9);
            pipe.add(pHead, lip);
          }
          group.add(pipe);
        } else if (kind === 1) {
          const tent = new THREE.Group();
          tent.position.set(pos.x, pos.y, pos.z);
          const stem = new THREE.Mesh(tentStemGeo, tentStemMat);
          stem.position.y = 2.6;
          const cap = new THREE.Mesh(tentCapGeo, i % 2 === 0 ? tentCapRed : tentCapBlue);
          cap.position.y = 5.4;
          
          // Iconic white mushroom spots!
          for (let sIdx = 0; sIdx < 4; sIdx++) {
            const ang = (sIdx / 4) * Math.PI * 2 + 0.4;
            const spot = new THREE.Mesh(new THREE.SphereGeometry(1.25, 10, 8), whiteMat);
            spot.position.set(Math.cos(ang) * 4.4, 7.6, Math.sin(ang) * 4.4);
            tent.add(spot);
          }
          tent.add(stem, cap);
          group.add(tent);
        } else if (kind === 2) {
          for (let b = -1; b <= 1; b++) {
            const qb = new THREE.Mesh(qGeo, qMat);
            qb.position.set(pos.x + b * 2.9, pos.y + 6.6, pos.z);
            
            group.add(qb);
          }
        } else {
          // Multi-Canopy Lush 3D Tree!
          const tree = new THREE.Group();
          tree.position.set(pos.x, pos.y, pos.z);
          const trunk = new THREE.Mesh(treeTrunkGeo, treeTrunkMat);
          trunk.position.y = 2.6;
          
          const c1 = new THREE.Mesh(leafGeo, leafMat1);
          c1.position.set(0, 6.2, 0);
          c1.scale.set(1.2, 1.0, 1.2);
          
          const c2 = new THREE.Mesh(leafGeo, leafMat2);
          c2.position.set(1.4, 7.6, 0.8);
          c2.scale.set(0.85, 0.85, 0.85);
          const c3 = new THREE.Mesh(leafGeo, leafMat2);
          c3.position.set(-1.3, 7.4, -0.7);
          c3.scale.set(0.8, 0.8, 0.8);
          const c4 = new THREE.Mesh(leafGeo, leafMat1);
          c4.position.set(0, 8.9, 0);
          c4.scale.set(0.7, 0.72, 0.7);
          tree.add(trunk, c1, c2, c3, c4);
          group.add(tree);
        }
      }
    }
  } else if (theme === 'koopa_beach') {
    // 1. Sculpted Giant Koopa Shell Rock Monument + Lighthouse!
    const shellRock = new THREE.Group();
    shellRock.position.set(112, 0, -45);
    const rockGreen = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });
    const rockCream = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
    const rockHole = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    disposables.push(rockGreen, rockCream, rockHole);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(35, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      rockGreen,
    );
    dome.scale.set(1.15, 0.92, 1.35);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(36.5, 5.5, 12, 26), rockCream);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.12, 1.32, 1);
    rim.position.y = 4;
    const cave = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 6, 16), rockHole);
    cave.rotation.x = Math.PI / 2;
    cave.position.set(0, 6, 44);
    shellRock.add(dome, rim, cave);
    group.add(shellRock);

    // Striped Red/White Beach Lighthouse!
    const lh = new THREE.Group();
    lh.position.set(-140, 0, -140);
    const lhWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    const lhRed = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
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
    const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 5, 14), lhRed);
    lhRoof.position.y = 52.5;
    lh.add(lantern, lhRoof);
    group.add(lh);

    // 2. Curved Multi-Segment Tropical Palm Trees + Coconuts + Striped Umbrellas
    const segGeo = new THREE.CylinderGeometry(0.42, 0.55, 2.6, 10);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.85 });
    const frondGeo = new THREE.BoxGeometry(5.8, 0.22, 1.45);
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 });
    const cocoGeo = new THREE.SphereGeometry(0.42, 8, 8);
    const cocoMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.7 });
    const umbGeo = new THREE.ConeGeometry(3.9, 1.7, 12);
    const umbPoleGeo = new THREE.CylinderGeometry(0.14, 0.14, 3.6, 8);
    const umbColors = [0xef4444, 0x3b82f6, 0xfacc15, 0xec4899];
    disposables.push(segGeo, trunkMat, frondGeo, frondMat, cocoGeo, cocoMat, umbGeo, umbPoleGeo);

    for (let i = 8; i < frames.length; i += 13) {
      const f = frames[i];
      for (const side of [-1, 1]) {
        const dist = f.halfWidth + 14 + ((i * 5) % 14);
        const pos = f.position.clone().addScaledVector(f.right, side * dist);
        const proj = spline.project(pos);
        if (Math.abs(proj.lateral) < proj.frame.halfWidth + 8) continue;

        if (i % 2 === 0) {
          const palm = new THREE.Group();
          palm.position.set(pos.x, pos.y, pos.z);
          for (let seg = 0; seg < 5; seg++) {
            const tMesh = new THREE.Mesh(segGeo, trunkMat);
            tMesh.position.set(-side * seg * 0.28, 1.3 + seg * 2.3, 0);
            tMesh.rotation.z = side * (0.06 + seg * 0.04);
            tMesh.scale.setScalar(1 - seg * 0.08);
            
            palm.add(tMesh);
          }
          const topX = -side * 1.3;
          const topY = 12.0;
          for (let c = 0; c < 3; c++) {
            const co = new THREE.Mesh(cocoGeo, cocoMat);
            const ang = (c / 3) * Math.PI * 2;
            co.position.set(topX + Math.cos(ang) * 0.55, topY - 0.5, Math.sin(ang) * 0.55);
            palm.add(co);
          }
          for (let fr = 0; fr < 6; fr++) {
            const frond = new THREE.Mesh(frondGeo, frondMat);
            const ang = (fr / 6) * Math.PI * 2;
            frond.position.set(topX + Math.cos(ang) * 2.4, topY, Math.sin(ang) * 2.4);
            frond.rotation.y = -ang;
            frond.rotation.z = -0.32;
            palm.add(frond);
          }
          group.add(palm);
        } else {
          const uMat = new THREE.MeshStandardMaterial({
            color: umbColors[i % umbColors.length],
            roughness: 0.4
          });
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
    // 1. Towering Volcanic Peaks ringing the Lava Horizon!
    const peakMat = new THREE.MeshStandardMaterial({ color: 0x27191d, roughness: 0.92 });
    const peakGeo = new THREE.ConeGeometry(85, 130, 7);
    disposables.push(peakMat, peakGeo);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const pk = new THREE.Mesh(peakGeo, peakMat);
      pk.position.set(110 + Math.cos(a) * 430, 48, Math.sin(a) * 430);
      pk.scale.set(1 + (i % 3) * 0.35, 0.8 + (i % 2) * 0.45, 1);
      group.add(pk);
    }

    // 2. Fortress Columns with Multi-Layer Flickering Fire Braziers + Central Bowser Spire!
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.18 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.25 });
    const fireMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const fireCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const pillarGeo = new THREE.BoxGeometry(4.6, 22, 4.6);
    const capGeo = new THREE.BoxGeometry(5.6, 1.6, 5.6);
    const bowlGeo = new THREE.CylinderGeometry(2.8, 1.5, 1.8, 10);
    const flameGeo = new THREE.ConeGeometry(2.2, 5.8, 8);
    const coreGeo = new THREE.ConeGeometry(1.15, 3.6, 8);
    disposables.push(stoneMat, darkStoneMat, fireMat, fireCoreMat, pillarGeo, capGeo, bowlGeo, flameGeo, coreGeo);

    const fortress = new THREE.Group();
    fortress.position.set(110, -2, 10);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(26, 36, 50, 10), darkStoneMat);
    base.position.y = 25;
    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(26, 3.2, 10, 16), stoneMat);
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.y = 50;
    const megaFlame = new THREE.Mesh(new THREE.ConeGeometry(15, 32, 10), fireMat);
    megaFlame.position.y = 61;
    const megaCore = new THREE.Mesh(new THREE.ConeGeometry(8, 22, 8), fireCoreMat);
    megaCore.position.y = 57;
    fortress.add(base, crownRing, megaFlame, megaCore);
    fireProps.push(megaFlame, megaCore);
    group.add(fortress);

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
        brazier.add(pil, cap, bowl, flame, core);
        fireProps.push(flame, core);
        group.add(brazier);
      }
    }
  } else if (theme === 'rainbow_road') {
    // Giant Glowing Rainbow Arch Rings, Starman Gems & Ringed Saturn Planet!
    const ringColors = [0xff3b5c, 0xfacc15, 0x22e56b, 0x38bdf8, 0xa855f7, 0xf472b6];
    const ringGeo = new THREE.TorusGeometry(19.5, 0.9, 12, 40);
    const starGeo = new THREE.OctahedronGeometry(3.8, 0);
    const planetGeo = new THREE.SphereGeometry(20, 24, 18);
    const planetRingGeo = new THREE.TorusGeometry(31, 2.5, 10, 36);
    disposables.push(ringGeo, starGeo, planetGeo, planetRingGeo);

    const planetMat = new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      emissive: 0x5b21b6,
      emissiveIntensity: 0.65,
      roughness: 0.3
    });
    const pRingMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    disposables.push(planetMat, pRingMat);
    const planet = new THREE.Group();
    planet.position.set(125, 46, -12);
    planet.add(new THREE.Mesh(planetGeo, planetMat));
    const pRing = new THREE.Mesh(planetRingGeo, pRingMat);
    pRing.rotation.x = 1.25;
    pRing.rotation.y = 0.4;
    planet.add(pRing);
    group.add(planet);

    for (let i = 18; i < frames.length; i += 38) {
      const f = frames[i];
      const rMat = new THREE.MeshBasicMaterial({ color: ringColors[(i / 4) % ringColors.length | 0] });
      disposables.push(rMat);
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.position.copy(f.position).add(new THREE.Vector3(0, 6.8, 0));
      ring.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
      group.add(ring);
      animatedProps.push(ring);
    }

    for (let i = 0; i < 60; i++) {
      const f = frames[(i * 8) % frames.length];
      const sMat = new THREE.MeshBasicMaterial({ color: ringColors[i % ringColors.length] });
      disposables.push(sMat);
      const star = new THREE.Mesh(starGeo, sMat);
      const side = i % 2 === 0 ? 1 : -1;
      const dist = f.halfWidth + 28 + (i % 5) * 14;
      const pos = f.position.clone().addScaledVector(f.right, side * dist);
      star.position.set(pos.x, pos.y + ((i % 7) - 3) * 8, pos.z);
      group.add(star);
      animatedProps.push(star);
    }
  }
}
