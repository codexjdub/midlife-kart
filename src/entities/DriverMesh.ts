import * as THREE from 'three';
import { RacerConfig } from '../data/racers';
import { markShared } from '../utils/dispose';
import { mergeStaticChildrenByMaterial } from '../utils/meshMerge';

// =====================================================================================
//  MIDLIFE KART v2.0 — Character Studio
//  Painted expressive faces, sculpted heads, field-sculpted hair, IK arms on the wheel.
// =====================================================================================

export interface DriverMaterialFactory {
  makeMat: (color: number, roughness?: number, metalness?: number, map?: THREE.Texture) => THREE.MeshStandardMaterial;
  makePaintMat: (color: number, roughness?: number, metalness?: number, envIntensity?: number) => THREE.MeshPhongMaterial;
  register: (m: THREE.MeshStandardMaterial | THREE.MeshPhongMaterial) => void;
  envMap?: THREE.CubeTexture;
}

export interface DriverPoseParams {
  dt: number;
  time: number;
  speed: number;
  steer: number;
  driftDir: number;
  isBoosting: boolean;
  isGrounded: boolean;
  spinoutTimer: number;
  trickTimer: number;
  hitFlash: number;
  squishTimer: number;
}

export interface DriverRig {
  driverGroup: THREE.Group;
  torsoPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  combOver?: THREE.Mesh;
  ponytail?: THREE.Mesh;
  update: (p: DriverPoseParams) => void;
}

// ------------------------------------------------------------------ helpers

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const css = (n: number) => '#' + n.toString(16).padStart(6, '0');

function mixCss(a: number, b: number, t: number): string {
  const ca = new THREE.Color(a);
  ca.lerp(new THREE.Color(b), t);
  return '#' + ca.getHexString();
}

function rgba(n: number, a: number): string {
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function smoothstep(e0: number, e1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Head geometry constants (head-local space)
const HEAD_R = 0.5;
const HEAD_SCALE = new THREE.Vector3(1.0, 1.08, 0.97);
const PX_PER_RAD = 512 / Math.PI; // face texture: 512px == 180° (front hemisphere)

/** Maps a unit direction + radius onto the sculpted (chubby-cheeked, soft-chinned) head surface. */
function headPoint(n: THREE.Vector3, r: number, out = new THREE.Vector3()): THREE.Vector3 {
  out.copy(n).multiplyScalar(r);
  // Soft rounded cheeks & jowls (middle-aged!)
  if (n.y < 0.1) {
    const low = Math.min(1, (0.1 - n.y) / 1.1);
    out.x *= 1 + 0.07 * low * (1 - Math.abs(n.y));
  }
  // Chin / jaw pushes forward slightly
  if (n.y < 0 && n.z > 0) out.z += 0.045 * -n.y * n.z * (r / HEAD_R);
  // Slightly flatter back of skull
  if (n.z < 0) out.z *= 0.95;
  out.multiply(HEAD_SCALE);
  return out;
}

function dirFromLatLon(lat: number, lon: number, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
}

/** Point on the head surface at the given latitude / longitude (0 lon = straight ahead). */
function headSurface(lat: number, lon: number, extra = 0): THREE.Vector3 {
  return headPoint(dirFromLatLon(lat, lon), HEAD_R + extra);
}

/** Averages normals across the UV seam & poles of a SphereGeometry so no shading crease is visible. */
function fixSphereSeams(geo: THREE.BufferGeometry, wSeg: number, hSeg: number) {
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  for (let iy = 0; iy <= hSeg; iy++) {
    const a = iy * (wSeg + 1);
    const b = a + wSeg;
    v.fromBufferAttribute(nrm, a).add(v2.fromBufferAttribute(nrm, b)).normalize();
    nrm.setXYZ(a, v.x, v.y, v.z);
    nrm.setXYZ(b, v.x, v.y, v.z);
  }
  for (const iy of [0, hSeg]) {
    v.set(0, 0, 0);
    for (let ix = 0; ix <= wSeg; ix++) v.add(v2.fromBufferAttribute(nrm, iy * (wSeg + 1) + ix));
    v.normalize();
    for (let ix = 0; ix <= wSeg; ix++) nrm.setXYZ(iy * (wSeg + 1) + ix, v.x, v.y, v.z);
  }
  nrm.needsUpdate = true;
}

/** Tube with a per-ring radius function (tapered hair locks, mustaches, ponytails). */
export function taperedTube(
  curve: THREE.Curve<THREE.Vector3>,
  segs: number,
  radial: number,
  radiusFn: (t: number) => number,
  flatten = 1,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segs, false);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, p);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = radiusFn(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const c = Math.cos(a) * r * flatten;
      const s = Math.sin(a) * r;
      pos.push(p.x + c * N.x + s * B.x, p.y + c * N.y + s * B.y, p.z + c * N.z + s * B.z);
      uv.push(j / radial, t);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // start cap
  const start = curve.getPointAt(0);
  const ci = pos.length / 3;
  pos.push(start.x, start.y, start.z);
  uv.push(0.5, 0);
  for (let j = 0; j < radial; j++) idx.push(ci, j + 1, j);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// =====================================================================================
//  HAIR FIELD DEFINITIONS (shared by the 3D hair shell and the painted scalp/hairline)
// =====================================================================================

type HairTex = 'curly' | 'straight' | 'afro' | 'wild';

interface HairDef {
  front: number; // hairline latitude straight ahead
  side: number; // bezier control (sides)
  back: number; // hairline latitude at the nape
  bald?: number; // no hair above this latitude (Carl's shiny dome!)
  T: (n: THREE.Vector3, lat: number, lon: number) => number;
  puffs?: { count: number; radius: number; amp: number; sharp?: number; seed: number };
  tex: HairTex;
  palette: [string, string, string, string]; // base, mid, highlight, dark
  paintAlpha: number;
}

const up = (n: THREE.Vector3) => Math.max(0, n.y);
const backOf = (n: THREE.Vector3) => Math.max(0, -n.z);

const HAIR_DEFS: Record<string, HairDef> = {
  barb: {
    front: 0.6, side: 0.42, back: -1.05,
    T: (n, lat) => 0.1 + 0.42 * Math.pow(up(n), 1.25) + 0.2 * backOf(n) + 0.16 * Math.abs(n.x) + 0.07 * Math.max(0, n.z) * smoothstep(0.35, 0.75, lat),
    puffs: { count: 150, radius: 0.34, amp: 0.075, seed: 11 },
    tex: 'curly',
    palette: ['#c89a48', '#e6c070', '#fae6a8', '#8a5f24'],
    paintAlpha: 1,
  },
  gary: {
    front: 0.84, side: 0.5, back: -0.8,
    T: (n, lat, lon) => (0.032 + 0.03 * Math.abs(n.x)) * (1 - 0.55 * smoothstep(0.95, 1.35, lat)) + 0.006 * Math.abs(Math.sin(lon * 22)),
    tex: 'straight',
    palette: ['#5e5045', '#7c6b5d', '#a8998a', '#3a3029'],
    paintAlpha: 0.9,
  },
  brenda: {
    front: 0.66, side: 0.44, back: -0.85,
    T: (n) => 0.07 + 0.11 * up(n) + 0.06 * backOf(n),
    puffs: { count: 210, radius: 0.22, amp: 0.06, seed: 23 },
    tex: 'curly',
    palette: ['#6a2618', '#93412c', '#c2684a', '#40160c'],
    paintAlpha: 1,
  },
  rick: {
    front: 0.76, side: 0.46, back: -0.8,
    T: (n, lat, lon) =>
      0.05 + 0.13 * Math.pow(up(n), 0.7) + 0.07 * Math.max(0, n.z) * up(n) +
      0.022 * Math.pow(Math.abs(Math.sin(lon * 8 + lat * 1.5)), 0.6) * smoothstep(0.2, 0.9, lat),
    puffs: { count: 46, radius: 0.26, amp: 0.045, sharp: 2, seed: 37 },
    tex: 'straight',
    palette: ['#4a4541', '#6d6762', '#cbc7c2', '#2a2725'],
    paintAlpha: 1,
  },
  linda: {
    front: 0.7, side: 0.44, back: -0.7,
    T: (n) => 0.05 + 0.05 * up(n),
    puffs: { count: 80, radius: 0.2, amp: 0.1, sharp: 3, seed: 41 },
    tex: 'straight',
    palette: ['#5a4a42', '#7d6c62', '#cfc6be', '#2f2622'],
    paintAlpha: 1,
  },
  vern: {
    front: 0.98, side: 0.42, back: -0.8,
    T: (n, lat, lon) => 0.036 + 0.02 * up(n) + 0.012 * Math.abs(Math.sin(lon * 15)),
    tex: 'straight',
    palette: ['#8f949c', '#b4b9c1', '#eef1f5', '#5b6068'],
    paintAlpha: 1,
  },
  debra: {
    front: 0.7, side: 0.32, back: -0.9,
    T: (n, lat) => 0.12 + 0.3 * smoothstep(-0.5, 0.55, lat) + 0.17 * backOf(n) + 0.12 * Math.abs(n.x),
    puffs: { count: 280, radius: 0.2, amp: 0.05, seed: 53 },
    tex: 'afro',
    palette: ['#1a1416', '#2e2529', '#4e4247', '#0a0708'],
    paintAlpha: 1,
  },
  carl: {
    front: 1.5, side: -0.7, back: -0.75, bald: 0.42,
    T: (n) => 0.05 + 0.16 * Math.pow(Math.abs(n.x), 2) + 0.05 * backOf(n),
    puffs: { count: 80, radius: 0.3, amp: 0.13, sharp: 1.4, seed: 67 },
    tex: 'wild',
    palette: ['#9aa0a8', '#c3c8cf', '#f4f6f8', '#686d75'],
    paintAlpha: 1,
  },
};

function hairlineLat(def: HairDef, lon: number): number {
  const f = (1 + Math.cos(lon)) / 2;
  return def.front * f * f + 2 * def.side * f * (1 - f) + def.back * (1 - f) * (1 - f);
}

interface PuffSet {
  dirs: THREE.Vector3[];
  radius: number;
  amp: number;
  sharp: number;
}

function buildPuffs(def: HairDef): PuffSet | null {
  if (!def.puffs) return null;
  const r = rng(def.puffs.seed);
  const dirs: THREE.Vector3[] = [];
  const N = def.puffs.count;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const th = golden * i + r() * 0.6;
    const d = new THREE.Vector3(Math.cos(th) * rad, y, Math.sin(th) * rad);
    d.x += (r() - 0.5) * 0.12;
    d.y += (r() - 0.5) * 0.12;
    d.z += (r() - 0.5) * 0.12;
    dirs.push(d.normalize());
  }
  return { dirs, radius: def.puffs.radius, amp: def.puffs.amp, sharp: def.puffs.sharp ?? 2 };
}

function puffValue(puffs: PuffSet, n: THREE.Vector3): number {
  let best = 0;
  const r2 = puffs.radius * puffs.radius;
  for (const d of puffs.dirs) {
    const chord2 = 2 * (1 - n.dot(d));
    if (chord2 < r2) {
      const f = Math.pow(1 - chord2 / r2, puffs.sharp);
      if (f > best) best = f;
    }
  }
  return best * puffs.amp;
}

function hairThickness(def: HairDef, puffs: PuffSet | null, n: THREE.Vector3): number {
  const lat = Math.asin(Math.max(-1, Math.min(1, n.y)));
  const lon = Math.atan2(n.x, n.z);
  const hl = hairlineLat(def, lon);
  let mask = smoothstep(hl - 0.02, hl + 0.15, lat);
  if (def.bald !== undefined) mask *= 1 - smoothstep(def.bald - 0.12, def.bald + 0.03, lat);
  let T = def.T(n, lat, lon);
  if (puffs) T += puffValue(puffs, n);
  return mask * T - (1 - mask) * 0.07;
}

const hairShellCache = new Map<string, { geo: THREE.BufferGeometry; puffs: PuffSet | null }>();
function buildHairShell(id: string, def: HairDef): { geo: THREE.BufferGeometry; puffs: PuffSet | null } {
  const cached = hairShellCache.get(id);
  if (cached) return cached;
  const W = 24;
  const H = 18;
  const geo = new THREE.SphereGeometry(1, W, H);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const puffs = buildPuffs(def);
  const n = new THREE.Vector3();
  const out = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    const t = hairThickness(def, puffs, n);
    headPoint(n, HEAD_R + t, out);
    pos.setXYZ(i, out.x, out.y, out.z);
  }
  geo.computeVertexNormals();
  fixSphereSeams(geo, W, H);
  markShared(geo);
  const res = { geo, puffs };
  hairShellCache.set(id, res);
  return res;
}

function hairSurfacePoint(def: HairDef, puffs: PuffSet | null, n: THREE.Vector3, extra = 0): THREE.Vector3 {
  const nn = n.clone().normalize();
  return headPoint(nn, HEAD_R + Math.max(0, hairThickness(def, puffs, nn)) + extra);
}

const hairTexCache = new Map<string, THREE.CanvasTexture>();
function getHairTexture(id: string, def: HairDef): THREE.CanvasTexture {
  const cached = hairTexCache.get(id);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.scale(0.5, 0.5);
  const [base, mid, hi, dark] = def.palette;
  const r = rng(id.length * 977 + 13);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);

  if (def.tex === 'straight' || def.tex === 'wild') {
    // Combed strands flowing from the crown (texture v = crown → nape)
    for (let i = 0; i < 1300; i++) {
      const x = r() * 512;
      const y0 = r() * 40 - 20;
      const len = 80 + r() * 200;
      const wave = (r() - 0.5) * (def.tex === 'wild' ? 40 : 10);
      const pick = r();
      ctx.strokeStyle = pick < 0.3 ? dark : pick < 0.62 ? mid : pick < 0.86 ? base : hi;
      ctx.globalAlpha = 0.35 + r() * 0.5;
      ctx.lineWidth = 1 + r() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.bezierCurveTo(x + wave, y0 + len * 0.33, x - wave, y0 + len * 0.66, x + wave * 0.5, y0 + len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Glossy anime sheen band
    const g = ctx.createLinearGradient(0, 40, 0, 110);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 40, 512, 70);
  } else {
    const coils = def.tex === 'afro' ? 2600 : 1400;
    for (let i = 0; i < coils; i++) {
      const x = r() * 512;
      const y = r() * 256;
      const rad = def.tex === 'afro' ? 2 + r() * 4 : 4 + r() * 7;
      const pick = r();
      ctx.strokeStyle = pick < 0.28 ? dark : pick < 0.6 ? mid : pick < 0.85 ? base : hi;
      ctx.globalAlpha = 0.5 + r() * 0.5;
      ctx.lineWidth = def.tex === 'afro' ? 1.4 : 2.2;
      const a0 = r() * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x, y, rad, a0, a0 + Math.PI * (1.1 + r() * 0.6));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const tex = markShared(new THREE.CanvasTexture(c));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  hairTexCache.set(id, tex);
  return tex;
}

// =====================================================================================
//  PAINTED FACE TEXTURES — expressive, age-appropriate, unique per character
// =====================================================================================

type MouthStyle = 'grin' | 'laugh' | 'smirk' | 'toothy' | 'cocky' | 'grinStache';
type Expression = 'happy' | 'blink' | 'shock';

interface FaceStyle {
  eye: number;
  lidDrop: number;
  lashes: boolean;
  eyeshadow?: number;
  eyeScale: number;
  brow: number;
  browThick: number;
  browArch: number;
  lip?: number;
  mouth: MouthStyle;
  stubble?: number;
  wrinkles: number;
  blush: number;
  freckles?: boolean;
  beautyMark?: boolean;
  goldTooth?: boolean;
}

const FACE_STYLES: Record<string, FaceStyle> = {
  barb: { eye: 0x2f7fe0, lidDrop: 0.14, lashes: true, eyeshadow: 0x38bdf8, eyeScale: 1, brow: 0x8a6430, browThick: 7, browArch: 11, lip: 0xd0153f, mouth: 'grin', wrinkles: 0.4, blush: 0.85, beautyMark: true },
  gary: { eye: 0x6b7f2a, lidDrop: 0.08, lashes: false, eyeScale: 1, brow: 0x4e4036, browThick: 9, browArch: 6, mouth: 'grin', stubble: 0x5a4a40, wrinkles: 0.5, blush: 0.55 },
  brenda: { eye: 0x16a34a, lidDrop: 0.0, lashes: true, eyeScale: 1.06, brow: 0x6d2a1c, browThick: 7, browArch: 12, lip: 0xe0607e, mouth: 'laugh', wrinkles: 0.3, blush: 0.95, freckles: true },
  rick: { eye: 0x5b3a1e, lidDrop: 0.22, lashes: false, eyeScale: 0.96, brow: 0x3e3833, browThick: 11, browArch: 4, mouth: 'grinStache', stubble: 0x4a3a30, wrinkles: 0.6, blush: 0.8 },
  linda: { eye: 0x0ea5e9, lidDrop: 0.16, lashes: true, eyeshadow: 0xe879f9, eyeScale: 1, brow: 0x5c4033, browThick: 6, browArch: 10, lip: 0xec4899, mouth: 'smirk', wrinkles: 0.42, blush: 0.7 },
  vern: { eye: 0x6b4423, lidDrop: 0.3, lashes: false, eyeScale: 0.96, brow: 0x8a8d92, browThick: 10, browArch: 5, mouth: 'cocky', stubble: 0x7a7a7a, wrinkles: 0.7, blush: 0.5, goldTooth: true },
  debra: { eye: 0x4a2c1a, lidDrop: 0.05, lashes: true, eyeshadow: 0xc026d3, eyeScale: 1.04, brow: 0x1f1512, browThick: 7, browArch: 12, lip: 0xb3135a, mouth: 'laugh', wrinkles: 0.25, blush: 0.55 },
  carl: { eye: 0x2563eb, lidDrop: 0.04, lashes: false, eyeScale: 1.24, brow: 0xa0a4a8, browThick: 10, browArch: 9, mouth: 'toothy', wrinkles: 0.5, blush: 0.5 },
};

const EYE_DX = 58;
const EYE_Y = 226;
const MOUTH_Y = 322;
const FCX = 256;

function drawEye(ctx: CanvasRenderingContext2D, cx: number, cy: number, side: number, st: FaceStyle, skin: number, expr: Expression) {
  const lineCol = '#2b1810';
  const rx = 25 * st.eyeScale * (expr === 'shock' ? 1.08 : 1);
  const ry = 31 * st.eyeScale * (expr === 'shock' ? 1.18 : 1);

  // Eyeshadow / lid shading
  if (st.eyeshadow && expr !== 'shock') {
    const g = ctx.createRadialGradient(cx, cy - ry * 0.6, 4, cx, cy - ry * 0.5, rx * 1.5);
    g.addColorStop(0, rgba(st.eyeshadow, 0.7));
    g.addColorStop(1, rgba(st.eyeshadow, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy - ry * 0.45, rx * 1.45, ry * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Socket shadow
  const sock = ctx.createRadialGradient(cx, cy, rx * 0.6, cx, cy, rx * 1.6);
  sock.addColorStop(0, 'rgba(110,50,30,0.16)');
  sock.addColorStop(1, 'rgba(110,50,30,0)');
  ctx.fillStyle = sock;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 1.6, ry * 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (expr === 'blink') {
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - rx, cy + 2);
    ctx.quadraticCurveTo(cx, cy + ry * 0.55, cx + rx, cy + 2);
    ctx.stroke();
    if (st.lashes) {
      ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        const t = 0.55 + k * 0.2;
        const x = cx + side * rx * t;
        const y = cy + 2 + ry * 0.55 * (1 - t * t) * 0.9;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + side * 6, y + 7);
        ctx.stroke();
      }
    }
    return;
  }

  // Sclera
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  const sg = ctx.createRadialGradient(cx, cy + ry * 0.25, 2, cx, cy, ry * 1.1);
  sg.addColorStop(0, '#ffffff');
  sg.addColorStop(0.75, '#f6f1ec');
  sg.addColorStop(1, '#d9cdc4');
  ctx.fillStyle = sg;
  ctx.fillRect(cx - rx - 2, cy - ry - 2, rx * 2 + 4, ry * 2 + 4);

  // Iris (looks a touch toward the centre — friendly "at you" gaze)
  const irisR = (expr === 'shock' ? 12.5 : 17) * st.eyeScale;
  const ix = cx - side * 2.5;
  const iy = cy + (expr === 'shock' ? 0 : 3);
  const ig = ctx.createRadialGradient(ix, iy, irisR * 0.15, ix, iy, irisR);
  ig.addColorStop(0, mixCss(st.eye, 0xffffff, 0.35));
  ig.addColorStop(0.55, css(st.eye));
  ig.addColorStop(0.9, mixCss(st.eye, 0x000000, 0.45));
  ig.addColorStop(1, mixCss(st.eye, 0x000000, 0.7));
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
  ctx.fill();
  // Iris radial fibres
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(ix + Math.cos(a) * irisR * 0.4, iy + Math.sin(a) * irisR * 0.4);
    ctx.lineTo(ix + Math.cos(a) * irisR * 0.85, iy + Math.sin(a) * irisR * 0.85);
    ctx.stroke();
  }
  // Pupil
  ctx.fillStyle = '#0b0705';
  ctx.beginPath();
  ctx.arc(ix, iy, irisR * 0.45, 0, Math.PI * 2);
  ctx.fill();
  // Catchlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ix + irisR * 0.38, iy - irisR * 0.42, irisR * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.arc(ix - irisR * 0.35, iy + irisR * 0.4, irisR * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Upper lid (relaxed middle-aged droop)
  const drop = expr === 'shock' ? 0 : st.lidDrop;
  const ly = cy - ry + drop * 2 * ry;
  if (drop > 0) {
    ctx.fillStyle = mixCss(skin, st.eyeshadow ?? 0x7a3a22, st.eyeshadow ? 0.45 : 0.12);
    ctx.beginPath();
    ctx.moveTo(cx - rx - 3, cy - ry - 3);
    ctx.lineTo(cx + rx + 3, cy - ry - 3);
    ctx.lineTo(cx + rx + 3, ly);
    ctx.quadraticCurveTo(cx, ly + 7, cx - rx - 3, ly);
    ctx.closePath();
    ctx.fill();
  }
  // Lid cast shadow onto eyeball
  const lg = ctx.createLinearGradient(0, ly, 0, ly + 12);
  lg.addColorStop(0, 'rgba(60,30,20,0.32)');
  lg.addColorStop(1, 'rgba(60,30,20,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(cx - rx, ly, rx * 2, 14);
  ctx.restore();

  // Lash line
  const yRel = (ly - cy) / ry;
  const hw = rx * Math.sqrt(Math.max(0, 1 - yRel * yRel));
  ctx.strokeStyle = lineCol;
  ctx.lineCap = 'round';
  ctx.lineWidth = st.lashes ? 6 : 4.5;
  ctx.beginPath();
  if (drop > 0.01) {
    ctx.moveTo(cx - hw - 2, ly + 1);
    ctx.quadraticCurveTo(cx, ly + 8, cx + hw + 2, ly + 1);
  } else {
    ctx.ellipse(cx, cy, rx + 0.5, ry + 0.5, 0, Math.PI * 1.08, Math.PI * 1.92);
  }
  ctx.stroke();
  if (st.lashes) {
    // Outer-corner flicks
    ctx.lineWidth = 3;
    const ox = cx + side * (hw + 1);
    const oy = drop > 0.01 ? ly + 1 : cy - ry * 0.35;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(ox - side * k * 7, oy - k * 3);
      ctx.lineTo(ox - side * k * 7 + side * 8, oy - k * 3 - 8);
      ctx.stroke();
    }
  }
  // Lid crease
  ctx.strokeStyle = 'rgba(110,55,35,0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 2, rx + 5, ry + 6, 0, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  // Lower lid
  ctx.strokeStyle = 'rgba(110,55,35,0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
}

function drawBrow(ctx: CanvasRenderingContext2D, cx: number, cy: number, side: number, st: FaceStyle, expr: Expression) {
  const ry = 31 * st.eyeScale;
  const lift = expr === 'shock' ? 16 : 0;
  const by = cy - ry - 15 - lift;
  const innerX = cx - side * 26;
  const outerX = cx + side * 32;
  const innerY = by + (expr === 'shock' ? -6 : 4);
  const outerY = by + (expr === 'shock' ? 6 : 2);
  const archY = by - st.browArch - (expr === 'shock' ? 4 : 0);
  const th = st.browThick;
  ctx.fillStyle = css(st.brow);
  ctx.beginPath();
  ctx.moveTo(innerX, innerY + th * 0.55);
  ctx.quadraticCurveTo((innerX + outerX) / 2, archY + th * 0.5, outerX, outerY + th * 0.15);
  ctx.quadraticCurveTo((innerX + outerX) / 2, archY - th * 0.6, innerX, innerY - th * 0.55);
  ctx.closePath();
  ctx.fill();
  // Hair-stroke texture
  ctx.strokeStyle = mixCss(st.brow, 0x000000, 0.3);
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 9; k++) {
    const t = k / 8;
    const x = innerX + (outerX - innerX) * t;
    const y = innerY + (outerY - innerY) * t + (archY - by) * 4 * t * (1 - t);
    ctx.beginPath();
    ctx.moveTo(x, y + th * 0.3);
    ctx.lineTo(x + side * 5, y - th * 0.35);
    ctx.stroke();
  }
}

function drawMouth(ctx: CanvasRenderingContext2D, st: FaceStyle, skin: number, expr: Expression) {
  const mx = FCX;
  const my = MOUTH_Y + (st.mouth === 'grinStache' ? 6 : 0);
  const lipCol = st.lip !== undefined ? css(st.lip) : mixCss(skin, 0x8a2a2a, 0.42);
  const lipW = st.lip !== undefined ? 5 : 3;
  const cavity = '#4a1418';
  const tongue = '#d4606a';

  if (expr === 'shock') {
    ctx.fillStyle = cavity;
    ctx.beginPath();
    ctx.ellipse(mx, my + 8, 15, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx - 16, my - 14, 32, 8);
    ctx.fillStyle = tongue;
    ctx.beginPath();
    ctx.ellipse(mx, my + 26, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = lipCol;
    ctx.lineWidth = lipW;
    ctx.beginPath();
    ctx.ellipse(mx, my + 8, 15, 21, 0, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  const openSmile = (w: number, depth: number, tilt = 0, teethLower = false) => {
    const lx = mx - w;
    const rx = mx + w;
    const ly = my - 6 + tilt;
    const ry = my - 6 - tilt;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo(mx, my + 3, rx, ry);
    ctx.quadraticCurveTo(mx + w * 0.1, my + depth, lx, ly);
    ctx.closePath();
    ctx.fillStyle = cavity;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Upper teeth
    ctx.fillStyle = '#fbf8f2';
    ctx.beginPath();
    ctx.moveTo(lx, ly - 4);
    ctx.quadraticCurveTo(mx, my - 4, rx, ry - 4);
    ctx.lineTo(rx, ry + 9);
    ctx.quadraticCurveTo(mx, my + 17, lx, ly + 9);
    ctx.closePath();
    ctx.fill();
    if (teethLower) {
      ctx.beginPath();
      ctx.moveTo(lx, my + depth * 0.62);
      ctx.quadraticCurveTo(mx, my + depth * 0.42, rx, my + depth * 0.62);
      ctx.lineTo(rx, my + depth);
      ctx.lineTo(lx, my + depth);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = tongue;
      ctx.beginPath();
      ctx.ellipse(mx + 3, my + depth * 0.78, w * 0.48, depth * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tooth separations
    ctx.strokeStyle = 'rgba(150,130,120,0.55)';
    ctx.lineWidth = 1.2;
    for (let k = -3; k <= 3; k++) {
      const x = mx + k * (w / 4.2);
      ctx.beginPath();
      ctx.moveTo(x, my - 6);
      ctx.lineTo(x, my + 10 - Math.abs(k) * 1.5);
      ctx.stroke();
    }
    if (st.goldTooth) {
      ctx.fillStyle = '#f5c518';
      ctx.fillRect(mx + w * 0.42, my - 4, w / 4.4, 13);
      ctx.fillStyle = '#fff6c2';
      ctx.fillRect(mx + w * 0.45, my - 2, 2.5, 6);
    }
    ctx.restore();
    // Lips
    ctx.strokeStyle = lipCol;
    ctx.lineWidth = lipW;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo(mx, my + 3, rx, ry);
    ctx.quadraticCurveTo(mx + w * 0.1, my + depth, lx, ly);
    ctx.closePath();
    ctx.stroke();
    if (st.lip !== undefined) {
      // Fuller lower lip with gloss
      ctx.fillStyle = lipCol;
      ctx.beginPath();
      ctx.moveTo(lx + 6, ly + 4);
      ctx.quadraticCurveTo(mx, my + depth + 9, rx - 6, ry + 4);
      ctx.quadraticCurveTo(mx, my + depth + 1, lx + 6, ly + 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(mx - 6, my + depth + 3, 9, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Smile dimples / cheek push
    ctx.strokeStyle = 'rgba(120,55,35,0.4)';
    ctx.lineWidth = 2.2;
    for (const [x, y, s] of [[lx, ly, -1], [rx, ry, 1]] as [number, number, number][]) {
      ctx.beginPath();
      ctx.arc(x + s * 3, y - 1, 6, s > 0 ? -0.9 : Math.PI - 0.6, s > 0 ? 0.6 : Math.PI + 0.9);
      ctx.stroke();
    }
  };

  switch (st.mouth) {
    case 'grin':
      openSmile(44, 36);
      break;
    case 'grinStache':
      openSmile(48, 34);
      break;
    case 'laugh':
      openSmile(46, 50);
      break;
    case 'toothy':
      openSmile(40, 30, 0, true);
      // Carl's endearing overbite
      ctx.fillStyle = '#fbf8f2';
      ctx.fillRect(FCX - 9, my - 4, 8, 15);
      ctx.fillRect(FCX + 1, my - 4, 8, 15);
      ctx.strokeStyle = 'rgba(150,130,120,0.7)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(FCX - 9, my - 4, 8, 15);
      ctx.strokeRect(FCX + 1, my - 4, 8, 15);
      break;
    case 'cocky':
      openSmile(42, 28, -5);
      break;
    case 'smirk': {
      // Closed knowing smirk with glossy lipstick
      ctx.fillStyle = lipCol;
      ctx.beginPath();
      ctx.moveTo(mx - 36, my + 1);
      ctx.quadraticCurveTo(mx - 10, my - 9, mx, my - 5);
      ctx.quadraticCurveTo(mx + 12, my - 10, mx + 40, my - 9);
      ctx.quadraticCurveTo(mx + 8, my + 18, mx - 36, my + 1);
      ctx.fill();
      ctx.strokeStyle = '#5a1420';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mx - 36, my + 1);
      ctx.quadraticCurveTo(mx, my + 5, mx + 40, my - 9);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.ellipse(mx - 4, my + 9, 9, 2.4, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,55,35,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx + 44, my - 11, 6, -0.6, 1.2);
      ctx.stroke();
      break;
    }
  }
}

function paintScalp(ctx: CanvasRenderingContext2D, def: HairDef) {
  const color = def.palette[0];
  ctx.save();
  ctx.filter = 'blur(3px)';
  ctx.globalAlpha = def.paintAlpha;
  ctx.fillStyle = color;
  if (def.bald !== undefined) {
    // Side band only (Carl): between hairline and bald cutoff
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 6) {
      const lon = (x - FCX) / PX_PER_RAD;
      const hl = Math.min(def.bald, hairlineLat(def, lon) - 0.03);
      ctx.lineTo(x, 256 - hl * PX_PER_RAD);
    }
    for (let x = 512; x >= 0; x -= 6) ctx.lineTo(x, 256 - (def.bald - 0.04) * PX_PER_RAD);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = 0; x <= 512; x += 6) {
      const lon = (x - FCX) / PX_PER_RAD;
      const hl = hairlineLat(def, lon) - 0.035;
      ctx.lineTo(x, 256 - hl * PX_PER_RAD);
    }
    ctx.lineTo(512, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function paintFace(racer: RacerConfig, expr: Expression): HTMLCanvasElement {
  const st = FACE_STYLES[racer.id] ?? FACE_STYLES.gary;
  const def = HAIR_DEFS[racer.id] ?? HAIR_DEFS.gary;
  const skin = racer.appearance.skinColor;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.scale(0.5, 0.5);
  const r = rng(racer.id.charCodeAt(0) * 131 + 7);

  // Skin base + subtle subsurface warmth
  ctx.fillStyle = css(skin);
  ctx.fillRect(0, 0, 512, 512);
  const hl = ctx.createRadialGradient(FCX, 210, 10, FCX, 230, 230);
  hl.addColorStop(0, 'rgba(255,244,236,0.16)');
  hl.addColorStop(1, 'rgba(255,244,236,0)');
  ctx.fillStyle = hl;
  ctx.fillRect(0, 0, 512, 512);
  // Warm ruddy nose / ears
  const nr = ctx.createRadialGradient(FCX, 272, 2, FCX, 272, 40);
  nr.addColorStop(0, rgba(0xe06a5a, 0.22));
  nr.addColorStop(1, rgba(0xe06a5a, 0));
  ctx.fillStyle = nr;
  ctx.fillRect(FCX - 50, 220, 100, 100);

  // Cheek blush
  for (const s of [-1, 1]) {
    const g = ctx.createRadialGradient(FCX + s * 92, 290, 4, FCX + s * 92, 290, 46);
    g.addColorStop(0, rgba(0xf06070, 0.34 * st.blush));
    g.addColorStop(1, rgba(0xf06070, 0));
    ctx.fillStyle = g;
    ctx.fillRect(FCX + s * 92 - 50, 240, 100, 100);
  }

  // Stubble / five-o'clock shadow
  if (st.stubble !== undefined) {
    ctx.fillStyle = rgba(st.stubble, 0.1);
    ctx.beginPath();
    ctx.ellipse(FCX, 352, 132, 74, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 2400; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r());
      const x = FCX + Math.cos(a) * 130 * d;
      const y = 352 + Math.sin(a) * 76 * d;
      if (y < 300 && Math.abs(x - FCX) < 70) continue;
      ctx.fillStyle = rgba(st.stubble, 0.18 + r() * 0.2);
      ctx.fillRect(x, y, 1.6, 1.6);
    }
  }

  // Freckles
  if (st.freckles) {
    for (let i = 0; i < 70; i++) {
      const s = r() < 0.5 ? -1 : 1;
      const x = FCX + s * (18 + r() * 80);
      const y = 262 + r() * 34;
      ctx.fillStyle = rgba(0xa0522d, 0.28 + r() * 0.25);
      ctx.beginPath();
      ctx.arc(x, y, 1.2 + r() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Nose shadow (sits under the sculpted 3D nose)
  ctx.save();
  ctx.filter = 'blur(4px)';
  ctx.fillStyle = 'rgba(110,45,25,0.26)';
  ctx.beginPath();
  ctx.ellipse(FCX, 294, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Age lines — laugh lines, crow's feet, forehead creases
  const wr = st.wrinkles;
  if (wr > 0) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(120,55,35,${0.3 * wr + 0.08})`;
    ctx.lineWidth = 2.2;
    for (const s of [-1, 1]) {
      // Nasolabial folds
      ctx.beginPath();
      ctx.moveTo(FCX + s * 30, 280);
      ctx.quadraticCurveTo(FCX + s * 56, 300, FCX + s * 54, 326);
      ctx.stroke();
      // Crow's feet
      const ex = FCX + s * (EYE_DX + 32);
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(ex, EYE_Y + k * 7);
        ctx.lineTo(ex + s * 12, EYE_Y + k * 11);
        ctx.stroke();
      }
      // Under-eye bags
      ctx.beginPath();
      ctx.ellipse(FCX + s * EYE_DX, EYE_Y + 6, 22, 34, 0, Math.PI * 0.3, Math.PI * 0.7);
      ctx.stroke();
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(120,55,35,${0.22 * wr})`;
    for (let k = 0; k < 3; k++) {
      const y = 150 - k * 13;
      ctx.beginPath();
      ctx.moveTo(FCX - 54 + k * 6, y + 3);
      ctx.quadraticCurveTo(FCX, y - 4, FCX + 54 - k * 6, y + 3);
      ctx.stroke();
    }
  }

  for (const s of [-1, 1]) drawEye(ctx, FCX + s * EYE_DX, EYE_Y, s, st, skin, expr);
  for (const s of [-1, 1]) drawBrow(ctx, FCX + s * EYE_DX, EYE_Y, s, st, expr);
  drawMouth(ctx, st, skin, expr);

  if (st.beautyMark) {
    ctx.fillStyle = '#3b2015';
    ctx.beginPath();
    ctx.arc(FCX + 62, MOUTH_Y - 18, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  paintScalp(ctx, def);
  return c;
}

interface FaceSet {
  happy: THREE.CanvasTexture;
  blink: THREE.CanvasTexture;
  shock: THREE.CanvasTexture;
}

const faceCache = new Map<string, FaceSet>();
function getFaceSet(racer: RacerConfig): FaceSet {
  const cached = faceCache.get(racer.id);
  if (cached) return cached;
  const mk = (e: Expression) => {
    const t = markShared(new THREE.CanvasTexture(paintFace(racer, e)));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const set = { happy: mk('happy'), blink: mk('blink'), shock: mk('shock') };
  faceCache.set(racer.id, set);
  return set;
}

export function warmupDriverTextures(renderer: THREE.WebGLRenderer) {
  for (const set of faceCache.values()) {
    renderer.initTexture(set.happy);
    renderer.initTexture(set.blink);
    renderer.initTexture(set.shock);
  }
}

/** Sculpted head geometry with front-hemisphere face UVs (group 0) and plain back skin (group 1). */
let cachedHeadGeo: THREE.BufferGeometry | null = null;
function getHeadGeometry(): THREE.BufferGeometry {
  if (cachedHeadGeo) return cachedHeadGeo;
  const W = 24;
  const H = 18;
  const geo = new THREE.SphereGeometry(1, W, H);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const n = new THREE.Vector3();
  const out = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    headPoint(n, HEAD_R, out);
    pos.setXYZ(i, out.x, out.y, out.z);
    uv.setX(i, uv.getX(i) * 2); // front hemisphere spans 0..1
  }
  // Partition triangles: front hemisphere (u<1) → face material, back → skin material
  const index = geo.index!;
  const front: number[] = [];
  const back: number[] = [];
  for (let t = 0; t < index.count; t += 3) {
    const a = index.getX(t);
    const b = index.getX(t + 1);
    const c = index.getX(t + 2);
    const u = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3;
    (u < 1 ? front : back).push(a, b, c);
  }
  geo.setIndex([...front, ...back]);
  geo.clearGroups();
  geo.addGroup(0, front.length, 0);
  geo.addGroup(front.length, back.length, 1);
  geo.computeVertexNormals();
  fixSphereSeams(geo, W, H);
  cachedHeadGeo = markShared(geo);
  return geo;
}

// =====================================================================================
//  OUTFITS — painted with correct lathe UVs (x=256 front centre, x=0/512 back, y=0 neck)
// =====================================================================================

const outfitCache = new Map<string, THREE.CanvasTexture>();
const sleeveTexCache = new Map<string, THREE.CanvasTexture>();
function getSleeveTexture(racer: RacerConfig): THREE.CanvasTexture {
  const cached = sleeveTexCache.get(racer.id);
  if (cached) return cached;
  const outfitTex = getOutfitTexture(racer);
  const sleeveTex = markShared(outfitTex.clone());
  sleeveTex.repeat.set(0.25, 0.6);
  sleeveTex.offset.set(0.125, 0.2);
  sleeveTex.needsUpdate = true;
  sleeveTexCache.set(racer.id, sleeveTex);
  return sleeveTex;
}

function getOutfitTexture(racer: RacerConfig): THREE.CanvasTexture {
  const cached = outfitCache.get(racer.id);
  if (cached) return cached;
  const W = 512;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W / 2;
  c.height = H / 2;
  const ctx = c.getContext('2d')!;
  ctx.scale(0.5, 0.5);
  const r = rng(racer.id.charCodeAt(1) * 71 + 3);
  const F = 256;
  const skin = css(racer.appearance.skinColor);

  const fabricNoise = (alpha: number) => {
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = r() < 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
      ctx.fillRect(r() * W, r() * H, 2, 2);
    }
  };
  const bigText = (text: string, y: number, size: number, fill: string, stroke?: string) => {
    ctx.save();
    ctx.font = `900 ${size}px system-ui, -apple-system, Segoe UI, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (stroke) {
      ctx.lineWidth = 6;
      ctx.strokeStyle = stroke;
      ctx.strokeText(text, F, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(text, F, y);
    ctx.restore();
  };

  switch (racer.id) {
    case 'barb': {
      ctx.fillStyle = '#d39a48';
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 150; i++) {
        const x = r() * W;
        const y = r() * H;
        const rx = 6 + r() * 6;
        const ry = 4 + r() * 5;
        const rot = r() * Math.PI;
        ctx.fillStyle = '#8d5220';
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#21140a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, y, rx + 2, ry + 2, rot, 0.3, Math.PI * 1.3);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x, y, rx + 2, ry + 2, rot, Math.PI * 1.55, Math.PI * 1.95);
        ctx.stroke();
      }
      // Open cardigan → black scoop-neck top
      ctx.fillStyle = '#17141a';
      ctx.beginPath();
      ctx.moveTo(F - 46, 0);
      ctx.quadraticCurveTo(F - 30, 160, F - 16, H);
      ctx.lineTo(F + 16, H);
      ctx.quadraticCurveTo(F + 30, 160, F + 46, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(F, 0, 36, 34, 0, 0, Math.PI);
      ctx.fill();
      // Cardigan ribbed edge
      ctx.strokeStyle = '#5a3415';
      ctx.lineWidth = 8;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(F + s * 50, 0);
        ctx.quadraticCurveTo(F + s * 34, 160, F + s * 20, H);
        ctx.stroke();
      }
      // Gold buttons
      ctx.fillStyle = '#f5c542';
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(F - 34 + k * 3, 120 + k * 45, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'gary': {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1f6fd6';
      for (let y = 6; y < H; y += 30) ctx.fillRect(0, y, W, 15);
      fabricNoise(0.04);
      // Polo placket + buttons
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(F - 11, 0, 22, 70);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(F - 11, 0, 22, 70);
      ctx.fillStyle = '#e2e8f0';
      for (const y of [22, 48]) {
        ctx.beginPath();
        ctx.arc(F, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Fanny-pack crossbody strap
      ctx.strokeStyle = '#13294b';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(F - 70, -4);
      ctx.lineTo(F + 70, H + 4);
      ctx.stroke();
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(F - 76, -4);
      ctx.lineTo(F + 64, H + 4);
      ctx.stroke();
      break;
    }
    case 'brenda': {
      ctx.fillStyle = '#90c8e8';
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 5000; i++) {
        ctx.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(50,110,150,0.16)';
        ctx.beginPath();
        ctx.arc(r() * W, r() * H, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Pink polka-dot PJs peeking out of the robe V
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath();
      ctx.moveTo(F - 60, 0);
      ctx.lineTo(F, 170);
      ctx.lineTo(F + 60, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      for (let y = 8; y < 160; y += 18) {
        for (let x = F - 56; x < F + 56; x += 18) {
          ctx.beginPath();
          ctx.arc(x + ((y / 18) % 2) * 9, y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(F, 0, 30, 26, 0, 0, Math.PI);
      ctx.fill();
      // White plush shawl lapels
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 24;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(F - 74, -10);
      ctx.lineTo(F + 8, 190);
      ctx.moveTo(F + 74, -10);
      ctx.lineTo(F - 8, 190);
      ctx.stroke();
      // Belt
      ctx.fillStyle = '#6fb1d8';
      ctx.fillRect(0, 196, W, 22);
      ctx.fillStyle = '#5fa0c8';
      ctx.beginPath();
      ctx.ellipse(F + 30, 207, 16, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(F + 22, 210, 10, 46);
      ctx.fillRect(F + 36, 210, 10, 40);
      break;
    }
    case 'rick': {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#c81e1e');
      g.addColorStop(1, '#e85d0c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // Hot-rod flames licking up from the hem
      for (let x = -20; x < W + 20; x += 34) {
        const h = 120 + r() * 90;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(x, H);
        ctx.bezierCurveTo(x + 4, H - h * 0.5, x + 30, H - h * 0.7, x + 12, H - h);
        ctx.bezierCurveTo(x + 40, H - h * 0.6, x + 34, H - h * 0.3, x + 40, H);
        ctx.fill();
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(x + 8, H);
        ctx.bezierCurveTo(x + 10, H - h * 0.35, x + 26, H - h * 0.5, x + 18, H - h * 0.7);
        ctx.bezierCurveTo(x + 34, H - h * 0.4, x + 30, H - h * 0.2, x + 34, H);
        ctx.fill();
      }
      // Black BBQ apron
      ctx.fillStyle = '#16181d';
      ctx.beginPath();
      ctx.moveTo(F - 62, 58);
      ctx.lineTo(F + 62, 58);
      ctx.lineTo(F + 96, 120);
      ctx.lineTo(F + 96, H);
      ctx.lineTo(F - 96, H);
      ctx.lineTo(F - 96, 120);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(F - 60, 0, 14, 60);
      ctx.fillRect(F + 46, 0, 14, 60);
      ctx.strokeStyle = '#f8fafc';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect(F - 88, 66, 176, 184);
      ctx.setLineDash([]);
      bigText('BBQ', 118, 38, '#ffffff');
      bigText('BOSS', 160, 38, '#f97316');
      // Pocket
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.strokeRect(F - 40, 190, 80, 44);
      break;
    }
    case 'linda': {
      ctx.fillStyle = '#0ea5a4';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.moveTo(0, 70);
      ctx.lineTo(W, 120);
      ctx.lineTo(W, 180);
      ctx.lineTo(0, 130);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7e22ce';
      ctx.beginPath();
      ctx.moveTo(0, 130);
      ctx.lineTo(W, 180);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 70);
      ctx.lineTo(W, 120);
      ctx.moveTo(0, 130);
      ctx.lineTo(W, 180);
      ctx.stroke();
      fabricNoise(0.035);
      // Zipper
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(F - 3, 0, 6, H);
      ctx.fillStyle = '#64748b';
      for (let y = 0; y < H; y += 6) ctx.fillRect(F - 5, y, 10, 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(F - 6, 40, 12, 22);
      break;
    }
    case 'vern': {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#6e112e');
      g.addColorStop(0.5, '#9d174d');
      g.addColorStop(1, '#5a0d25');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // Gold paisley swirls
      for (let i = 0; i < 70; i++) {
        const x = r() * W;
        const y = r() * H;
        const s = 7 + r() * 8;
        ctx.strokeStyle = 'rgba(250,204,21,0.6)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(x, y, s, 0, Math.PI * 1.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + s * 0.3, y - s * 0.2, s * 0.4, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Satin sheen
      const sh = ctx.createLinearGradient(0, 0, W, 0);
      for (let k = 0; k <= 8; k++) sh.addColorStop(k / 8, k % 2 ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(0, 0, W, H);
      // Unbuttoned to the sternum — hairy chest
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(F - 44, 0);
      ctx.lineTo(F, 112);
      ctx.lineTo(F + 44, 0);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 160; i++) {
        const y = r() * 100;
        const w = 40 * (1 - y / 112);
        const x = F + (r() - 0.5) * 2 * w;
        ctx.strokeStyle = 'rgba(160,160,165,0.75)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 3, y + 2, x + 1, y + 5);
        ctx.stroke();
      }
      ctx.fillStyle = '#facc15';
      for (const y of [140, 190, 236]) {
        ctx.beginPath();
        ctx.arc(F, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'debra': {
      ctx.fillStyle = '#9333ea';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ec4899';
      for (let y = -H; y < H * 2; y += 30) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y + 90);
        ctx.lineTo(W, y + 105);
        ctx.lineTo(0, y + 15);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(0, 0, W, 10);
      ctx.fillRect(0, H - 26, W, 14);
      bigText('ZUMBA!', 110, 44, '#bef264', '#4c1d95');
      // Scoop neck
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(F, 0, 44, 40, 0, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(F, 0, 46, 42, 0, 0, Math.PI);
      ctx.stroke();
      break;
    }
    default: {
      // Carl: crisp white dress shirt, blue pinstripes, red suspenders (front straps + back X)
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#c7d7f0';
      for (let x = 0; x < W; x += 12) ctx.fillRect(x, 0, 1.5, H);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(F - 58, 0, 18, H);
      ctx.fillRect(F + 40, 0, 18, H);
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 18;
      for (const bx of [0, W]) {
        ctx.beginPath();
        ctx.moveTo(bx - 40, 0);
        ctx.lineTo(bx + 14, H);
        ctx.moveTo(bx + 40, 0);
        ctx.lineTo(bx - 14, H);
        ctx.stroke();
      }
      // Suspender clips
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(F - 60, H - 30, 22, 14);
      ctx.fillRect(F + 38, H - 30, 22, 14);
      // Shirt buttons + chest pocket
      ctx.fillStyle = '#cbd5e1';
      for (let y = 30; y < H; y += 40) {
        ctx.beginPath();
        ctx.arc(F, y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(F + 64, 80, 44, 48);
      break;
    }
  }

  // Soft fabric folds / AO toward the belt & under the arms
  const ao = ctx.createLinearGradient(0, 0, 0, H);
  ao.addColorStop(0, 'rgba(0,0,0,0)');
  ao.addColorStop(0.8, 'rgba(0,0,0,0)');
  ao.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = ao;
  ctx.fillRect(0, 0, W, H);

  const tex = markShared(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  outfitCache.set(racer.id, tex);
  return tex;
}

// =====================================================================================
//  GLASSES
// =====================================================================================

function lensPath(style: string, outer: number, scale = 1): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const N = 40;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    let x = Math.cos(a);
    let y = Math.sin(a);
    let rx = 0.15;
    let ry = 0.12;
    if (style === 'thick') {
      rx = 0.155;
      ry = 0.15;
    } else if (style === 'cateye') {
      rx = 0.155;
      ry = 0.11;
      // Upswept outer-top wing
      const wing = Math.pow(Math.max(0, Math.cos(a - (outer > 0 ? Math.PI * 0.2 : Math.PI * 0.8))), 5);
      x += outer * wing * 0.42;
      y += wing * 0.55;
    } else if (style === 'aviator' || style === 'amber') {
      rx = 0.15;
      ry = 0.13;
      // Teardrop: fuller lower-outer
      if (y < 0) {
        y *= 1 + 0.35 * Math.max(0, outer * x * 0.7 + 0.3);
        x += outer * 0.12 * -y;
      } else {
        y *= 0.8;
      }
    }
    pts.push(new THREE.Vector2(x * rx * scale, y * ry * scale));
  }
  return pts;
}

function buildGlasses(racer: RacerConfig, mats: DriverMaterialFactory, headGroup: THREE.Group) {
  const style = racer.appearance.glasses;
  if (style === 'none') return;
  const env = mats.envMap ?? null;

  if (style === 'mirror') {
    // Big Rick's wraparound fiery orange-gold mirrored sport shades
    const shadeMat = new THREE.MeshPhongMaterial({
      color: 0xd9480f,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.3,
      specular: 0xfef08a,
      shininess: 140,
      envMap: env,
      reflectivity: 0.24,
      combine: THREE.AddOperation,
      side: THREE.DoubleSide,
    });
    mats.register(shadeMat);
    const geo = new THREE.CylinderGeometry(0.535, 0.535, 0.165, 32, 1, true, -0.96, 1.92);
    // Pinch at the centre (nose bridge) & slight lower sport curve
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const centre = Math.exp(-(x * x) / 0.0045);
      pos.setY(i, y * (1 - 0.28 * centre) + (y < 0 ? -0.022 * (1 - centre) : 0));
    }
    geo.computeVertexNormals();
    const shades = new THREE.Mesh(geo, shadeMat);
    shades.scale.set(1.0, 1.0, 0.97);
    shades.position.set(0, 0.115, 0.0);
    const frameMat = mats.makePaintMat(0x111827, 0.25, 0.4, 0.8);
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.02, 6, 32, 1.96), frameMat);
    brow.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.98);
    brow.position.set(0, 0.2, 0);
    brow.scale.set(1, 0.97, 1);
    const lowerRim = new THREE.Mesh(new THREE.TorusGeometry(0.538, 0.012, 6, 32, 1.88), frameMat);
    lowerRim.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.94);
    lowerRim.position.set(0, 0.025, 0);
    lowerRim.scale.set(1, 0.97, 1);
    headGroup.add(shades, brow, lowerRim);
    return;
  }

  const frameColor =
    style === 'cateye' ? 0xf43f7e :
    style === 'amber' ? 0xd4a017 :
    style === 'aviator' ? 0xc9a227 : 0x111827;
  const lensColor =
    style === 'amber' ? 0xf59e0b :
    style === 'cateye' ? 0xfda4af :
    style === 'aviator' ? 0x1e293b : 0xdbeafe;
  const frameMat = mats.makePaintMat(frameColor, style === 'thick' ? 0.3 : 0.12, style === 'thick' ? 0.2 : 0.85, 1.0);
  const lensMat = new THREE.MeshPhongMaterial({
    color: lensColor,
    specular: 0xffffff,
    shininess: 160,
    envMap: env,
    reflectivity: 0.35,
    combine: THREE.AddOperation,
    transparent: true,
    opacity: style === 'thick' ? 0.22 : style === 'aviator' ? 0.88 : 0.58,
    depthWrite: false,
  });

  const pushedUp = style === 'aviator'; // Gary wears his aviators on his forehead
  const lat = pushedUp ? 0.62 : 0.185;
  const thick = style === 'thick' ? 0.034 : style === 'cateye' ? 0.026 : 0.014;
  const group = new THREE.Group();
  for (const s of [-1, 1]) {
    const lensPts = lensPath(style, s);
    const outerPts = lensPts.map((p) => {
      const len = p.length();
      return p.clone().multiplyScalar((len + thick) / Math.max(0.001, len));
    });
    const frameShape = new THREE.Shape(outerPts);
    frameShape.holes.push(new THREE.Path(lensPts.slice().reverse()));
    const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
      depth: style === 'thick' ? 0.045 : 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 4,
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    const lens = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(lensPts)), lensMat);
    lens.position.z = 0.012;
    const holder = new THREE.Group();
    const p = headSurface(lat, s * 0.36, pushedUp ? 0.06 : 0.075);
    holder.position.set(s * 0.19, p.y, p.z);
    holder.rotation.y = s * 0.16;
    if (pushedUp) holder.rotation.x = -0.55;
    holder.add(frame, lens);
    if (style === 'cateye') {
      // Rhinestones on the wing tips
      const gemMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      for (let k = 0; k < 3; k++) {
        const gem = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), gemMat);
        gem.position.set(s * (0.13 + k * 0.025), 0.07 + k * 0.018, 0.03);
        holder.add(gem);
      }
    }
    group.add(holder);
    // Temple arm back to the ear
    const front = new THREE.Vector3(s * 0.345, p.y + (pushedUp ? 0.02 : 0.03), p.z - 0.06);
    const ear = headSurface(pushedUp ? 0.45 : 0.12, s * 1.5, 0.02);
    const len = front.distanceTo(ear);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.03, len), frameMat);
    arm.position.copy(front).add(ear).multiplyScalar(0.5);
    arm.lookAt(ear);
    group.add(arm);
  }
  const bp = headSurface(lat, 0, pushedUp ? 0.07 : 0.1);
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.045, thick * 0.45, 6, 10, Math.PI), frameMat);
  bridge.position.set(0, bp.y + 0.03, bp.z - 0.005);
  if (pushedUp) bridge.rotation.x = -0.55;
  group.add(bridge);
  if (style === 'aviator' || style === 'amber') {
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), frameMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, bp.y + 0.075, bp.z - 0.01);
    if (pushedUp) {
      topBar.position.y -= 0.02;
      topBar.position.z -= 0.03;
    }
    group.add(topBar);
  }
  headGroup.add(group);
}

// =====================================================================================
//  ARMS (2-bone IK so the hands always grip the turning steering wheel)
// =====================================================================================

interface ArmRig {
  group: THREE.Group;
  side: number;
  upper: THREE.Object3D;
  fore: THREE.Object3D;
  hand: THREE.Group;
  L1: number;
  L2: number;
  shoulderLocal: THREE.Vector3;
  target: THREE.Vector3;
}

const _Y = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3();
const _p = new THREE.Vector3();
const _e = new THREE.Vector3();
const _s = new THREE.Vector3();
const _w = new THREE.Vector3();

function solveArm(arm: ArmRig, shoulder: THREE.Vector3, target: THREE.Vector3) {
  _d.copy(target).sub(shoulder);
  const dist = THREE.MathUtils.clamp(_d.length(), 0.05, arm.L1 + arm.L2 - 0.002);
  _d.normalize();
  const a = (arm.L1 * arm.L1 - arm.L2 * arm.L2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, arm.L1 * arm.L1 - a * a));
  // Elbows point out & down
  _p.set(arm.side * 0.9, -0.55, -0.25);
  _p.addScaledVector(_d, -_p.dot(_d)).normalize();
  _e.copy(shoulder).addScaledVector(_d, a).addScaledVector(_p, h);
  _w.copy(shoulder).addScaledVector(_d, dist);

  arm.upper.position.copy(shoulder);
  arm.upper.quaternion.setFromUnitVectors(_Y, _s.copy(_e).sub(shoulder).normalize());
  arm.fore.position.copy(_e);
  const foreDir = _s.copy(_w).sub(_e).normalize();
  arm.fore.quaternion.setFromUnitVectors(_Y, foreDir);
  arm.hand.position.copy(_w).addScaledVector(foreDir, 0.035);
  arm.hand.quaternion.copy(arm.fore.quaternion);
}

const torsoGeoCache = new Map<string, THREE.BufferGeometry>();
function getTorsoGeometry(weightClass: RacerConfig['weightClass'], ts: number): THREE.BufferGeometry {
  const key = `${weightClass}:${ts}`;
  const cached = torsoGeoCache.get(key);
  if (cached) return cached;
  const heavy = weightClass === 'Heavy';
  const prof: [number, number][] = heavy
    ? [[0.36, -0.42], [0.42, -0.2], [0.5, 0.05], [0.53, 0.26], [0.5, 0.46], [0.45, 0.62], [0.38, 0.74], [0.25, 0.83], [0.15, 0.88]]
    : [[0.32, -0.42], [0.36, -0.2], [0.4, 0.05], [0.42, 0.28], [0.42, 0.48], [0.4, 0.62], [0.34, 0.74], [0.22, 0.83], [0.14, 0.88]];
  const geo = markShared(
    new THREE.LatheGeometry(
      prof.map(([rr, y]) => new THREE.Vector2(rr * ts, y)),
      20,
      Math.PI,
      Math.PI * 2,
    ),
  );
  torsoGeoCache.set(key, geo);
  return geo;
}

// =====================================================================================
//  BUILD THE DRIVER
// =====================================================================================

export function buildDriver(racer: RacerConfig, mats: DriverMaterialFactory): DriverRig {
  const app = racer.appearance;
  const id = racer.id;
  const { makeMat, makePaintMat, register } = mats;
  const def = HAIR_DEFS[id] ?? HAIR_DEFS.gary;
  const ts = racer.weightClass === 'Heavy' ? 1.14 : racer.weightClass === 'Light' ? 0.95 : 1.03;

  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 0.96, -0.15);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, -0.05, -0.05);
  driverGroup.add(torsoPivot);

  const skinMat = makeMat(app.skinColor, 0.62, 0.0);
  const outfitTex = getOutfitTexture(racer);
  const outfitMat = makeMat(0xffffff, 0.72, 0.03, outfitTex);
  const sleeveMat = makeMat(0xffffff, 0.72, 0.03, getSleeveTexture(racer));
  const solidOutfitColor =
    id === 'barb' ? 0xc58b3c :
    id === 'gary' ? 0x5d93df :
    id === 'brenda' ? 0x90c8e8 :
    id === 'rick' ? 0xd63a16 :
    id === 'linda' ? 0x0ea5a4 :
    id === 'vern' ? 0x861440 :
    id === 'debra' ? 0x9333ea : 0xf1f5f9;
  const outfitSolidMat = makeMat(solidOutfitColor, 0.72, 0.03);

  // ---------------- Torso (lathe with real silhouette — cached per weight class) ----------------
  const torsoGeo = getTorsoGeometry(racer.weightClass, ts);
  const torso = new THREE.Mesh(torsoGeo, outfitMat);
  torso.scale.set(1.2, 1, 0.84);
  torsoPivot.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.32, 10), skinMat);
  neck.position.set(0, 0.95, 0.0);
  torsoPivot.add(neck);

  // ---------------- Legs (visible thighs & knees in the cockpit) ----------------
  const pantsColor =
    id === 'brenda' ? 0xf9a8d4 :
    id === 'rick' ? 0xc8b38a :
    id === 'carl' ? 0x6b7280 :
    id === 'debra' || id === 'barb' ? 0x1f1d24 :
    id === 'linda' ? 0xf1f5f9 :
    id === 'vern' ? 0xf5f0e6 : 0x3b5b8c;
  const pantsMat = makeMat(pantsColor, 0.8, 0.02);
  for (const s of [-1, 1]) {
    const hip = new THREE.Vector3(s * 0.19 * ts, -0.22, 0.08);
    const knee = new THREE.Vector3(s * 0.25 * ts, 0.02, 0.66);
    const shin = new THREE.Vector3(s * 0.26 * ts, -0.36, 0.92);
    for (const [a, b, r0] of [[hip, knee, 0.15], [knee, shin, 0.12]] as [THREE.Vector3, THREE.Vector3, number][]) {
      const len = a.distanceTo(b);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 0.9 * ts, r0 * ts, len, 10, 1, true), pantsMat);
      seg.position.copy(a).add(b).multiplyScalar(0.5);
      seg.quaternion.setFromUnitVectors(_Y, b.clone().sub(a).normalize());
      driverGroup.add(seg);
    }
    const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.128 * ts, 10, 8), pantsMat);
    kneeBall.position.copy(knee);
    driverGroup.add(kneeBall);
  }

  // ---------------- Head ----------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.38, 0.03);
  torsoPivot.add(headGroup);

  const faces = getFaceSet(racer);
  const faceMat = new THREE.MeshStandardMaterial({ map: faces.happy, roughness: 0.58, metalness: 0 });
  register(faceMat);
  const headMesh = new THREE.Mesh(getHeadGeometry(), [faceMat, skinMat]);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Sculpted nose
  const noseSize = id === 'rick' ? 0.105 : id === 'carl' ? 0.09 : id === 'barb' || id === 'linda' ? 0.075 : 0.085;
  const noseP = headSurface(-0.075, 0, -0.035);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(noseSize, 12, 8), skinMat);
  nose.scale.set(1.0, 0.92, id === 'carl' ? 1.35 : 1.12);
  nose.position.copy(noseP);
  headGroup.add(nose);
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(noseSize * 0.55, 8, 6), skinMat);
    wing.position.copy(noseP).add(new THREE.Vector3(s * noseSize * 0.75, -noseSize * 0.35, -noseSize * 0.25));
    headGroup.add(wing);
  }

  // Ears with inner concha
  const earInnerMat = makeMat(new THREE.Color(app.skinColor).multiplyScalar(0.78).getHex(), 0.7, 0);
  for (const s of [-1, 1]) {
    const ep = headSurface(0.02, s * Math.PI * 0.5, -0.02);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), skinMat);
    ear.scale.set(0.42, 1.0, 0.72);
    ear.position.copy(ep);
    ear.rotation.y = s * 0.35;
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), earInnerMat);
    inner.scale.set(0.3, 1.0, 0.65);
    inner.position.copy(ep).add(new THREE.Vector3(s * 0.035, 0, 0.01));
    inner.rotation.y = s * 0.35;
    headGroup.add(ear, inner);
  }

  // Earrings
  if (app.earringColor) {
    for (const s of [-1, 1]) {
      const ep = headSurface(-0.22, s * Math.PI * 0.5, 0.03);
      if (id === 'linda') {
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), makePaintMat(0xfdfaf3, 0.08, 0.3, 1.2));
        pearl.position.copy(ep);
        headGroup.add(pearl);
      } else {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 16), makePaintMat(app.earringColor, 0.1, 0.95, 1.4));
        hoop.position.copy(ep).add(new THREE.Vector3(0, -0.09, 0));
        hoop.rotation.y = Math.PI / 2;
        headGroup.add(hoop);
      }
    }
  }

  // ---------------- Hair ----------------
  let combOver: THREE.Mesh | undefined;
  let ponytail: THREE.Mesh | undefined;
  const hairTex = getHairTexture(id, def);
  const hairMat = new THREE.MeshStandardMaterial({ map: hairTex, roughness: 0.62, metalness: 0.02 });
  register(hairMat);
  const { geo: shellGeo, puffs } = buildHairShell(id, def);
  const hairShell = new THREE.Mesh(shellGeo, hairMat);
  const hairBouncer = new THREE.Group();
  hairBouncer.add(hairShell);
  headGroup.add(hairBouncer);
  const hairColorSolid = new THREE.Color(def.palette[0]).getHex();

  if (id === 'gary') {
    // Windswept comb-over: sculpted combed locks swooping smoothly across and fluttering back in the breeze!
    const lockGroup = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const lon = -1.2 + t * 2.2;
        const lat = 0.8 + Math.sin(t * Math.PI) * 0.36 - k * 0.09;
        const lift = 0.018 + Math.sin(t * Math.PI) * 0.04 + Math.pow(t, 2.2) * 0.08;
        const pt = hairSurfacePoint(def, puffs, dirFromLatLon(lat, lon), lift);
        if (t > 0.65) {
          const tail = t - 0.65;
          pt.x += tail * 0.34;
          pt.y += tail * (0.04 - k * 0.04);
          pt.z -= tail * 0.24;
        }
        pts.push(pt);
      }
      const geo = taperedTube(new THREE.CatmullRomCurve3(pts), 16, 6, (t) => 0.056 * (1 - t * 0.72) + 0.012, 0.52);
      lockGroup.add(new THREE.Mesh(geo, hairMat));
    }
    mergeStaticChildrenByMaterial(lockGroup);
    combOver = new THREE.Mesh(new THREE.BufferGeometry(), hairMat);
    combOver.add(lockGroup);
    headGroup.add(combOver);
  } else if (id === 'brenda') {
    // Pink foam rollers nestled into the curls
    const curlerMat = makeMat(0xf45ca8, 0.5, 0.02);
    const coreMat = makeMat(0xffd1e8, 0.5, 0.02);
    const curlerGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.24, 10);
    const coreGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.26, 8);
    const spots: [number, number][] = [
      [1.25, 0], [1.0, 0.0], [0.95, 0.55], [0.95, -0.55], [0.7, 1.05], [0.7, -1.05],
      [0.6, 2.0], [0.6, -2.0], [0.9, 2.7], [0.95, Math.PI], [0.4, 1.6], [0.4, -1.6],
    ];
    for (const [lat, lon] of spots) {
      const n = dirFromLatLon(lat, lon);
      const p = hairSurfacePoint(def, puffs, n, 0.02);
      const curler = new THREE.Mesh(curlerGeo, curlerMat);
      curler.add(new THREE.Mesh(coreGeo, coreMat));
      curler.position.copy(p);
      // Axis tangent to the scalp, running side-to-side
      const tangent = new THREE.Vector3(Math.cos(lon), 0, -Math.sin(lon)).normalize();
      curler.quaternion.setFromUnitVectors(_Y, tangent);
      hairBouncer.add(curler);
    }
  } else if (id === 'linda') {
    // Glossy hot-pink tennis visor
    const visorMat = new THREE.MeshPhongMaterial({
      color: 0xff3b9a,
      specular: 0xffffff,
      shininess: 90,
      transparent: true,
      opacity: 0.86,
      envMap: mats.envMap ?? null,
      reflectivity: 0.2,
      combine: THREE.AddOperation,
      side: THREE.DoubleSide,
    });
    register(visorMat);
    const bandR = hairSurfacePoint(def, puffs, dirFromLatLon(0.55, Math.PI / 2)).x + 0.01;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(bandR, bandR * 1.02, 0.1, 24, 1, true), visorMat);
    band.scale.set(1, 1, 0.97);
    band.position.set(0, headSurface(0.6, 0).y - 0.02, -0.01);
    band.rotation.x = -0.12;
    const brim = new THREE.Mesh(new THREE.RingGeometry(bandR * 0.98, bandR + 0.26, 24, 1, -0.15, Math.PI + 0.3), visorMat);
    brim.rotation.x = -Math.PI / 2 + 0.25;
    brim.rotation.z = Math.PI;
    brim.position.set(0, band.position.y - 0.02, 0.02);
    brim.scale.set(1, 0.97, 1);
    headGroup.add(band, brim);
  } else if (id === 'vern') {
    // Low silver ponytail + scrunchie
    const start = hairSurfacePoint(def, puffs, dirFromLatLon(-0.15, Math.PI), -0.01);
    const curve = new THREE.CatmullRomCurve3([
      start,
      start.clone().add(new THREE.Vector3(0, -0.12, -0.14)),
      start.clone().add(new THREE.Vector3(0.02, -0.34, -0.2)),
      start.clone().add(new THREE.Vector3(0.0, -0.52, -0.16)),
    ]);
    ponytail = new THREE.Mesh(taperedTube(curve, 14, 8, (t) => 0.1 * (1 - t) * (0.6 + 0.6 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5)) + 0.01), hairMat);
    const pivot = start.clone();
    ponytail.geometry.translate(-pivot.x, -pivot.y, -pivot.z);
    ponytail.position.copy(pivot);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.03, 6, 12), makeMat(0x111827, 0.6, 0.05));
    tie.position.set(0, -0.05, -0.06);
    tie.rotation.x = 0.6;
    ponytail.add(tie);
    headGroup.add(ponytail);
    // Salt-and-pepper beard along the jaw + chin
    const beardDef: HairDef = {
      front: -0.52, side: 0.1, back: -0.1, bald: undefined,
      T: () => 0.035,
      puffs: { count: 120, radius: 0.18, amp: 0.022, seed: 91 },
      tex: 'straight',
      palette: ['#8d9198', '#b3b7bd', '#e6e8eb', '#5a5e64'],
      paintAlpha: 1,
    };
    const beardGeo = new THREE.SphereGeometry(1, 18, 12);
    const bp = beardGeo.attributes.position as THREE.BufferAttribute;
    const bPuffs = buildPuffs(beardDef);
    const nn = new THREE.Vector3();
    const out = new THREE.Vector3();
    for (let i = 0; i < bp.count; i++) {
      nn.fromBufferAttribute(bp, i).normalize();
      const lat = Math.asin(nn.y);
      const lon = Math.atan2(nn.x, nn.z);
      // Beard region: chin below the mouth + jawline up to the sideburns, front half only
      const chin = smoothstep(-0.48, -0.58, lat) * smoothstep(1.2, 0.9, Math.abs(lon));
      const jaw = smoothstep(0.5, 0.75, Math.abs(lon)) * smoothstep(1.75, 1.45, Math.abs(lon)) * smoothstep(0.05, -0.12, lat);
      const m = Math.min(1, chin + jaw) * smoothstep(-1.25, -1.0, lat) * (nn.z > -0.2 ? 1 : 0);
      const t = m * (0.035 + (bPuffs ? puffValue(bPuffs, nn) : 0)) - (1 - m) * 0.06;
      headPoint(nn, HEAD_R + t, out);
      bp.setXYZ(i, out.x, out.y, out.z);
    }
    beardGeo.computeVertexNormals();
    fixSphereSeams(beardGeo, 18, 12);
    const beardMat = new THREE.MeshStandardMaterial({ map: getHairTexture('vern-beard', beardDef), roughness: 0.75 });
    register(beardMat);
    headGroup.add(new THREE.Mesh(beardGeo, beardMat));
    // Mustache (sits cleanly above his cocky gold-tooth smile)
    const stachePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const lon = -0.52 + t * 1.04;
      stachePts.push(headSurface(-0.22 - Math.abs(lon) * 0.22, lon, 0.014));
    }
    headGroup.add(new THREE.Mesh(
      taperedTube(new THREE.CatmullRomCurve3(stachePts), 14, 6, (t) => 0.015 + 0.022 * Math.sin(t * Math.PI)),
      beardMat,
    ));
  } else if (id === 'debra') {
    // Neon lime sweatband
    const bandMat = makeMat(0xa3e635, 0.7, 0.0);
    const bandY = headSurface(0.62, 0).y;
    const bandR = HEAD_R * Math.cos(0.5) + 0.08;
    const band = new THREE.Mesh(new THREE.TorusGeometry(bandR, 0.055, 8, 24), bandMat);
    band.rotation.x = Math.PI / 2 - 0.3;
    band.position.set(0, bandY - 0.07, -0.02);
    band.scale.set(1.0, 0.97, 1.4);
    headGroup.add(band);
  }

  if (app.mustache) {
    // Big Rick's legendary handlebar mustache
    const stacheMat = makeMat(0x4a2c17, 0.7, 0.02, getHairTexture('rick-stache', {
      ...HAIR_DEFS.rick,
      palette: ['#4a2c17', '#6b4226', '#8a5a36', '#2a170b'],
    }));
    for (const s of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const lon = s * (0.02 + t * 0.62);
        const lat = -0.26 - Math.sin(t * Math.PI * 0.8) * 0.12 + Math.pow(t, 3) * 0.32;
        pts.push(headSurface(lat, lon, 0.02 + t * 0.03));
      }
      const geo = taperedTube(new THREE.CatmullRomCurve3(pts), 22, 10, (t) => 0.055 * Math.pow(1 - t, 0.7) + 0.012 * Math.sin(t * Math.PI) + 0.006);
      headGroup.add(new THREE.Mesh(geo, stacheMat));
    }
  }

  buildGlasses(racer, mats, headGroup);

  // ---------------- Collars, jewellery & props ----------------
  if (id === 'gary' || id === 'carl' || id === 'vern') {
    const collarMat = id === 'gary' ? makeMat(0xf8fafc, 0.7, 0.02) : id === 'carl' ? makeMat(0xffffff, 0.6, 0.02) : outfitSolidMat;
    for (const s of [-1, 1]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.16), collarMat);
      flap.position.set(s * 0.1, 0.87, 0.14);
      flap.rotation.set(0.9, s * 0.5, s * (id === 'vern' ? 0.9 : 0.55));
      torsoPivot.add(flap);
    }
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.18, 0.1, 18, 1, true), collarMat);
    band.position.set(0, 0.88, -0.02);
    torsoPivot.add(band);
  }
  if (id === 'carl') {
    // Navy tie + pocket protector with pens
    const tieMat = makeMat(app.tieColor ?? 0x1d4ed8, 0.5, 0.05);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), tieMat);
    knot.position.set(0, 0.84, 0.25);
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.42, 4), tieMat);
    blade.rotation.y = Math.PI / 4;
    blade.scale.set(1, 1, 0.3);
    blade.position.set(0, 0.6, 0.33);
    blade.rotation.x = -0.25;
    torsoPivot.add(knot, blade);
    const protector = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.02), makeMat(0xffffff, 0.3, 0.0));
    protector.position.set(0.2 * ts, 0.5, 0.33);
    protector.rotation.y = 0.45;
    torsoPivot.add(protector);
    [0x1d4ed8, 0xdc2626, 0x111827].forEach((col, k) => {
      const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 6), makeMat(col, 0.4, 0.2));
      pen.position.set(0.17 * ts + k * 0.025, 0.57, 0.335 - k * 0.012);
      torsoPivot.add(pen);
    });
  }
  if (id === 'brenda') {
    const lapelMat = makeMat(0xf8fafc, 0.9, 0.0);
    for (const s of [-1, 1]) {
      const pts = [
        new THREE.Vector3(s * 0.2, 0.86, -0.08),
        new THREE.Vector3(s * 0.2, 0.8, 0.18),
        new THREE.Vector3(s * 0.08, 0.55, 0.33),
        new THREE.Vector3(-s * 0.02, 0.32, 0.36),
      ];
      torsoPivot.add(new THREE.Mesh(taperedTube(new THREE.CatmullRomCurve3(pts), 14, 8, (t) => 0.06 * (1 - t * 0.5)), lapelMat));
    }
  }
  if (id === 'linda') {
    const popMat = makeMat(0xec4899, 0.5, 0.05);
    const pop = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.2, 20, 1, true, Math.PI * 0.15, Math.PI * 1.7), popMat);
    pop.material.side = THREE.DoubleSide;
    pop.position.set(0, 0.92, -0.02);
    torsoPivot.add(pop);
  }
  if (id === 'gary') {
    const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.2, 4, 10), makeMat(0x13294b, 0.6, 0.05));
    pack.rotation.z = Math.PI / 2 + 0.5;
    pack.position.set(0.16, 0.22, 0.38 * ts);
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.01), makePaintMat(0xcbd5e1, 0.2, 0.8, 1));
    zip.rotation.z = 0.5;
    zip.position.set(0.16, 0.24, 0.46 * ts);
    torsoPivot.add(pack, zip);
  }
  if (id === 'rick') {
    // BBQ tongs poking out of the apron pocket
    const tongMat = makePaintMat(0xe2e8f0, 0.1, 0.95, 1.2);
    for (const s of [-1, 1]) {
      const tong = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.34, 0.012), tongMat);
      tong.position.set(0.12 + s * 0.015, 0.02, 0.5);
      tong.rotation.z = -0.35 + s * 0.06;
      torsoPivot.add(tong);
    }
  }
  if (app.goldChain) {
    const chainMat = makePaintMat(0xfacc15, 0.08, 0.95, 1.4);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const frontPull = Math.max(0, Math.cos(a));
      pts.push(new THREE.Vector3(Math.sin(a) * 0.23, 0.86 - frontPull * 0.24, Math.cos(a) * 0.26 + frontPull * 0.14));
    }
    const chain = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 24, 0.024, 6, true), chainMat);
    const medal = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.02, 12), chainMat);
    medal.rotation.x = Math.PI / 2 - 0.35;
    medal.position.set(0, 0.6, 0.4);
    torsoPivot.add(chain, medal);
  }
  if (id === 'barb') {
    const pearlMat = makePaintMat(0xfdf8ee, 0.08, 0.3, 1.2);
    const pearlGeo = new THREE.SphereGeometry(0.024, 6, 5);
    for (let i = 0; i < 17; i++) {
      const a = -1.35 + (i / 16) * 2.7;
      const pearl = new THREE.Mesh(pearlGeo, pearlMat);
      pearl.position.set(Math.sin(a) * 0.2, 0.84 - Math.cos(a) * 0.1, Math.cos(a) * 0.2 + 0.03);
      torsoPivot.add(pearl);
    }
  }

  // ---------------- Steering wheel (turns with input) ----------------
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(0, 0.36, 0.63);
  wheelPivot.rotation.x = -0.45;
  const wheelSpin = new THREE.Group();
  wheelPivot.add(wheelSpin);
  const gripMat = makeMat(0x16181d, 0.7, 0.05);
  const hubMat = makePaintMat(racer.accentHex, 0.2, 0.4, 1.0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.042, 8, 20), gripMat);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), hubMat);
  hub.rotation.x = Math.PI / 2;
  wheelSpin.add(rim, hub);
  const spokeMat = makePaintMat(0x94a3b8, 0.2, 0.8, 1);
  for (const a of [Math.PI / 2 + 0.0, Math.PI * 1.15, -Math.PI * 0.15]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.025), spokeMat);
    spoke.position.set(Math.cos(a + Math.PI) * 0.15, Math.sin(a + Math.PI) * 0.15, 0);
    spoke.rotation.z = a + Math.PI;
    wheelSpin.add(spoke);
  }
  const topMark = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.09), makeMat(0xfacc15, 0.4, 0.1));
  topMark.position.set(0, 0.27, 0);
  wheelSpin.add(topMark);
  driverGroup.add(wheelPivot);

  // ---------------- Arms with IK ----------------
  const longSleeve = id === 'barb' || id === 'brenda' || id === 'linda' || id === 'vern' || id === 'carl';
  const gloveMat =
    id === 'vern' ? makeMat(0x18181b, 0.4, 0.15) :
    id === 'barb' ? makeMat(0xb91c1c, 0.35, 0.1) :
    id === 'linda' ? makeMat(0xf9a8d4, 0.6, 0.02) : skinMat;
  const L1 = 0.37;
  const L2 = 0.35;

  const buildArm = (side: number): ArmRig => {
    const group = new THREE.Group();
    const upperG = new THREE.Group();
    const sleeveR = 0.125 * ts;
    if (longSleeve) {
      const g = new THREE.CylinderGeometry(0.11 * ts, sleeveR, L1, 10, 1, true);
      g.translate(0, L1 / 2, 0);
      upperG.add(new THREE.Mesh(g, sleeveMat));
    } else {
      const skinG = new THREE.CylinderGeometry(0.085 * ts, 0.1 * ts, L1, 10, 1, true);
      skinG.translate(0, L1 / 2, 0);
      upperG.add(new THREE.Mesh(skinG, skinMat));
      const slv = new THREE.CylinderGeometry(0.13 * ts, sleeveR + 0.01, L1 * 0.55, 10, 1, true);
      slv.translate(0, L1 * 0.275, 0);
      upperG.add(new THREE.Mesh(slv, sleeveMat));
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.128 * ts, 0.014, 6, 12), outfitSolidMat);
      hem.rotation.x = Math.PI / 2;
      hem.position.y = L1 * 0.55;
      upperG.add(hem);
    }
    const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(sleeveR + 0.02, 10, 8), outfitSolidMat);
    upperG.add(shoulderBall);

    const foreG = new THREE.Group();
    const foreMat = longSleeve ? sleeveMat : skinMat;
    const fg = new THREE.CylinderGeometry(0.075 * ts, longSleeve ? 0.105 * ts : 0.085 * ts, L2, 10, 1, true);
    fg.translate(0, L2 / 2, 0);
    foreG.add(new THREE.Mesh(fg, foreMat));
    if (longSleeve) {
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.085 * ts, 0.085 * ts, 0.06, 10), id === 'brenda' ? makeMat(0xf8fafc, 0.9, 0) : outfitSolidMat);
      cuff.position.y = L2 - 0.03;
      foreG.add(cuff);
    }
    if (id === 'debra') {
      const wb = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.08, 10), makeMat(0x84cc16, 0.75, 0.0));
      wb.position.y = L2 - 0.05;
      foreG.add(wb);
    }
    if (id === 'vern') {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 10), makePaintMat(0xfacc15, 0.1, 0.95, 1.4));
      watch.position.y = L2 - 0.08;
      foreG.add(watch);
    }
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(longSleeve ? 0.108 * ts : 0.088 * ts, 8, 7), longSleeve ? outfitSolidMat : skinMat);
    foreG.add(elbow);

    // Mitten-fist with thumb wrapped around the rim
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), gloveMat);
    palm.scale.set(1.0, 1.15, 0.92);
    palm.position.y = 0.04;
    const knuckles = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.1, 3, 6), gloveMat);
    knuckles.rotation.z = Math.PI / 2;
    knuckles.position.set(0, 0.1, 0.05);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.07, 3, 6), gloveMat);
    thumb.position.set(-side * 0.07, 0.06, 0.04);
    thumb.rotation.z = side * 0.9;
    hand.add(palm, knuckles, thumb);
    if (id === 'vern' || id === 'barb') {
      const cuffRing = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.05, 8), gloveMat);
      cuffRing.position.y = -0.04;
      hand.add(cuffRing);
    }

    // Merge static sub-meshes within each rigid arm bone!
    mergeStaticChildrenByMaterial(upperG);
    mergeStaticChildrenByMaterial(foreG);
    mergeStaticChildrenByMaterial(hand);

    group.add(upperG, foreG, hand);
    return {
      group,
      side,
      upper: upperG,
      fore: foreG,
      hand,
      L1,
      L2,
      shoulderLocal: new THREE.Vector3(side * 0.44 * ts, 0.7, 0.0),
      target: new THREE.Vector3(),
    };
  };

  const armL = buildArm(1);
  const armR = buildArm(-1);
  driverGroup.add(armL.group, armR.group);

  // Merge static sub-meshes per rigid driver pivot (~70 meshes -> ~14 draw calls, 100% identical animations!)
  const headExclude = new Set<THREE.Object3D>([hairBouncer]);
  if (ponytail) headExclude.add(ponytail);
  if (combOver) headExclude.add(combOver);
  const hairExclude = new Set<THREE.Object3D>();
  if (combOver) hairExclude.add(combOver);
  if (ponytail) hairExclude.add(ponytail);

  mergeStaticChildrenByMaterial(
    driverGroup,
    new Set<THREE.Object3D>([torsoPivot, wheelPivot, armL.group, armR.group]),
  );
  mergeStaticChildrenByMaterial(torsoPivot, new Set<THREE.Object3D>([headGroup]));
  mergeStaticChildrenByMaterial(headGroup, headExclude);
  mergeStaticChildrenByMaterial(hairBouncer, hairExclude);
  mergeStaticChildrenByMaterial(wheelSpin);

  // ---------------- Pose solver ----------------
  const gripLocal = new THREE.Vector3();
  const wheelMatrix = new THREE.Matrix4();
  const shoulderTmp = new THREE.Vector3();
  const desired = new THREE.Vector3();
  let blinkTimer = 1.5 + Math.random() * 3;
  let blinkHold = 0;
  let currentFace: THREE.Texture = faces.happy;
  let hairVel = 0;
  let hairOff = 0;
  let wasGrounded = true;

  wheelPivot.updateMatrix();
  wheelPivot.matrixAutoUpdate = false;
  const arms: readonly [ArmRig, ArmRig] = [armL, armR];

  const pose = (p: DriverPoseParams, snap: boolean) => {
    const k = snap ? 1 : 1 - Math.pow(0.0001, p.dt);
    const celebrate = !p.isGrounded || p.isBoosting || p.trickTimer > 0;
    const panic = p.spinoutTimer > 0 || p.squishTimer > 0 || p.hitFlash > 0;

    // Steering wheel turns with input
    wheelSpin.rotation.z = THREE.MathUtils.lerp(wheelSpin.rotation.z, -p.steer * 0.75 - p.driftDir * 0.35, snap ? 1 : 0.3);
    if (!celebrate && !panic) {
      wheelSpin.updateMatrix();
      wheelMatrix.multiplyMatrices(wheelPivot.matrix, wheelSpin.matrix);
    }

    // Torso lean into corners, slight forward crouch when boosting
    torsoPivot.rotation.z = THREE.MathUtils.lerp(torsoPivot.rotation.z, -p.steer * 0.16 - p.driftDir * 0.12, snap ? 1 : 0.18);
    torsoPivot.rotation.x = THREE.MathUtils.lerp(torsoPivot.rotation.x, p.isBoosting ? 0.1 : panic ? -0.12 : 0, snap ? 1 : 0.12);
    torsoPivot.updateMatrix();

    // Head looks into the corner + speed bob
    headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, p.steer * 0.38 + p.driftDir * 0.18, snap ? 1 : 0.15);
    headGroup.rotation.z = THREE.MathUtils.lerp(headGroup.rotation.z, panic ? Math.sin(p.time * 18) * 0.15 : 0, snap ? 1 : 0.2);
    headGroup.position.y = 1.38 + Math.sin(p.time * 13) * Math.min(0.02, Math.abs(p.speed) * 0.0006);

    for (let ai = 0; ai < 2; ai++) {
      const arm = arms[ai];
      if (celebrate) {
        // Fist-pump!
        const pump = Math.sin(p.time * 9 + arm.side) * 0.08;
        desired.set(arm.side * 0.62 * ts, 1.62 + pump, 0.22);
        desired.applyMatrix4(torsoPivot.matrix);
      } else if (panic) {
        // Hands to cheeks — "OH NO!"
        desired.set(arm.side * 0.4, 1.26, 0.36);
        desired.applyMatrix4(torsoPivot.matrix);
      } else {
        gripLocal.set(arm.side * 0.235, 0.12, 0.02);
        desired.copy(gripLocal).applyMatrix4(wheelMatrix);
      }
      if (snap) arm.target.copy(desired);
      else arm.target.lerp(desired, Math.min(1, k * 1.6));
      shoulderTmp.copy(arm.shoulderLocal).applyMatrix4(torsoPivot.matrix);
      solveArm(arm, shoulderTmp, arm.target);
    }

    // Facial expressions: blink & shock
    let face: THREE.Texture = faces.happy;
    if (panic) face = faces.shock;
    else if (!snap) {
      blinkTimer -= p.dt;
      if (blinkTimer <= 0) {
        blinkHold = 0.13;
        blinkTimer = 2 + Math.random() * 3.5;
      }
      if (blinkHold > 0) {
        blinkHold -= p.dt;
        face = faces.blink;
      }
    }
    if (face !== currentFace) {
      faceMat.map = face;
      currentFace = face;
    }

    // Bouncy hair (spring) — big perms & afros jiggle on landings and bumps
    if (!snap) {
      if (p.isGrounded && !wasGrounded) hairVel -= 2.4;
      wasGrounded = p.isGrounded;
      const accel = -hairOff * 140 - hairVel * 9 + Math.sin(p.time * 21) * Math.min(1, Math.abs(p.speed) * 0.02) * 0.9;
      hairVel += accel * p.dt;
      hairOff += hairVel * p.dt;
      hairOff = THREE.MathUtils.clamp(hairOff, -0.12, 0.12);
      const bouncy = id === 'barb' || id === 'debra' || id === 'carl' || id === 'brenda' ? 1 : 0.35;
      hairBouncer.scale.set(1 - hairOff * 0.3 * bouncy, 1 + hairOff * bouncy, 1 - hairOff * 0.3 * bouncy);
      if (combOver) combOver.rotation.z = Math.sin(p.time * 24) * Math.min(0.12, Math.abs(p.speed) * 0.003) - Math.min(0.15, Math.abs(p.speed) * 0.002);
      if (ponytail) {
        ponytail.rotation.x = -Math.min(0.6, Math.abs(p.speed) * 0.012) + Math.sin(p.time * 11) * 0.06;
        ponytail.rotation.z = Math.sin(p.time * 7) * 0.12 - p.steer * 0.25;
      }
    }
  };

  // Initial snapped pose so studio portraits show hands on the wheel
  pose({ dt: 0.016, time: 0, speed: 0, steer: 0, driftDir: 0, isBoosting: false, isGrounded: true, spinoutTimer: 0, trickTimer: 0, hitFlash: 0, squishTimer: 0 }, true);

  return {
    driverGroup,
    torsoPivot,
    headGroup,
    leftArm: armL.group,
    rightArm: armR.group,
    combOver,
    ponytail,
    update: (p) => pose(p, false),
  };
}

/** Utility used by the kart builder: solid hair colour for matching accents (e.g., brows). */
export function getHairBaseColor(id: string): number {
  return new THREE.Color((HAIR_DEFS[id] ?? HAIR_DEFS.gary).palette[0]).getHex();
}
