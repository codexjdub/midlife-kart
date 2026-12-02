import * as THREE from 'three';
import { RacerConfig } from '../data/racers';
import { markShared } from '../utils/dispose';

// =====================================================================================
//  MIDLIFE KART v2.0 — Sculpted parametric kart bodywork
//  Smooth superellipse cross-sections lofted along the kart → genuinely curvy MK8 shapes.
// =====================================================================================

export interface Station {
  z: number;
  w: number; // half width
  yb: number; // bottom
  yt: number; // top
  n: number; // superellipse exponent (2 = ellipse, higher = boxier)
  x?: number; // lateral centre offset
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function sampleStations(st: Station[], steps: number): Station[] {
  const out: Station[] = [];
  const keys: (keyof Station)[] = ['z', 'w', 'yb', 'yt', 'n', 'x'];
  for (let i = 0; i < st.length - 1; i++) {
    const p0 = st[Math.max(0, i - 1)];
    const p1 = st[i];
    const p2 = st[i + 1];
    const p3 = st[Math.min(st.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const o: Partial<Station> = {};
      for (const k of keys) {
        (o as Record<string, number>)[k] = catmull((p0[k] as number) ?? 0, (p1[k] as number) ?? 0, (p2[k] as number) ?? 0, (p3[k] as number) ?? 0, t);
      }
      out.push(o as Station);
    }
  }
  out.push({ ...st[st.length - 1], x: st[st.length - 1].x ?? 0 });
  return out;
}

/**
 * Lofts superellipse cross-sections along +Z. UV: u = around (0.5 = top centre, 0.25 = +X side),
 * v = along length (0 = tail, 1 = nose). Both ends are capped.
 */
export function loftBody(stations: Station[], steps = 6, radial = 40): THREE.BufferGeometry {
  const st = sampleStations(stations, steps);
  const zMin = st[0].z;
  const zMax = st[st.length - 1].z;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < st.length; i++) {
    const s = st[i];
    const yc = (s.yb + s.yt) / 2;
    const hh = Math.max(0.001, (s.yt - s.yb) / 2);
    const e = 2 / Math.max(1.2, s.n);
    for (let j = 0; j <= radial; j++) {
      const th = -Math.PI / 2 + (j / radial) * Math.PI * 2;
      const c = Math.cos(th);
      const sn = Math.sin(th);
      const x = (s.x ?? 0) + Math.sign(c) * Math.pow(Math.abs(c), e) * Math.max(0.001, s.w);
      const y = yc + Math.sign(sn) * Math.pow(Math.abs(sn), e) * hh;
      pos.push(x, y, s.z);
      uv.push(j / radial, (s.z - zMin) / (zMax - zMin));
    }
  }
  const ring = radial + 1;
  for (let i = 0; i < st.length - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * ring + j;
      const b = a + ring;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  // Caps
  for (const [ri, flip] of [[0, true], [st.length - 1, false]] as [number, boolean][]) {
    const s = st[ri];
    const ci = pos.length / 3;
    pos.push(s.x ?? 0, (s.yb + s.yt) / 2, s.z);
    uv.push(0.5, ri === 0 ? 0 : 1);
    for (let j = 0; j < radial; j++) {
      const a = ri * ring + j;
      if (flip) idx.push(ci, a + 1, a);
      else idx.push(ci, a, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Weld seam normals (j = 0 and j = radial share positions)
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  for (let i = 0; i < st.length; i++) {
    const a = i * ring;
    const b = a + radial;
    v.fromBufferAttribute(nrm, a).add(v2.fromBufferAttribute(nrm, b)).normalize();
    nrm.setXYZ(a, v.x, v.y, v.z);
    nrm.setXYZ(b, v.x, v.y, v.z);
  }
  return geo;
}

// Main monocoque: low nose, raised cowl over the driver's knees, dipped cockpit, engine hump
export const MAIN_BODY: Station[] = [
  { z: -1.72, w: 0.5, yb: 0.42, yt: 0.8, n: 3 },
  { z: -1.6, w: 0.74, yb: 0.32, yt: 1.0, n: 3.4 },
  { z: -1.25, w: 0.8, yb: 0.27, yt: 1.08, n: 3.6 },
  { z: -0.85, w: 0.8, yb: 0.25, yt: 0.86, n: 3.8 },
  { z: -0.4, w: 0.78, yb: 0.23, yt: 0.66, n: 3.8 },
  { z: 0.15, w: 0.75, yb: 0.23, yt: 0.7, n: 3.6 },
  { z: 0.62, w: 0.7, yb: 0.24, yt: 0.98, n: 3.2 },
  { z: 1.05, w: 0.64, yb: 0.25, yt: 0.92, n: 3.0 },
  { z: 1.55, w: 0.54, yb: 0.27, yt: 0.72, n: 2.7 },
  { z: 1.95, w: 0.4, yb: 0.3, yt: 0.55, n: 2.5 },
  { z: 2.16, w: 0.2, yb: 0.34, yt: 0.46, n: 2.3 },
  { z: 2.22, w: 0.04, yb: 0.38, yt: 0.42, n: 2.2 },
];

export const SIDE_POD = (side: number): Station[] => [
  { z: -1.18, w: 0.08, yb: 0.3, yt: 0.42, n: 2.4, x: side * 0.86 },
  { z: -1.0, w: 0.2, yb: 0.22, yt: 0.6, n: 3, x: side * 0.92 },
  { z: -0.3, w: 0.24, yb: 0.2, yt: 0.62, n: 3.2, x: side * 0.95 },
  { z: 0.3, w: 0.22, yb: 0.21, yt: 0.56, n: 3, x: side * 0.93 },
  { z: 0.66, w: 0.12, yb: 0.27, yt: 0.44, n: 2.6, x: side * 0.88 },
  { z: 0.74, w: 0.02, yb: 0.34, yt: 0.38, n: 2.2, x: side * 0.86 },
];

export const FRONT_WING: Station[] = [
  { z: 1.82, w: 1.0, yb: 0.2, yt: 0.24, n: 4 },
  { z: 1.95, w: 1.2, yb: 0.17, yt: 0.33, n: 4.5 },
  { z: 2.2, w: 1.24, yb: 0.17, yt: 0.29, n: 4.5 },
  { z: 2.36, w: 1.1, yb: 0.2, yt: 0.24, n: 4 },
  { z: 2.4, w: 0.9, yb: 0.21, yt: 0.23, n: 3 },
];

export function adjustPaint(hex: number): THREE.Color {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  if (hsl.s > 0.25 && hsl.l > 0.32) c.setHSL(hsl.h, Math.min(1, hsl.s * 1.18), hsl.l * 0.74);
  return c;
}

const PLATE_TEXT: Record<string, string> = {
  barb: 'HOA PRES',
  gary: 'LAWN KNG',
  brenda: 'COFFEE',
  rick: 'BBQ BOSS',
  linda: 'COUPONS',
  vern: 'MIDLIFE',
  debra: 'ZUMBA',
  carl: 'SPRDSHT',
};

export function plateText(id: string) {
  return PLATE_TEXT[id] ?? 'MK 8';
}

/**
 * Paints the livery directly into the body's loft UV space: racing stripes over the top, sponsor
 * lettering & number roundels on the flanks, character-specific art (flames, leopard, checkers…).
 */
const liveryTexCache = new Map<string, THREE.CanvasTexture>();

export function createLiveryTexture(racer: RacerConfig, racerNum: number): THREE.CanvasTexture {
  const cacheKey = `${racer.id}:${racerNum}`;
  const cached = liveryTexCache.get(cacheKey);
  if (cached) return cached;
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W / 2;
  c.height = H / 2;
  const ctx = c.getContext('2d')!;
  ctx.scale(0.5, 0.5);
  const base = adjustPaint(racer.kartHex);
  const acc = adjustPaint(racer.accentHex);
  const baseCss = '#' + base.getHexString();
  const accCss = '#' + acc.getHexString();
  const darker = '#' + base.clone().multiplyScalar(0.6).getHexString();
  const lighter = '#' + base.clone().lerp(new THREE.Color(0xffffff), 0.25).getHexString();

  // u → x (0.5 = top centre, 0.25 = +X flank, 0.75 = -X flank, 0/1 = belly); v → y (nose at top)
  // Keep automotive lacquer deeply saturated across the top so specular + envMap provide crisp clearcoat sheen without washing red into pink!
  const midHi = '#' + base.clone().lerp(new THREE.Color(0xffffff), 0.06).getHexString();
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, darker);
  g.addColorStop(0.22, baseCss);
  g.addColorStop(0.5, midHi);
  g.addColorStop(0.78, baseCss);
  g.addColorStop(1, darker);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const zToY = (z: number) => H * (1 - (z + 1.72) / (2.22 + 1.72));
  const id = racer.id;

  // Character livery art on the flanks
  const flank = (cx: number, draw: (cx: number) => void) => draw(cx);
  if (id === 'rick') {
    for (const cx of [W * 0.25, W * 0.75]) {
      flank(cx, (fx) => {
        for (let k = 0; k < 7; k++) {
          const y0 = zToY(1.7) + k * 16;
          const len = 200 + (k % 3) * 60;
          ctx.fillStyle = k % 2 ? '#facc15' : '#fb923c';
          ctx.beginPath();
          ctx.moveTo(fx - 60, y0);
          ctx.bezierCurveTo(fx - 10, y0 + len * 0.3, fx + 50, y0 + len * 0.6, fx + 10 * (k % 2 ? 1 : -1), y0 + len);
          ctx.bezierCurveTo(fx + 30, y0 + len * 0.55, fx - 20, y0 + len * 0.3, fx + 60, y0);
          ctx.fill();
        }
      });
    }
  } else if (id === 'barb') {
    for (let i = 0; i < 220; i++) {
      const x = Math.random() * W;
      if (Math.abs(x - W * 0.5) < 90) continue;
      const y = Math.random() * H;
      ctx.fillStyle = 'rgba(40,10,10,0.55)';
      ctx.beginPath();
      ctx.ellipse(x, y, 7, 5, Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'gary') {
    // Freshly-mown lawn stripes
    for (let y = 0; y < H; y += 40) {
      ctx.fillStyle = (y / 40) % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y, W, 40);
    }
  } else if (id === 'debra') {
    ctx.strokeStyle = '#a3e635';
    ctx.lineWidth = 8;
    for (const cx of [W * 0.25, W * 0.75]) {
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.moveTo(cx - 80, 80 + k * 26);
        for (let x = -80; x <= 80; x += 20) ctx.lineTo(cx + x, 80 + k * 26 + ((x / 20) % 2 ? -14 : 14));
        ctx.stroke();
      }
    }
  } else if (id === 'carl') {
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < W; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  } else if (id === 'vern') {
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    for (const cx of [W * 0.25, W * 0.75]) {
      ctx.beginPath();
      ctx.moveTo(cx - 120, 40);
      ctx.bezierCurveTo(cx - 40, 140, cx + 40, 260, cx + 120, 480);
      ctx.stroke();
    }
  }

  // Twin racing stripes over the top
  const stripeCol = id === 'vern' ? '#f5c518' : accCss;
  ctx.fillStyle = stripeCol;
  ctx.fillRect(W * 0.5 - 44, 0, 30, H);
  ctx.fillRect(W * 0.5 + 14, 0, 30, H);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillRect(W * 0.5 - 48, 0, 3, H);
  ctx.fillRect(W * 0.5 + 45, 0, 3, H);

  // Belly / lower sill in dark carbon
  ctx.fillStyle = '#16181d';
  ctx.fillRect(0, 0, W * 0.09, H);
  ctx.fillRect(W * 0.91, 0, W * 0.09, H);
  ctx.fillStyle = accCss;
  ctx.fillRect(W * 0.09, 0, 6, H);
  ctx.fillRect(W * 0.91 - 6, 0, 6, H);

  // Number roundels on both flanks + nose (upright from front!)
  const roundel = (cx: number, cy: number, rx: number, ry: number, rot = 0) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
    ctx.save();
    ctx.translate(cx, cy);
    if (rot !== 0) ctx.rotate(rot);
    ctx.scale(rx / ry, 1);
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 ${Math.round(ry * 1.25)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(racerNum), 0, ry * 0.08);
    ctx.restore();
  };
  roundel(W * 0.24, zToY(0.95), 52, 30, Math.PI / 2);
  roundel(W * 0.76, zToY(0.95), 52, 30, -Math.PI / 2);
  roundel(W * 0.5, zToY(1.45), 40, 28, Math.PI);

  // Sponsor lettering along the flanks (rotated to read front→back)
  const sponsor = (cx: number, dir: number) => {
    ctx.save();
    ctx.translate(cx, zToY(-0.4));
    ctx.rotate(dir * Math.PI / 2);
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText(racer.name.toUpperCase(), 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(racer.name.toUpperCase(), 0, 0);
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillStyle = stripeCol;
    ctx.fillText('MIDLIFE GP', 0, 30);
    ctx.restore();
  };
  sponsor(W * 0.2, 1);
  sponsor(W * 0.8, -1);

  // Panel shut-lines
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  for (const z of [0.4, -0.95]) {
    ctx.beginPath();
    ctx.moveTo(0, zToY(z));
    ctx.lineTo(W, zToY(z));
    ctx.stroke();
  }

  const tex = markShared(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  liveryTexCache.set(cacheKey, tex);
  return tex;
}

// ---------------------------------------------------------------- additive glow halos

let glowTex: THREE.CanvasTexture | null = null;
export function getGlowTexture(): THREE.CanvasTexture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  glowTex = markShared(new THREE.CanvasTexture(c));
  return glowTex;
}

export function makeGlowSprite(color: number, size: number, opacity = 0.9): THREE.Sprite {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  s.scale.setScalar(size);
  return s;
}

/** NACA-style airfoil extruded across the kart for a genuinely curved rear wing. */
export function buildAirfoilGeo(span: number, chord: number, thick: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const N = 10;
  const top: THREE.Vector2[] = [];
  const bot: THREE.Vector2[] = [];
  for (let i = 0; i <= N; i++) {
    const x = i / N;
    const yt = 5 * thick * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
    const camber = 0.06 * (1 - (2 * x - 1) * (2 * x - 1));
    top.push(new THREE.Vector2(x * chord, (camber + yt) * chord));
    bot.push(new THREE.Vector2(x * chord, (camber - yt) * chord));
  }
  shape.moveTo(top[0].x, top[0].y);
  for (let i = 1; i <= N; i++) shape.lineTo(top[i].x, top[i].y);
  for (let i = N; i >= 0; i--) shape.lineTo(bot[i].x, bot[i].y);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: span, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 1, curveSegments: 3 });
  geo.translate(-chord * 0.5, 0, -span / 2);
  geo.rotateY(Math.PI / 2); // span along X, chord along -Z… leading edge forward
  geo.computeVertexNormals();
  return geo;
}

/** Swept, curved aerodynamic endplate for front and rear Formula wings. */
export function buildSweptEndplateGeo(length: number, height: number, thick = 0.055): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-length * 0.5, -height * 0.45);
  s.lineTo(length * 0.5, -height * 0.45);
  s.quadraticCurveTo(length * 0.52, height * 0.1, length * 0.12, height * 0.52);
  s.lineTo(-length * 0.44, height * 0.44);
  s.quadraticCurveTo(-length * 0.54, height * 0.05, -length * 0.5, -height * 0.45);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: 4,
  });
  geo.translate(0, 0, -thick * 0.5);
  geo.rotateY(-Math.PI / 2); // length along Z, thickness along X
  geo.computeVertexNormals();
  return geo;
}

/** Rounded balloon tyre profile lathed around the axle. */
let tyreGeo: THREE.BufferGeometry | null = null;
export function getTyreGeometry(): THREE.BufferGeometry {
  if (tyreGeo) return tyreGeo;
  const prof = [
    [0.29, -0.2], [0.34, -0.248], [0.41, -0.248], [0.452, -0.17], [0.462, 0],
    [0.452, 0.17], [0.41, 0.248], [0.34, 0.248], [0.29, 0.2],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = markShared(new THREE.LatheGeometry(prof, 20));
  g.rotateZ(Math.PI / 2);
  g.computeVertexNormals();
  tyreGeo = g;
  return g;
}

/** Combined outer + inner wheel rim discs in a single draw call per wheel. */
let rimPairGeo: THREE.BufferGeometry | null = null;
export function getRimPairGeometry(): THREE.BufferGeometry {
  if (rimPairGeo) return rimPairGeo;
  const outer = new THREE.CircleGeometry(0.305, 16);
  outer.rotateY(Math.PI / 2);
  outer.translate(0.215, 0, 0);
  const inner = new THREE.CircleGeometry(0.305, 16);
  inner.rotateY(-Math.PI / 2);
  inner.translate(-0.215, 0, 0);

  const posA = outer.attributes.position.array as Float32Array;
  const posB = inner.attributes.position.array as Float32Array;
  const nrmA = outer.attributes.normal.array as Float32Array;
  const nrmB = inner.attributes.normal.array as Float32Array;
  const uvA = outer.attributes.uv.array as Float32Array;
  const uvB = inner.attributes.uv.array as Float32Array;
  const idxA = outer.index!.array;
  const idxB = inner.index!.array;
  const vCountA = outer.attributes.position.count;

  const pos = new Float32Array(posA.length + posB.length);
  pos.set(posA, 0);
  pos.set(posB, posA.length);
  const nrm = new Float32Array(nrmA.length + nrmB.length);
  nrm.set(nrmA, 0);
  nrm.set(nrmB, nrmA.length);
  const uv = new Float32Array(uvA.length + uvB.length);
  uv.set(uvA, 0);
  uv.set(uvB, uvA.length);
  const idx = new Uint16Array(idxA.length + idxB.length);
  idx.set(idxA, 0);
  for (let i = 0; i < idxB.length; i++) {
    idx[idxA.length + i] = idxB[i] + vCountA;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  merged.computeBoundingSphere();
  outer.dispose();
  inner.dispose();
  rimPairGeo = markShared(merged);
  return rimPairGeo;
}

let treadTex: THREE.CanvasTexture | null = null;
export function getTreadTexture(): THREE.CanvasTexture {
  if (treadTex) return treadTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  // x = around (repeats), y = across profile (sidewall → tread → sidewall)
  ctx.fillStyle = '#1b1c20';
  ctx.fillRect(0, 0, 128, 256);
  const tread = ctx.createLinearGradient(0, 0, 0, 256);
  tread.addColorStop(0, '#2a2b30');
  tread.addColorStop(0.3, '#1e1f23');
  tread.addColorStop(0.5, '#232428');
  tread.addColorStop(0.7, '#1e1f23');
  tread.addColorStop(1, '#2a2b30');
  ctx.fillStyle = tread;
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#0c0c0e';
  for (let x = 0; x < 128; x += 32) {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + 4, 128 + s * 10);
      ctx.lineTo(x + 18, 128 + s * 70);
      ctx.lineTo(x + 28, 128 + s * 70);
      ctx.lineTo(x + 14, 128 + s * 10);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.fillRect(0, 124, 128, 8);
  // Sidewall lettering hint
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(10, 14, 50, 6);
  ctx.fillRect(10, 236, 50, 6);
  treadTex = markShared(new THREE.CanvasTexture(c));
  treadTex.wrapS = THREE.RepeatWrapping;
  treadTex.repeat.set(8, 1);
  treadTex.colorSpace = THREE.SRGBColorSpace;
  return treadTex;
}

const rimTexCache = new Map<number, THREE.CanvasTexture>();
export function getRimTexture(accent: number): THREE.CanvasTexture {
  const cached = rimTexCache.get(accent);
  if (cached) return cached;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const cx = S / 2;
  // Dark barrel
  ctx.fillStyle = '#16181d';
  ctx.fillRect(0, 0, S, S);
  const barrel = ctx.createRadialGradient(cx, cx, 30, cx, cx, 128);
  barrel.addColorStop(0, '#2d3138');
  barrel.addColorStop(1, '#0d0f12');
  ctx.fillStyle = barrel;
  ctx.beginPath();
  ctx.arc(cx, cx, 124, 0, Math.PI * 2);
  ctx.fill();
  // Brake disc + caliper
  ctx.strokeStyle = '#6b7280';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(cx, cx, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#' + new THREE.Color(accent).getHexString();
  ctx.beginPath();
  ctx.arc(cx, cx, 84, -2.3, -1.4);
  ctx.arc(cx, cx, 60, -1.4, -2.3, true);
  ctx.fill();
  // Polished lip
  const lip = ctx.createLinearGradient(0, 0, S, S);
  lip.addColorStop(0, '#f8fafc');
  lip.addColorStop(0.5, '#94a3b8');
  lip.addColorStop(1, '#e2e8f0');
  ctx.strokeStyle = lip;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cx, 118, 0, Math.PI * 2);
  ctx.stroke();
  // 6 split spokes
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    for (const off of [-0.09, 0.09]) {
      ctx.save();
      ctx.translate(cx, cx);
      ctx.rotate(a + off);
      const sg = ctx.createLinearGradient(-8, 0, 8, 0);
      sg.addColorStop(0, '#cbd5e1');
      sg.addColorStop(0.5, '#f8fafc');
      sg.addColorStop(1, '#94a3b8');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(-9, 26);
      ctx.lineTo(9, 26);
      ctx.lineTo(6, 114);
      ctx.lineTo(-6, 114);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  // Hub + lug nuts + centre cap
  const hub = ctx.createRadialGradient(cx - 6, cx - 6, 2, cx, cx, 34);
  hub.addColorStop(0, '#ffffff');
  hub.addColorStop(1, '#64748b');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(cx, cx, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#334155';
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 20, cx + Math.sin(a) * 20, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#' + new THREE.Color(accent).getHexString();
  ctx.beginPath();
  ctx.arc(cx, cx, 10, 0, Math.PI * 2);
  ctx.fill();
  const tex = markShared(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  rimTexCache.set(accent, tex);
  return tex;
}

let dashTex: THREE.CanvasTexture | null = null;
export function getDashTexture(): THREE.CanvasTexture {
  if (dashTex) return dashTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0b1020';
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5;
    ctx.strokeStyle = k >= 8 ? '#ef4444' : '#7dd3fc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44);
    ctx.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(64 + Math.cos(-0.5) * 46, 64 + Math.sin(-0.5) * 46);
  ctx.stroke();
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '800 16px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('RPM', 64, 96);
  dashTex = markShared(new THREE.CanvasTexture(c));
  dashTex.colorSpace = THREE.SRGBColorSpace;
  return dashTex;
}
