import * as THREE from 'three';
import { RacerConfig } from '../data/racers';
import { markShared } from '../utils/dispose';
import { mergeStaticChildrenByMaterial } from '../utils/meshMerge';

// =====================================================================================
//  MIDLIFE KART v4.1 — Pixar-Caricature 3D Character Studio
//  Anatomically sculpted heads, real 3D glossy eyes/lids/brows/noses/mouths,
//  multi-lock sculpted hair silhouettes, snug Option A shades, and 2-bone IK arms.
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

// =====================================================================================
//  SCULPTED ANATOMICAL 3D HEAD ARCHETYPES
//  Real recessed eye sockets, overhanging brow ridges, cheekbones, jaws & chins!
// =====================================================================================

type HeadShape = 'dadSquare' | 'heavyGrill' | 'nerdyGaunt' | 'glamHeart' | 'wideEyed';

const HEAD_SHAPES: Record<string, HeadShape> = {
  barb: 'glamHeart',
  gary: 'dadSquare',
  brenda: 'wideEyed',
  rick: 'heavyGrill',
  linda: 'glamHeart',
  vern: 'dadSquare',
  debra: 'glamHeart',
  carl: 'nerdyGaunt',
};

const HEAD_R = 0.5;
const HEAD_SCALE = new THREE.Vector3(1.0, 1.09, 0.98);
const PX_PER_RAD = 512 / Math.PI; // face texture: 512px == 180° (front hemisphere)

/** Maps a unit direction + radius onto an anatomically sculpted caricature skull. */
function headPoint(
  n: THREE.Vector3,
  r: number,
  shape: HeadShape = 'dadSquare',
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const lat = Math.asin(Math.max(-1, Math.min(1, n.y)));
  const lon = Math.atan2(n.x, n.z);
  const absLon = Math.abs(lon);
  const front = smoothstep(-0.15, 0.42, n.z);
  const sc = r / HEAD_R;

  let rad = r;

  // 1. Recessed orbital eye sockets (so real 3D eyeballs sit INSIDE the skull!)
  const sockDepth =
    shape === 'wideEyed' ? 0.068 :
    shape === 'nerdyGaunt' ? 0.066 :
    shape === 'dadSquare' ? 0.062 : 0.056;
  const sockG = Math.exp(-((lat - 0.165) ** 2) / 0.030 - ((absLon - 0.355) ** 2) / 0.042) * front;
  rad -= sockDepth * sockG * sc;

  // 2. Projecting supraorbital brow ridge overhanging the sockets
  const browAmt =
    shape === 'dadSquare' ? 0.048 :
    shape === 'heavyGrill' ? 0.046 :
    shape === 'nerdyGaunt' ? 0.044 : 0.024;
  const browG = Math.exp(-((lat - 0.345) ** 2) / 0.017 - (absLon ** 2) / 0.36) * front;
  rad += browAmt * browG * sc;

  // 3. Sculpted zygomatic cheekbones
  const cheekAmt =
    shape === 'glamHeart' ? 0.048 :
    shape === 'wideEyed' ? 0.046 :
    shape === 'heavyGrill' ? 0.052 :
    shape === 'dadSquare' ? 0.040 : 0.022;
  const cheekG = Math.exp(-((lat + 0.055) ** 2) / 0.040 - ((absLon - 0.56) ** 2) / 0.075) * front;
  rad += cheekAmt * cheekG * sc;

  // 4. Mouth muzzle / philtrum fullness so 3D lips sit on organic anatomy
  const muzzleG = Math.exp(-((lat + 0.34) ** 2) / 0.042 - (absLon ** 2) / 0.16) * front;
  rad += 0.026 * muzzleG * sc;

  out.copy(n).multiplyScalar(rad);

  // 5. Character-specific jaw, chin, jowl & cranium silhouette
  const chinG = Math.exp(-((lat + 0.62) ** 2) / 0.052 - (absLon ** 2) / 0.13) * front;
  const jawG = Math.exp(-((lat + 0.42) ** 2) / 0.068 - ((absLon - 0.62) ** 2) / 0.12);

  if (shape === 'dadSquare') {
    // Broad chiseled midlife-dad square jaw + strong protruding chin with subtle cleft!
    out.x *= 1 + 0.085 * jawG;
    out.z += 0.082 * chinG * sc;
    out.y -= 0.024 * chinG * sc;
    // Slight masculine temple flatness
    const temple = Math.exp(-((lat - 0.25) ** 2) / 0.06 - ((absLon - 1.15) ** 2) / 0.14);
    out.x *= 1 - 0.032 * temple;
    // Subtle chin cleft
    const cleft = Math.exp(-((lat + 0.65) ** 2) / 0.015 - (lon * lon) / 0.008) * front;
    out.z -= 0.012 * cleft * sc;
  } else if (shape === 'heavyGrill') {
    // Wide hearty BBQ-boss barrel jaw & full cheeks
    out.x *= 1.06 + 0.105 * jawG;
    out.z += 0.088 * chinG * sc;
    out.y -= 0.026 * chinG * sc;
  } else if (shape === 'nerdyGaunt') {
    // Wide bald brainy dome + hollow pinched cheeks + sharp stressed chin
    const dome = smoothstep(0.28, 0.85, lat);
    out.x *= 1 + 0.055 * dome;
    const hollow = Math.exp(-((lat + 0.26) ** 2) / 0.048 - ((absLon - 0.60) ** 2) / 0.085) * front;
    out.x *= 1 - 0.065 * hollow;
    out.x *= 1 - 0.08 * smoothstep(-0.22, -0.78, lat);
    out.z += 0.072 * chinG * sc;
    out.y -= 0.036 * chinG * sc;
  } else if (shape === 'glamHeart') {
    // Sculpted high cheekbones tapering into a sleek heart-shaped jawline & dainty chin
    out.x *= 1 - 0.085 * smoothstep(-0.14, -0.76, lat) * smoothstep(0.22, 0.88, absLon);
    out.z += 0.052 * chinG * sc;
    out.y -= 0.016 * chinG * sc;
  } else {
    // wideEyed (Brenda): tall startled forehead, plump rosy cheeks, petite chin
    out.x *= 1 - 0.065 * smoothstep(-0.18, -0.75, lat) * smoothstep(0.25, 0.85, absLon);
    out.z += 0.044 * chinG * sc;
  }

  // Natural gentle taper at back of skull
  if (n.z < 0) out.z *= 0.94;

  out.multiply(HEAD_SCALE);
  return out;
}

function dirFromLatLon(lat: number, lon: number, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
}

/** Point on the sculpted head surface at the given latitude / longitude (0 lon = straight ahead). */
function headSurface(lat: number, lon: number, extra = 0, shape: HeadShape = 'dadSquare'): THREE.Vector3 {
  return headPoint(dirFromLatLon(lat, lon), HEAD_R + extra, shape);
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

/** Tube with a per-ring radius function (tapered hair locks, brows, lips, mustaches, ponytails). */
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
    const r = Math.max(0.0005, radiusFn(t));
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
  // Start & end caps
  const start = curve.getPointAt(0);
  const ci0 = pos.length / 3;
  pos.push(start.x, start.y, start.z);
  uv.push(0.5, 0);
  for (let j = 0; j < radial; j++) idx.push(ci0, j + 1, j);

  const end = curve.getPointAt(1);
  const ci1 = pos.length / 3;
  const lastRing = segs * (radial + 1);
  pos.push(end.x, end.y, end.z);
  uv.push(0.5, 1);
  for (let j = 0; j < radial; j++) idx.push(ci1, lastRing + j, lastRing + j + 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// =====================================================================================
//  HAIR FIELD DEFINITIONS (shared by the base hair cap + sculpted 3D locks)
// =====================================================================================

type HairTex = 'curly' | 'straight' | 'afro' | 'wild';

interface HairDef {
  front: number;
  side: number;
  back: number;
  bald?: number;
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
    // Sleek glossy Option A skyscraper HOA beehive perm with classic salon taper!
    front: 0.56, side: 0.36, back: -1.04,
    T: (n, lat) =>
      0.10 +
      0.58 * Math.pow(up(n), 1.15) +
      0.18 * backOf(n) +
      0.13 * Math.abs(n.x) * smoothstep(-0.3, 0.55, lat) * (1 - 0.32 * Math.pow(up(n), 1.4)) +
      0.11 * Math.max(0, n.z) * smoothstep(0.32, 0.78, lat),
    puffs: { count: 90, radius: 0.38, amp: 0.036, seed: 11 },
    tex: 'straight',
    palette: ['#d4a446', '#f2d682', '#fff3c4', '#8f6020'],
    paintAlpha: 1,
  },
  gary: {
    // 100% gleaming bald midlife chrome-dome with clean low gray-brown horseshoe fringe!
    front: 1.5, side: -0.58, back: -0.78, bald: 0.14,
    T: (n) => 0.026 + 0.046 * Math.pow(Math.abs(n.x), 2.0) + 0.034 * backOf(n),
    tex: 'straight',
    palette: ['#594d43', '#7a6c61', '#b8aca2', '#342c26'],
    paintAlpha: 0.9,
  },
  brenda: {
    front: 0.64, side: 0.40, back: -0.88,
    T: (n) => 0.075 + 0.12 * up(n) + 0.07 * backOf(n) + 0.06 * Math.abs(n.x),
    puffs: { count: 160, radius: 0.24, amp: 0.055, seed: 23 },
    tex: 'curly',
    palette: ['#6d2819', '#994530', '#cb7152', '#3e150b'],
    paintAlpha: 1,
  },
  rick: {
    // Swept-back salt-and-pepper pompadour base (topped by sculpted 3D quiff waves!)
    front: 0.68, side: 0.36, back: -0.82,
    T: (n, lat, lon) =>
      0.05 + 0.14 * Math.pow(up(n), 0.78) + 0.075 * Math.max(0, n.z) * up(n) +
      0.022 * Math.pow(Math.abs(Math.sin(lon * 8 + lat * 1.5)), 0.6) * smoothstep(0.2, 0.9, lat),
    tex: 'straight',
    palette: ['#4d4844', '#746f6a', '#dad6d1', '#292624'],
    paintAlpha: 1,
  },
  linda: {
    front: 0.66, side: 0.38, back: -0.76,
    T: (n) => 0.06 + 0.08 * up(n) + 0.08 * backOf(n) + 0.07 * Math.abs(n.x),
    puffs: { count: 65, radius: 0.25, amp: 0.065, sharp: 2.2, seed: 41 },
    tex: 'straight',
    palette: ['#5c4940', '#857064', '#dad0c7', '#2f241f'],
    paintAlpha: 1,
  },
  vern: {
    // Sleek silver pompadour base (topped by layered swept 3D silver waves + mullet!)
    front: 0.76, side: 0.34, back: -0.85,
    T: (n, lat, lon) =>
      0.05 + 0.11 * Math.pow(up(n), 0.88) + 0.07 * Math.max(0, n.z) * smoothstep(0.4, 0.9, lat) + 0.015 * Math.abs(Math.sin(lon * 14)),
    tex: 'straight',
    palette: ['#8d939c', '#b9bec7', '#f4f6fa', '#555b65'],
    paintAlpha: 1,
  },
  debra: {
    front: 0.66, side: 0.28, back: -0.92,
    T: (n, lat) => 0.15 + 0.34 * smoothstep(-0.48, 0.56, lat) + 0.19 * backOf(n) + 0.16 * Math.abs(n.x),
    puffs: { count: 290, radius: 0.21, amp: 0.058, seed: 53 },
    tex: 'afro',
    palette: ['#1a1416', '#2e2529', '#52464b', '#0a0708'],
    paintAlpha: 1,
  },
  carl: {
    // Bald gleaming wrinkled dome + wild sculpted 3D Einstein side-tufts!
    front: 1.5, side: -0.68, back: -0.78, bald: 0.32,
    T: (n) => 0.045 + 0.15 * Math.pow(Math.abs(n.x), 1.8) + 0.055 * backOf(n),
    tex: 'wild',
    palette: ['#a4abb4', '#d2d7de', '#f8fafc', '#6a7078'],
    paintAlpha: 0.9,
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
  return mask * T - (1 - mask) * 0.08;
}

const hairShellCache = new Map<string, { geo: THREE.BufferGeometry; puffs: PuffSet | null }>();
function buildHairShell(id: string, def: HairDef, shape: HeadShape): { geo: THREE.BufferGeometry; puffs: PuffSet | null } {
  const cached = hairShellCache.get(id);
  if (cached) return cached;
  const W = 32;
  const H = 22;
  const geo = new THREE.SphereGeometry(1, W, H);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const puffs = buildPuffs(def);
  const n = new THREE.Vector3();
  const out = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    const t = hairThickness(def, puffs, n);
    headPoint(n, HEAD_R + t, shape, out);
    pos.setXYZ(i, out.x, out.y, out.z);
  }
  geo.computeVertexNormals();
  fixSphereSeams(geo, W, H);
  markShared(geo);
  const res = { geo, puffs };
  hairShellCache.set(id, res);
  return res;
}

function hairSurfacePoint(def: HairDef, puffs: PuffSet | null, n: THREE.Vector3, extra = 0, shape: HeadShape = 'dadSquare'): THREE.Vector3 {
  const nn = n.clone().normalize();
  return headPoint(nn, HEAD_R + Math.max(0, hairThickness(def, puffs, nn)) + extra, shape);
}

const hairTexCache = new Map<string, THREE.CanvasTexture>();
function getHairTexture(id: string, def: HairDef): THREE.CanvasTexture {
  const cached = hairTexCache.get(id);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const [base, mid, hi, dark] = def.palette;
  const r = rng(id.length * 977 + 13);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);

  if (def.tex === 'straight' || def.tex === 'wild') {
    for (let i = 0; i < 1600; i++) {
      const x = r() * 512;
      const y0 = r() * 40 - 20;
      const len = 80 + r() * 220;
      const wave = (r() - 0.5) * (def.tex === 'wild' ? 42 : 12);
      const pick = r();
      ctx.strokeStyle = pick < 0.28 ? dark : pick < 0.60 ? mid : pick < 0.84 ? base : hi;
      ctx.globalAlpha = 0.38 + r() * 0.52;
      ctx.lineWidth = 1.1 + r() * 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.bezierCurveTo(x + wave, y0 + len * 0.33, x - wave, y0 + len * 0.66, x + wave * 0.5, y0 + len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Glossy Pixar hair highlight halo band
    const g = ctx.createLinearGradient(0, 32, 0, 128);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.24)');
    g.addColorStop(0.58, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 32, 512, 96);
  } else {
    const coils = def.tex === 'afro' ? 2800 : 1600;
    for (let i = 0; i < coils; i++) {
      const x = r() * 512;
      const y = r() * 256;
      const rad = def.tex === 'afro' ? 2 + r() * 4.5 : 4 + r() * 7.5;
      const pick = r();
      ctx.strokeStyle = pick < 0.28 ? dark : pick < 0.60 ? mid : pick < 0.85 ? base : hi;
      ctx.globalAlpha = 0.5 + r() * 0.5;
      ctx.lineWidth = def.tex === 'afro' ? 1.5 : 2.3;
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
//  FACE STYLE CONFIG + CRISP 512×512 SKIN/SHADING + 3D EYEBALL & TEETH TEXTURES
// =====================================================================================

type MouthStyle = 'manicGrin' | 'grit' | 'roar' | 'caffeineOoh' | 'cocky';

interface FaceStyle {
  eye: number;
  lidDrop: number;
  lashes: boolean;
  eyeshadow?: number;
  eyeScale: number;
  brow: number;
  browThick: number;
  browArch: number;
  browTilt: number; // negative = angry inward V-furrow, positive = wide-eyed alarmed
  lip?: number;
  mouth: MouthStyle;
  stubble?: number;
  wrinkles: number;
  blush: number;
  freckles?: boolean;
  beautyMark?: boolean;
  goldTooth?: boolean;
  caffeinated?: boolean;
  baldShine?: boolean;
}

const FACE_STYLES: Record<string, FaceStyle> = {
  barb:   { eye: 0x2575e6, lidDrop: 0.14, lashes: true,  eyeshadow: 0x38bdf8, eyeScale: 1.08, brow: 0x8a5e24, browThick: 0.023, browArch: 0.055, browTilt: -0.025, lip: 0xd81042, mouth: 'manicGrin',   wrinkles: 0.45, blush: 0.95, beautyMark: true },
  gary:   { eye: 0x5c7224, lidDrop: 0.34, lashes: false, eyeScale: 0.96,      brow: 0x4a3d34, browThick: 0.036, browArch: 0.012, browTilt: -0.068, mouth: 'grit',       stubble: 0x4f4036, wrinkles: 0.85, blush: 0.60, baldShine: true },
  brenda: { eye: 0x16a34a, lidDrop: 0.02, lashes: true,  eyeScale: 1.24,      brow: 0x6a281a, browThick: 0.021, browArch: 0.065, browTilt:  0.048, lip: 0xe84d7a, mouth: 'caffeineOoh', wrinkles: 0.48, blush: 1.00, freckles: true, caffeinated: true },
  rick:   { eye: 0x5b3a1e, lidDrop: 0.30, lashes: false, eyeScale: 0.96,      brow: 0x443e39, browThick: 0.042, browArch: 0.018, browTilt: -0.058, mouth: 'roar',       stubble: 0x47382e, wrinkles: 0.78, blush: 0.92 },
  linda:  { eye: 0x0ea5e9, lidDrop: 0.12, lashes: true,  eyeshadow: 0xe879f9, eyeScale: 1.08, brow: 0x573b2e, browThick: 0.022, browArch: 0.048, browTilt: -0.018, lip: 0xec328c, mouth: 'manicGrin',   wrinkles: 0.45, blush: 0.85 },
  vern:   { eye: 0x6b4423, lidDrop: 0.38, lashes: false, eyeScale: 0.96,      brow: 0x80858c, browThick: 0.036, browArch: 0.026, browTilt: -0.025, mouth: 'cocky',      stubble: 0x686a70, wrinkles: 0.82, blush: 0.55, goldTooth: true },
  debra:  { eye: 0x4a2c1a, lidDrop: 0.08, lashes: true,  eyeshadow: 0xd946ef, eyeScale: 1.10, brow: 0x1a110e, browThick: 0.025, browArch: 0.048, browTilt: -0.028, lip: 0xc0125d, mouth: 'roar',        wrinkles: 0.35, blush: 0.72 },
  carl:   { eye: 0x2563eb, lidDrop: 0.04, lashes: false, eyeScale: 1.24,      brow: 0x9ca3af, browThick: 0.038, browArch: 0.022, browTilt: -0.062, mouth: 'grit',       wrinkles: 0.88, blush: 0.65, baldShine: true },
};

const EYE_DX = 58;
const EYE_Y = 228;
const MOUTH_Y = 326;
const FCX = 256;

const eyeballTexCache = new Map<string, THREE.CanvasTexture>();
function getEyeballTexture(racer: RacerConfig): THREE.CanvasTexture {
  const cached = eyeballTexCache.get(racer.id);
  if (cached) return cached;
  const st = FACE_STYLES[racer.id] ?? FACE_STYLES.gary;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  // Warm shaded sclera (u=0.5, v=0.5 is dead front when sphere rotated y = -PI/2!)
  ctx.fillStyle = '#fbf8f4';
  ctx.fillRect(0, 0, 256, 128);
  const sGrad = ctx.createRadialGradient(128, 64, 16, 128, 64, 90);
  sGrad.addColorStop(0, '#ffffff');
  sGrad.addColorStop(0.6, '#f6f0ea');
  sGrad.addColorStop(1, '#d8c8be');
  ctx.fillStyle = sGrad;
  ctx.fillRect(0, 0, 256, 128);

  const cx = 128;
  const cy = 64;
  // Subtle caffeinated bloodshot veins for Brenda!
  if (st.caffeinated) {
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
    ctx.lineWidth = 1.6;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 62, cy - 10);
      ctx.lineTo(cx + s * 42, cy - 4);
      ctx.lineTo(cx + s * 28, cy + 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + s * 58, cy + 14);
      ctx.lineTo(cx + s * 36, cy + 9);
      ctx.stroke();
    }
  }

  // Iris (smaller jittery bug-eyed iris on Brenda, vivid Pixar iris on everyone else!)
  const rx = st.caffeinated ? 17 : 26;
  const ry = st.caffeinated ? 17 : 26;
  const ig = ctx.createRadialGradient(cx, cy, rx * 0.18, cx, cy, rx);
  ig.addColorStop(0, mixCss(st.eye, 0xffffff, 0.42));
  ig.addColorStop(0.55, css(st.eye));
  ig.addColorStop(0.88, mixCss(st.eye, 0x000000, 0.45));
  ig.addColorStop(1, mixCss(st.eye, 0x000000, 0.78));
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris fibers
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.1;
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rx * 0.38, cy + Math.sin(a) * ry * 0.38);
    ctx.lineTo(cx + Math.cos(a) * rx * 0.88, cy + Math.sin(a) * ry * 0.88);
    ctx.stroke();
  }

  // Jet-black pupil
  const pr = st.caffeinated ? rx * 0.42 : rx * 0.48;
  ctx.fillStyle = '#090708';
  ctx.beginPath();
  ctx.arc(cx, cy, pr, 0, Math.PI * 2);
  ctx.fill();

  // Crisp glossy Pixar catchlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + rx * 0.36, cy - ry * 0.36, rx * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.82;
  ctx.beginPath();
  ctx.arc(cx - rx * 0.34, cy + ry * 0.34, rx * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const tex = markShared(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  eyeballTexCache.set(racer.id, tex);
  return tex;
}

const teethTexCache = new Map<string, THREE.CanvasTexture>();
function getTeethTexture(mode: 'grit' | 'smile' | 'gold'): THREE.CanvasTexture {
  const cached = teethTexCache.get(mode);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, '#e8e2d8');
  grad.addColorStop(0.22, '#ffffff');
  grad.addColorStop(0.78, '#fdfbf7');
  grad.addColorStop(1, '#dfd6ca');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 64);

  // Tooth dividers
  ctx.strokeStyle = 'rgba(90,65,55,0.68)';
  ctx.lineWidth = 2.6;
  const cols = mode === 'grit' ? 9 : 8;
  for (let i = 1; i < cols; i++) {
    const x = (i / cols) * 256;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 64);
    ctx.stroke();
  }
  if (mode === 'grit') {
    // Clenched bite line right across the middle!
    ctx.strokeStyle = '#3b1814';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 33);
    ctx.quadraticCurveTo(128, 28, 256, 33);
    ctx.stroke();
  }
  if (mode === 'gold') {
    const x = (5 / cols) * 256;
    const w = 256 / cols;
    const g = ctx.createLinearGradient(x, 0, x + w, 64);
    g.addColorStop(0, '#d97706');
    g.addColorStop(0.5, '#fde047');
    g.addColorStop(1, '#b45309');
    ctx.fillStyle = g;
    ctx.fillRect(x + 1, 2, w - 2, 60);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(x + 4, 8, 6, 20);
  }
  const tex = markShared(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  teethTexCache.set(mode, tex);
  return tex;
}

function paintScalp(ctx: CanvasRenderingContext2D, def: HairDef) {
  const color = def.palette[0];
  ctx.save();
  ctx.filter = 'blur(3px)';
  ctx.globalAlpha = def.paintAlpha;
  ctx.fillStyle = color;
  if (def.bald !== undefined) {
    // Low side-fringe hairline only (Gary & Carl)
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

/** Paints crisp 512×512 skin tone, subsurface warmth, socket AO, blush, stubble, freckles & wrinkles. */
function paintFaceSkin(racer: RacerConfig): HTMLCanvasElement {
  const st = FACE_STYLES[racer.id] ?? FACE_STYLES.gary;
  const def = HAIR_DEFS[racer.id] ?? HAIR_DEFS.gary;
  const skin = racer.appearance.skinColor;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const r = rng(racer.id.charCodeAt(0) * 131 + 7);

  // Rich warm skin base + Pixar subsurface forehead/cheek glow
  ctx.fillStyle = css(skin);
  ctx.fillRect(0, 0, 512, 512);

  const hl = ctx.createRadialGradient(FCX, 195, 16, FCX, 225, 240);
  hl.addColorStop(0, 'rgba(255,248,240,0.22)');
  hl.addColorStop(0.6, 'rgba(255,240,228,0.06)');
  hl.addColorStop(1, 'rgba(130,60,35,0.12)');
  ctx.fillStyle = hl;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle jaw / under-chin shadow warmth
  const jawShade = ctx.createLinearGradient(0, 340, 0, 512);
  jawShade.addColorStop(0, 'rgba(110,45,28,0)');
  jawShade.addColorStop(1, 'rgba(110,45,28,0.22)');
  ctx.fillStyle = jawShade;
  ctx.fillRect(0, 340, 512, 172);

  // Warm ruddy nose-zone subsurface blush
  const nr = ctx.createRadialGradient(FCX, 272, 4, FCX, 272, 48);
  nr.addColorStop(0, rgba(0xe25c4c, 0.28));
  nr.addColorStop(1, rgba(0xe25c4c, 0));
  ctx.fillStyle = nr;
  ctx.fillRect(FCX - 58, 215, 116, 116);

  // Rosy sculpted cheek blush
  for (const s of [-1, 1]) {
    const g = ctx.createRadialGradient(FCX + s * 96, 286, 6, FCX + s * 96, 286, 52);
    g.addColorStop(0, rgba(0xf05868, 0.36 * st.blush));
    g.addColorStop(1, rgba(0xf05868, 0));
    ctx.fillStyle = g;
    ctx.fillRect(FCX + s * 96 - 58, 230, 116, 116);
  }

  // Deep orbital eye-socket ambient occlusion + eyeshadow + Brenda's sleepless purple rings
  for (const s of [-1, 1]) {
    const ex = FCX + s * EYE_DX;
    const sock = ctx.createRadialGradient(ex, EYE_Y + (st.caffeinated ? 10 : 2), 14, ex, EYE_Y + 4, 52 * st.eyeScale);
    sock.addColorStop(0, st.caffeinated ? 'rgba(104,44,132,0.44)' : 'rgba(98,42,24,0.34)');
    sock.addColorStop(0.55, st.caffeinated ? 'rgba(104,44,132,0.20)' : 'rgba(98,42,24,0.12)');
    sock.addColorStop(1, 'rgba(98,42,24,0)');
    ctx.fillStyle = sock;
    ctx.beginPath();
    ctx.ellipse(ex, EYE_Y + 4, 54 * st.eyeScale, 44 * st.eyeScale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (st.eyeshadow) {
      const es = ctx.createRadialGradient(ex, EYE_Y - 18, 4, ex, EYE_Y - 14, 42 * st.eyeScale);
      es.addColorStop(0, rgba(st.eyeshadow, 0.85));
      es.addColorStop(1, rgba(st.eyeshadow, 0));
      ctx.fillStyle = es;
      ctx.beginPath();
      ctx.ellipse(ex, EYE_Y - 14, 44 * st.eyeScale, 28 * st.eyeScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Stubble / five-o'clock shadow (Gary, Big Rick, Uncle Vern!)
  if (st.stubble !== undefined) {
    ctx.fillStyle = rgba(st.stubble, 0.14);
    ctx.beginPath();
    ctx.ellipse(FCX, 360, 138, 78, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 3200; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r());
      const x = FCX + Math.cos(a) * 136 * d;
      const y = 358 + Math.sin(a) * 80 * d;
      if (y < 306 && Math.abs(x - FCX) < 68) continue;
      ctx.fillStyle = rgba(st.stubble, 0.2 + r() * 0.24);
      ctx.fillRect(x, y, 1.8, 1.8);
    }
  }

  // Freckles
  if (st.freckles) {
    for (let i = 0; i < 85; i++) {
      const s = r() < 0.5 ? -1 : 1;
      const x = FCX + s * (18 + r() * 82);
      const y = 264 + r() * 36;
      ctx.fillStyle = rgba(0x9a4a24, 0.30 + r() * 0.25);
      ctx.beginPath();
      ctx.arc(x, y, 1.3 + r() * 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Under-nose contact shadow
  ctx.save();
  ctx.filter = 'blur(5px)';
  ctx.fillStyle = 'rgba(95,38,20,0.34)';
  ctx.beginPath();
  ctx.ellipse(FCX, 296, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gleaming bald chrome-dome specular sun-glint (Gary & Carl!)
  if (st.baldShine) {
    const domeGlow = ctx.createRadialGradient(FCX - 30, 74, 6, FCX - 18, 86, 98);
    domeGlow.addColorStop(0, 'rgba(255,255,255,0.68)');
    domeGlow.addColorStop(0.32, 'rgba(255,250,242,0.30)');
    domeGlow.addColorStop(1, 'rgba(255,250,242,0)');
    ctx.fillStyle = domeGlow;
    ctx.beginPath();
    ctx.ellipse(FCX - 24, 86, 88, 54, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.beginPath();
    ctx.ellipse(FCX - 44, 72, 24, 11, -0.32, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive caricature age lines — deep nasolabial folds, crow's feet, forehead furrows & "11" brow creases!
  const wr = st.wrinkles;
  if (wr > 0) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(105,40,22,${0.44 * wr + 0.12})`;
    ctx.lineWidth = 3.2;
    for (const s of [-1, 1]) {
      // Deep laugh / scowl nasolabial folds
      ctx.beginPath();
      ctx.moveTo(FCX + s * 32, 282);
      ctx.quadraticCurveTo(FCX + s * 64, 306, FCX + s * 60, 344);
      ctx.stroke();
      // Crow's feet
      const ex = FCX + s * (EYE_DX + 34);
      ctx.lineWidth = 2.4;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(ex, EYE_Y + k * 7);
        ctx.lineTo(ex + s * 15, EYE_Y + k * 12);
        ctx.stroke();
      }
      // Under-eye bags
      ctx.beginPath();
      ctx.ellipse(FCX + s * EYE_DX, EYE_Y + 12, 28, 34, 0, Math.PI * 0.25, Math.PI * 0.75);
      ctx.stroke();
    }
    // Angry vertical "11" brow-bridge furrows on intense characters (Gary, Big Rick, Carl!)
    if (st.browTilt <= -0.04) {
      ctx.strokeStyle = `rgba(100,36,18,${0.58 * wr})`;
      ctx.lineWidth = 3.6;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(FCX + s * 11, EYE_Y - 52);
        ctx.quadraticCurveTo(FCX + s * 14, EYE_Y - 30, FCX + s * 9, EYE_Y - 12);
        ctx.stroke();
      }
    }
    // Forehead creases
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = `rgba(108,42,24,${0.32 * wr})`;
    for (let k = 0; k < 3; k++) {
      const y = 148 - k * 15;
      ctx.beginPath();
      ctx.moveTo(FCX - 62 + k * 7, y + 4);
      ctx.quadraticCurveTo(FCX, y - 6, FCX + 62 - k * 7, y + 4);
      ctx.stroke();
    }
  }

  // Subtle mouth-bed ambient shading (sits cleanly behind the real 3D mouth!)
  ctx.save();
  ctx.filter = 'blur(4px)';
  ctx.fillStyle = 'rgba(85,28,22,0.30)';
  ctx.beginPath();
  ctx.ellipse(FCX, MOUTH_Y + 8, 42, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (st.beautyMark) {
    ctx.fillStyle = '#3b2015';
    ctx.beginPath();
    ctx.arc(FCX + 66, MOUTH_Y - 18, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  paintScalp(ctx, def);
  return c;
}

const faceTexCache = new Map<string, THREE.CanvasTexture>();
function getFaceTexture(racer: RacerConfig): THREE.CanvasTexture {
  const cached = faceTexCache.get(racer.id);
  if (cached) return cached;
  const tex = markShared(new THREE.CanvasTexture(paintFaceSkin(racer)));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  faceTexCache.set(racer.id, tex);
  return tex;
}

export function warmupDriverTextures(renderer: THREE.WebGLRenderer) {
  for (const tex of faceTexCache.values()) renderer.initTexture(tex);
  for (const tex of eyeballTexCache.values()) renderer.initTexture(tex);
}

/** Sculpted anatomical head geometry cached per HeadShape (5 total), 36×26 smooth resolution. */
const headGeoCache = new Map<HeadShape, THREE.BufferGeometry>();
function getHeadGeometry(shape: HeadShape): THREE.BufferGeometry {
  const cached = headGeoCache.get(shape);
  if (cached) return cached;
  const W = 36;
  const H = 26;
  const geo = new THREE.SphereGeometry(1, W, H);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const n = new THREE.Vector3();
  const out = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    headPoint(n, HEAD_R, shape, out);
    pos.setXYZ(i, out.x, out.y, out.z);
    uv.setX(i, uv.getX(i) * 2); // front hemisphere spans 0..1
  }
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
  markShared(geo);
  headGeoCache.set(shape, geo);
  return geo;
}

// =====================================================================================
//  REAL 3D SCULPTED FACIAL FEATURES — Eyes, Eyelids, Eyebrows, Noses, Mouths & Ears
// =====================================================================================

function build3DEyes(
  racer: RacerConfig,
  shape: HeadShape,
  st: FaceStyle,
  skinMat: THREE.MeshStandardMaterial,
  mats: DriverMaterialFactory,
  headGroup: THREE.Group,
): { blinkGroup: THREE.Group; eyesGroup: THREE.Group } {
  const eyesGroup = new THREE.Group();
  const blinkGroup = new THREE.Group();
  blinkGroup.visible = false;

  const eyeR = 0.092 * st.eyeScale;
  const eyeballMat = new THREE.MeshPhongMaterial({
    map: getEyeballTexture(racer),
    specular: 0xffffff,
    shininess: 240,
  });
  mats.register(eyeballMat);

  const lidColor = st.eyeshadow
    ? new THREE.Color(racer.appearance.skinColor).lerp(new THREE.Color(st.eyeshadow), 0.55).getHex()
    : new THREE.Color(racer.appearance.skinColor).multiplyScalar(0.94).getHex();
  const upperLidMat = mats.makeMat(lidColor, 0.52, 0.02);
  const lowerLidMat = mats.makeMat(
    new THREE.Color(racer.appearance.skinColor).multiplyScalar(0.95).getHex(),
    0.58,
    0.0,
  );
  const lashMat = mats.makeMat(0x1b0f0a, 0.35, 0.05);

  const eyeLat = 0.165;
  const eyeLon = 0.355;

  for (const s of [-1, 1]) {
    // Place eyeball cleanly inside the sculpted orbital socket
    const p = headSurface(eyeLat, s * eyeLon, -0.012, shape);
    const socket = new THREE.Group();
    socket.position.copy(p);
    socket.rotation.y = s * 0.17; // follows natural facial curve

    // Glossy wet 3D eyeball (rotated -PI/2 around Y so u=0.5 faces dead forward +Z)
    const ball = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 14, 10), eyeballMat);
    ball.rotation.y = -Math.PI / 2 - s * 0.04;
    socket.add(ball);

    // Sculpted 3D Upper Eyelid wrapping the top of the eyeball
    const lidArc = 0.36 + st.lidDrop * 0.24;
    const upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR * 1.11, 14, 8, 0, Math.PI * 2, 0, Math.PI * lidArc),
      upperLidMat,
    );
    upperLid.rotation.x = 0.18 + st.lidDrop * 0.42;
    upperLid.rotation.z = s * (-st.browTilt * 2.2);
    socket.add(upperLid);

    // Dark 3D Upper Lash Rim
    const lashThick = st.lashes ? 0.013 : 0.0085;
    const lashRim = new THREE.Mesh(
      new THREE.TorusGeometry(eyeR * 1.07, lashThick, 6, 14, Math.PI * 0.96),
      lashMat,
    );
    lashRim.position.set(0, eyeR * (0.14 - st.lidDrop * 0.35), eyeR * 0.32);
    lashRim.rotation.x = -0.25 + st.lidDrop * 0.35;
    lashRim.rotation.z = 0.02 + s * (-st.browTilt * 1.8);
    socket.add(lashRim);

    // Glamorous curved 3D outer eyelashes (Barb, Brenda, Linda, Debra!)
    if (st.lashes) {
      for (let k = 0; k < 3; k++) {
        const lash = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.052 - k * 0.006, 5), lashMat);
        lash.position.set(s * (eyeR * 0.96 - k * 0.018), eyeR * (0.34 + k * 0.18), eyeR * 0.56);
        lash.rotation.z = -s * (0.95 - k * 0.22);
        lash.rotation.x = 0.25;
        socket.add(lash);
      }
    }

    // Subtle 3D Lower Eyelid cushion cradling the eye
    const lowerLid = new THREE.Mesh(
      new THREE.TorusGeometry(eyeR * 1.04, 0.013, 6, 12, Math.PI * 0.85),
      lowerLidMat,
    );
    lowerLid.position.set(0, -eyeR * 0.20, eyeR * 0.26);
    lowerLid.rotation.z = Math.PI + 0.24;
    lowerLid.rotation.x = 0.32;
    socket.add(lowerLid);

    eyesGroup.add(socket);

    // 3D Closed Blink Lid (toggled on during blinks!)
    const blinkSocket = new THREE.Group();
    blinkSocket.position.copy(p);
    blinkSocket.rotation.y = s * 0.17;
    const closedLid = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 1.13, 12, 8), skinMat);
    const closedLash = new THREE.Mesh(
      new THREE.TorusGeometry(eyeR * 1.13, 0.011, 6, 12, Math.PI * 0.9),
      lashMat,
    );
    closedLash.position.set(0, -eyeR * 0.05, eyeR * 0.18);
    closedLash.rotation.z = Math.PI + 0.16;
    blinkSocket.add(closedLid, closedLash);
    blinkGroup.add(blinkSocket);
  }

  headGroup.add(eyesGroup, blinkGroup);
  return { blinkGroup, eyesGroup };
}

function build3DBrows(
  racer: RacerConfig,
  shape: HeadShape,
  st: FaceStyle,
  mats: DriverMaterialFactory,
  headGroup: THREE.Group,
): THREE.Group {
  const browsGroup = new THREE.Group();
  const browMat = mats.makeMat(st.brow, 0.55, 0.02);

  for (const s of [-1, 1]) {
    // Vern gets an extra cocky raised right brow!
    const cockyLift = racer.id === 'vern' && s > 0 ? 0.042 : 0;
    const innerLat = 0.315 + st.browTilt * 1.35 + cockyLift;
    const midLat = 0.365 + st.browArch + st.browTilt * 0.15 + cockyLift;
    const outerLat = 0.325 - st.browTilt * 0.72 + cockyLift * 0.5;

    const pts = [
      headSurface(innerLat, s * 0.125, 0.024, shape),
      headSurface(midLat, s * 0.34, 0.032, shape),
      headSurface(outerLat, s * 0.57, 0.022, shape),
    ];
    const geo = taperedTube(
      new THREE.CatmullRomCurve3(pts),
      12,
      7,
      (t) => st.browThick * (0.45 + 0.72 * Math.sin(t * Math.PI * 0.85)) * (1 - 0.35 * t),
      1.18,
    );
    browsGroup.add(new THREE.Mesh(geo, browMat));
  }

  headGroup.add(browsGroup);
  return browsGroup;
}

function build3DNose(
  racer: RacerConfig,
  shape: HeadShape,
  mats: DriverMaterialFactory,
  headGroup: THREE.Group,
) {
  const id = racer.id;
  // Subtle Pixar subsurface warmth on the nose!
  const noseCol = new THREE.Color(racer.appearance.skinColor)
    .lerp(new THREE.Color(id === 'rick' ? 0xd86048 : 0xe07460), id === 'rick' ? 0.24 : 0.13)
    .getHex();
  const noseMat = mats.makeMat(noseCol, id === 'gary' ? 0.42 : 0.54, 0.0);
  const nostrilMat = mats.makeMat(
    new THREE.Color(racer.appearance.skinColor).multiplyScalar(0.42).getHex(),
    0.85,
    0.0,
  );

  const proj =
    id === 'carl' ? 0.125 :
    id === 'rick' ? 0.115 :
    id === 'gary' ? 0.105 :
    id === 'vern' ? 0.102 : 0.082;
  const tipR =
    id === 'rick' ? 0.086 :
    id === 'gary' ? 0.072 :
    id === 'vern' ? 0.068 :
    id === 'carl' ? 0.064 : 0.052;
  const bridgeW =
    id === 'rick' ? 0.050 :
    id === 'gary' || id === 'vern' ? 0.044 : 0.032;

  // Sculpted nose bridge curving cleanly from between the brows down to the nasal tip
  const topP = headSurface(0.16, 0, -0.01, shape);
  const midP = headSurface(0.03, 0, proj * 0.48, shape);
  const tipP = headSurface(-0.085, 0, proj, shape);
  const underP = headSurface(-0.14, 0, proj * 0.35, shape);

  const bridgeGeo = taperedTube(
    new THREE.CatmullRomCurve3([topP, midP, tipP, underP]),
    12,
    8,
    (t) => bridgeW * (0.65 + 0.55 * Math.sin(t * Math.PI * 0.88)),
    0.85,
  );
  headGroup.add(new THREE.Mesh(bridgeGeo, noseMat));

  // Sculpted nasal tip + flared nostril wings + subtle dark nostril hollows
  const tip = new THREE.Mesh(new THREE.SphereGeometry(tipR, 12, 8), noseMat);
  tip.scale.set(id === 'rick' ? 1.18 : 1.04, 0.88, id === 'carl' ? 1.25 : 1.02);
  tip.position.copy(tipP).add(new THREE.Vector3(0, -0.008, -0.01));
  headGroup.add(tip);

  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(tipR * 0.58, 10, 6), noseMat);
    wing.scale.set(1.05, 0.82, 0.92);
    wing.position.copy(tipP).add(new THREE.Vector3(s * tipR * 0.78, -tipR * 0.34, -tipR * 0.42));
    headGroup.add(wing);

    const nostril = new THREE.Mesh(new THREE.SphereGeometry(tipR * 0.24, 6, 5), nostrilMat);
    nostril.scale.set(1.1, 0.55, 0.9);
    nostril.position.copy(tipP).add(new THREE.Vector3(s * tipR * 0.48, -tipR * 0.56, -tipR * 0.32));
    headGroup.add(nostril);
  }
}

function build3DMouth(
  racer: RacerConfig,
  shape: HeadShape,
  st: FaceStyle,
  mats: DriverMaterialFactory,
  headGroup: THREE.Group,
): { normalMouth: THREE.Group; shockMouth: THREE.Group } {
  const normalMouth = new THREE.Group();
  const shockMouth = new THREE.Group();
  shockMouth.visible = false;

  const lipHex =
    st.lip !== undefined
      ? st.lip
      : new THREE.Color(racer.appearance.skinColor).lerp(new THREE.Color(0x9b463c), 0.42).getHex();
  const lipMat = mats.makeMat(lipHex, st.lip !== undefined ? 0.22 : 0.55, st.lip !== undefined ? 0.06 : 0.0);
  const cavityMat = mats.makeMat(0x3a0c12, 0.85, 0.0);
  const tongueMat = mats.makeMat(0xd95566, 0.42, 0.0);

  // Curved teeth ribbon helper (maps a crisp teeth texture onto a curved arc hugging the face!)
  const makeCurvedRibbon = (
    lonSpan: number,
    latTop: (u: number) => number,
    latBot: (u: number) => number,
    extra: number,
    mat: THREE.Material,
  ): THREE.Mesh => {
    const segs = 14;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const lon = (u * 2 - 1) * lonSpan;
      const pTop = headSurface(latTop(u), lon, extra, shape);
      const pBot = headSurface(latBot(u), lon, extra, shape);
      pos.push(pTop.x, pTop.y, pTop.z, pBot.x, pBot.y, pBot.z);
      uv.push(u, 1, u, 0);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  };

  const makeLipCurve = (lonSpan: number, latFn: (u: number) => number, extra: number, rBase: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const lon = (u * 2 - 1) * lonSpan;
      pts.push(headSurface(latFn(u), lon, extra, shape));
    }
    return new THREE.Mesh(
      taperedTube(
        new THREE.CatmullRomCurve3(pts),
        16,
        7,
        (t) => rBase * (0.35 + 0.72 * Math.sin(t * Math.PI)),
        1.15,
      ),
      lipMat,
    );
  };

  if (st.mouth === 'grit') {
    // Gary & Carl: Option A clenched-teeth scowl (arches up in middle, snarls down at corners!)
    const teethMat = mats.makeMat(0xffffff, 0.24, 0.04, getTeethTexture('grit'));
    teethMat.side = THREE.DoubleSide;
    const span = 0.34;
    const scowlCurve = (u: number) => {
      const x = u * 2 - 1;
      return -0.355 - 0.085 * x * x;
    };
    const teeth = makeCurvedRibbon(
      span,
      (u) => scowlCurve(u) + 0.048 * (1 - 0.35 * (u * 2 - 1) ** 2),
      (u) => scowlCurve(u) - 0.048 * (1 - 0.35 * (u * 2 - 1) ** 2),
      0.014,
      teethMat,
    );
    const upperLip = makeLipCurve(span * 1.06, (u) => scowlCurve(u) + 0.056 * (1 - 0.45 * (u * 2 - 1) ** 2), 0.020, 0.022);
    const lowerLip = makeLipCurve(span * 1.04, (u) => scowlCurve(u) - 0.056 * (1 - 0.45 * (u * 2 - 1) ** 2), 0.018, 0.024);
    normalMouth.add(teeth, upperLip, lowerLip);
  } else if (st.mouth === 'manicGrin') {
    // Barb & Linda: Option A unhinged wide HOA-boss gleaming smile + glossy lipstick lips!
    const teethMat = mats.makeMat(0xffffff, 0.20, 0.05, getTeethTexture('smile'));
    teethMat.side = THREE.DoubleSide;
    const span = 0.39;
    const smileTop = (u: number) => -0.345 + 0.055 * (u * 2 - 1) ** 2;
    const smileBot = (u: number) => -0.455 + 0.145 * (u * 2 - 1) ** 2;
    const cavity = makeCurvedRibbon(span, smileTop, smileBot, 0.004, cavityMat);
    const teeth = makeCurvedRibbon(span * 0.94, (u) => smileTop(u) + 0.004, (u) => smileTop(u) - 0.056 * (1 - 0.4 * (u * 2 - 1) ** 2), 0.012, teethMat);
    const upperLip = makeLipCurve(span * 1.04, (u) => smileTop(u) + 0.015 + 0.012 * Math.cos((u * 2 - 1) * Math.PI * 2), 0.022, 0.024);
    const lowerLip = makeLipCurve(span * 1.04, (u) => smileBot(u) - 0.014, 0.022, 0.030);
    normalMouth.add(cavity, teeth, upperLip, lowerLip);
  } else if (st.mouth === 'roar') {
    // Big Rick & Debra: Option A massive open-mouth BBQ Boss / Zumba Fury laugh!
    const teethMat = mats.makeMat(0xffffff, 0.22, 0.04, getTeethTexture('smile'));
    teethMat.side = THREE.DoubleSide;
    const span = 0.38;
    const roarTop = (u: number) => -0.355 + 0.035 * (u * 2 - 1) ** 2;
    const roarBot = (u: number) => -0.535 + 0.195 * (u * 2 - 1) ** 2;
    const cavity = makeCurvedRibbon(span, roarTop, roarBot, 0.004, cavityMat);
    const teeth = makeCurvedRibbon(span * 0.92, (u) => roarTop(u) + 0.004, (u) => roarTop(u) - 0.052 * (1 - 0.45 * (u * 2 - 1) ** 2), 0.014, teethMat);
    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), tongueMat);
    tongue.scale.set(1.25, 0.55, 0.65);
    tongue.position.copy(headSurface(-0.48, 0, 0.012, shape));
    const upperLip = makeLipCurve(span * 1.04, (u) => roarTop(u) + 0.014, 0.020, 0.022);
    const lowerLip = makeLipCurve(span * 1.05, (u) => roarBot(u) - 0.012, 0.020, 0.028);
    normalMouth.add(cavity, teeth, tongue, upperLip, lowerLip);
  } else if (st.mouth === 'caffeineOoh') {
    // Brenda: Option A glossy plump pursed pink "ooh" iced-coffee pout!
    const mp = headSurface(-0.375, 0, 0.022, shape);
    const pout = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.026, 10, 18), lipMat);
    pout.scale.set(1.06, 0.92, 0.9);
    pout.position.copy(mp);
    pout.rotation.x = 0.22;
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), cavityMat);
    hole.scale.set(1.0, 0.85, 0.55);
    hole.position.copy(mp).add(new THREE.Vector3(0, 0, -0.012));
    normalMouth.add(pout, hole);
  } else {
    // Uncle Vern: Option A cocky crooked smirk + gleaming metallic GOLD TOOTH!
    const teethMat = mats.makeMat(0xffffff, 0.22, 0.08, getTeethTexture('gold'));
    teethMat.side = THREE.DoubleSide;
    const span = 0.36;
    const tilt = (u: number) => (u * 2 - 1) * 0.055;
    const smirkTop = (u: number) => -0.35 + tilt(u) + 0.03 * (u * 2 - 1) ** 2;
    const smirkBot = (u: number) => -0.43 + tilt(u) + 0.095 * (u * 2 - 1) ** 2;
    const cavity = makeCurvedRibbon(span, smirkTop, smirkBot, 0.005, cavityMat);
    const teeth = makeCurvedRibbon(span * 0.94, (u) => smirkTop(u) + 0.002, (u) => smirkTop(u) - 0.052 * (1 - 0.4 * (u * 2 - 1) ** 2), 0.014, teethMat);
    const upperLip = makeLipCurve(span * 1.04, (u) => smirkTop(u) + 0.012, 0.020, 0.020);
    const lowerLip = makeLipCurve(span * 1.04, (u) => smirkBot(u) - 0.012, 0.020, 0.024);
    normalMouth.add(cavity, teeth, upperLip, lowerLip);
  }

  // Shock / Panic 3D Open-Gasp O-Mouth!
  const sp = headSurface(-0.40, 0, 0.016, shape);
  const shockRim = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.022, 8, 16), lipMat);
  shockRim.scale.set(0.86, 1.18, 0.85);
  shockRim.position.copy(sp);
  shockRim.rotation.x = 0.22;
  const shockHole = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), cavityMat);
  shockHole.scale.set(0.85, 1.15, 0.5);
  shockHole.position.copy(sp).add(new THREE.Vector3(0, 0, -0.014));
  shockMouth.add(shockRim, shockHole);

  headGroup.add(normalMouth, shockMouth);
  return { normalMouth, shockMouth };
}

// =====================================================================================
//  CRISP 512×256 OUTFITS (2× sharper fabric, leopard spots, flannel plaid & GRILL MASTER!)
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
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const r = rng(racer.id.charCodeAt(1) * 71 + 3);
  const F = 256;
  const skin = css(racer.appearance.skinColor);

  const fabricNoise = (alpha: number) => {
    for (let i = 0; i < 3500; i++) {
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
      for (let i = 0; i < 165; i++) {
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
      // Open leopard blazer → hot-pink Option A blouse!
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.moveTo(F - 50, 0);
      ctx.quadraticCurveTo(F - 32, 160, F - 16, H);
      ctx.lineTo(F + 16, H);
      ctx.quadraticCurveTo(F + 32, 160, F + 50, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(F, 0, 36, 34, 0, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#3b200d';
      ctx.lineWidth = 8;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(F + s * 54, 0);
        ctx.quadraticCurveTo(F + s * 36, 160, F + s * 20, H);
        ctx.stroke();
      }
      ctx.fillStyle = '#f5c542';
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(F - 36 + k * 3, 120 + k * 45, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'gary': {
      // Option A crisp lawn-green dad polo + subtle pique weave + khaki belt hem + fanny-pack strap!
      ctx.fillStyle = '#2f8f3c';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#267b32';
      for (let y = 8; y < H; y += 26) ctx.fillRect(0, y, W, 6);
      fabricNoise(0.055);
      // Khaki waistband & brown leather belt peeking at hem
      ctx.fillStyle = '#c8b08a';
      ctx.fillRect(0, H - 30, W, 30);
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(0, H - 32, W, 12);
      ctx.fillStyle = '#d4a017';
      ctx.fillRect(F - 14, H - 34, 28, 16);
      // Polo placket + crisp white buttons
      ctx.fillStyle = '#236e2d';
      ctx.fillRect(F - 13, 0, 26, 78);
      ctx.strokeStyle = '#185020';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(F - 13, 0, 26, 78);
      ctx.fillStyle = '#f8fafc';
      for (const y of [22, 50]) {
        ctx.beginPath();
        ctx.arc(F, y, 4.8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle dad lawn-badge emblem on left chest
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(F + 52, 66, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#166534';
      ctx.fillRect(F + 48, 63, 8, 6);
      // Crossbody fanny-pack strap
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(F - 72, -4);
      ctx.lineTo(F + 72, H + 4);
      ctx.stroke();
      break;
    }
    case 'brenda': {
      // Option A vibrant sky-blue fluffy terry bathrobe!
      ctx.fillStyle = '#3898e0';
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 6000; i++) {
        ctx.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.24)' : 'rgba(18,70,128,0.18)';
        ctx.beginPath();
        ctx.arc(r() * W, r() * H, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath();
      ctx.moveTo(F - 56, 0);
      ctx.lineTo(F, 165);
      ctx.lineTo(F + 56, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      for (let y = 8; y < 155; y += 18) {
        for (let x = F - 52; x < F + 52; x += 18) {
          ctx.beginPath();
          ctx.arc(x + ((y / 18) % 2) * 9, y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(F, 0, 30, 26, 0, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(F - 74, -10);
      ctx.lineTo(F + 8, 190);
      ctx.moveTo(F + 74, -10);
      ctx.lineTo(F - 8, 190);
      ctx.stroke();
      ctx.fillStyle = '#257ec4';
      ctx.fillRect(0, 196, W, 22);
      ctx.fillStyle = '#1d69a8';
      ctx.beginPath();
      ctx.ellipse(F + 30, 207, 16, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(F + 22, 210, 10, 46);
      ctx.fillRect(F + 36, 210, 10, 40);
      break;
    }
    case 'rick': {
      // Option A warm plaid flannel shirt under bold crimson GRILL MASTER apron!
      ctx.fillStyle = '#b47b49';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(128,42,18,0.48)';
      for (let x = 0; x < W; x += 28) ctx.fillRect(x, 0, 12, H);
      ctx.fillStyle = 'rgba(38,28,22,0.38)';
      for (let y = 0; y < H; y += 28) ctx.fillRect(0, y, W, 10);
      fabricNoise(0.05);
      // Crimson BBQ apron
      ctx.fillStyle = '#c81e1e';
      ctx.beginPath();
      ctx.moveTo(F - 66, 54);
      ctx.lineTo(F + 66, 54);
      ctx.lineTo(F + 98, 118);
      ctx.lineTo(F + 98, H);
      ctx.lineTo(F - 98, H);
      ctx.lineTo(F - 98, 118);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(F - 62, 0, 14, 58);
      ctx.fillRect(F + 48, 0, 14, 58);
      ctx.strokeStyle = '#fef08a';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2.4;
      ctx.strokeRect(F - 90, 64, 180, 184);
      ctx.setLineDash([]);
      bigText('GRILL', 118, 38, '#ffffff', '#7f1d1d');
      bigText('MASTER', 158, 33, '#fef08a', '#7f1d1d');
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 3;
      ctx.strokeRect(F - 42, 190, 84, 44);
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
      for (let i = 0; i < 75; i++) {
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
      const sh = ctx.createLinearGradient(0, 0, W, 0);
      for (let k = 0; k <= 8; k++) sh.addColorStop(k / 8, k % 2 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(F - 44, 0);
      ctx.lineTo(F, 114);
      ctx.lineTo(F + 44, 0);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 180; i++) {
        const y = r() * 102;
        const w = 40 * (1 - y / 114);
        const x = F + (r() - 0.5) * 2 * w;
        ctx.strokeStyle = 'rgba(155,155,162,0.78)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 3, y + 2, x + 1, y + 5);
        ctx.stroke();
      }
      ctx.fillStyle = '#facc15';
      for (const y of [140, 190, 236]) {
        ctx.beginPath();
        ctx.arc(F, y, 4.8, 0, Math.PI * 2);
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
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#c7d7f0';
      for (let x = 0; x < W; x += 12) ctx.fillRect(x, 0, 1.6, H);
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
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(F - 60, H - 30, 22, 14);
      ctx.fillRect(F + 38, H - 30, 22, 14);
      for (let y = 30; y < H; y += 40) {
        ctx.beginPath();
        ctx.arc(F, y, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(F + 64, 80, 44, 48);
      break;
    }
  }

  const ao = ctx.createLinearGradient(0, 0, 0, H);
  ao.addColorStop(0, 'rgba(0,0,0,0)');
  ao.addColorStop(0.78, 'rgba(0,0,0,0)');
  ao.addColorStop(1, 'rgba(0,0,0,0.28)');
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
//  SNUG OPTION A GLASSES & SHADES (Fitted precisely to each sculpted head!)
// =====================================================================================

function lensPath(style: string, outer: number, scale = 1): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const N = 40;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    let x = Math.cos(a);
    let y = Math.sin(a);
    let rx = 0.155;
    let ry = 0.125;
    if (style === 'thick') {
      rx = 0.158;
      ry = 0.154;
    } else if (style === 'cateye') {
      rx = 0.16;
      ry = 0.112;
      const wing = Math.pow(Math.max(0, Math.cos(a - (outer > 0 ? Math.PI * 0.2 : Math.PI * 0.8))), 5);
      x += outer * wing * 0.48;
      y += wing * 0.62;
    } else if (style === 'mirror') {
      // Sleek Option A wraparound sport-shade lens!
      rx = 0.175;
      ry = 0.105;
      if (y > 0) y *= 0.78;
      if (outer * x > 0) y *= 0.82;
    } else if (style === 'aviator' || style === 'amber') {
      rx = 0.168;
      ry = 0.132;
      // Classic bold masculine teardrop aviator
      if (y < 0) {
        y *= 1 + 0.34 * Math.max(0, outer * x * 0.7 + 0.3);
        x += outer * 0.10 * -y;
      } else {
        y *= 0.74;
      }
    }
    pts.push(new THREE.Vector2(x * rx * scale, y * ry * scale));
  }
  return pts;
}

let flameLensTexCache: THREE.CanvasTexture | null = null;
function getFlameLensTexture(): THREE.CanvasTexture {
  if (flameLensTexCache) return flameLensTexCache;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.38, '#1e293b');
  bg.addColorStop(0.75, '#7c2d12');
  bg.addColorStop(1, '#ea580c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 128);
  // Crisp blazing orange-gold flame tongues!
  for (let x = 6; x < 128; x += 22) {
    const h = 68 + ((x * 29) % 34);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(x - 12, 128);
    ctx.quadraticCurveTo(x - 4, 128 - h * 0.65, x + 2, 128 - h);
    ctx.quadraticCurveTo(x + 12, 128 - h * 0.52, x + 15, 128);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(x - 6, 128);
    ctx.quadraticCurveTo(x, 128 - h * 0.42, x + 3, 128 - h * 0.70);
    ctx.quadraticCurveTo(x + 8, 128 - h * 0.35, x + 9, 128);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.fillRect(0, 14, 128, 12);
  const tex = markShared(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  flameLensTexCache = tex;
  return tex;
}

function buildGlasses(racer: RacerConfig, shape: HeadShape, mats: DriverMaterialFactory, headGroup: THREE.Group) {
  const style = racer.appearance.glasses;
  if (style === 'none') return;
  const env = mats.envMap ?? null;

  const frameColor =
    style === 'cateye' ? 0x18181b :
    style === 'mirror' ? 0xe4e4e7 :
    style === 'amber' ? 0xd4a017 :
    style === 'aviator' ? 0xc8a232 : 0x111827;
  const lensColor =
    style === 'amber' ? 0xf59e0b :
    style === 'cateye' ? 0xfce7f3 :
    style === 'aviator' ? 0x111927 :
    style === 'mirror' ? 0xffffff : 0xe0f2fe;

  const frameMat = mats.makePaintMat(
    frameColor,
    style === 'thick' ? 0.25 : 0.10,
    style === 'thick' ? 0.20 : 0.90,
    1.15,
  );

  const lensMat = style === 'mirror'
    ? new THREE.MeshPhongMaterial({
        map: getFlameLensTexture(),
        emissive: 0x9a3412,
        emissiveIntensity: 0.22,
        specular: 0xfef08a,
        shininess: 180,
        envMap: env,
        reflectivity: 0.26,
        combine: THREE.AddOperation,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhongMaterial({
        color: lensColor,
        specular: 0xffffff,
        shininess: 190,
        envMap: env,
        reflectivity: 0.42,
        combine: THREE.AddOperation,
        transparent: true,
        opacity: style === 'thick' ? 0.16 : style === 'aviator' ? 0.84 : style === 'cateye' ? 0.22 : 0.56,
        depthWrite: false,
      });
  mats.register(lensMat);

  const lat = 0.165;
  const thick =
    style === 'thick' ? 0.036 :
    style === 'cateye' ? 0.028 :
    style === 'mirror' ? 0.019 : 0.015;
  const scale =
    style === 'thick' ? 1.16 :
    style === 'cateye' ? 1.08 :
    style === 'mirror' ? 1.12 : 1.08;

  const group = new THREE.Group();
  const zOffset = style === 'mirror' ? 0.050 : 0.042;

  for (const s of [-1, 1]) {
    const lensPts = lensPath(style, s, scale);
    const outerPts = lensPts.map((p) => {
      const len = p.length();
      return p.clone().multiplyScalar((len + thick) / Math.max(0.001, len));
    });
    const frameShape = new THREE.Shape(outerPts);
    frameShape.holes.push(new THREE.Path(lensPts.slice().reverse()));
    const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
      depth: style === 'thick' ? 0.042 : 0.022,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.005,
      bevelSegments: 2,
      curveSegments: 4,
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    const lensGeo = new THREE.ShapeGeometry(new THREE.Shape(lensPts));
    // Normalize lens UVs to 0..1 so Big Rick's flame texture maps cleanly across each lens!
    const uvAttr = lensGeo.attributes.uv as THREE.BufferAttribute;
    lensGeo.computeBoundingBox();
    const bb = lensGeo.boundingBox!;
    const bw = Math.max(0.001, bb.max.x - bb.min.x);
    const bh = Math.max(0.001, bb.max.y - bb.min.y);
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(i, (uvAttr.getX(i) - bb.min.x) / bw, (uvAttr.getY(i) - bb.min.y) / bh);
    }
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.z = 0.011;

    const holder = new THREE.Group();
    const p = headSurface(lat, s * 0.36, zOffset, shape);
    const yDrop = style === 'aviator' ? -0.026 : -0.014;
    holder.position.set(s * 0.195, p.y + yDrop, p.z + 0.018);
    holder.rotation.y = s * (style === 'mirror' ? 0.28 : 0.18);
    if (style === 'mirror') holder.rotation.z = -s * 0.07;
    holder.add(frame, lens);

    if (style === 'cateye') {
      const gemMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      for (let k = 0; k < 5; k++) {
        const gem = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), gemMat);
        gem.position.set(s * (0.11 + k * 0.022), 0.068 + k * 0.016, 0.030);
        holder.add(gem);
      }
    }
    group.add(holder);

    // Temple arm straight back over the ear
    const front = new THREE.Vector3(s * 0.36, p.y + 0.015, p.z - 0.03);
    const ear = headSurface(0.11, s * 1.48, 0.025, shape);
    const len = front.distanceTo(ear);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.026, len), frameMat);
    arm.position.copy(front).add(ear).multiplyScalar(0.5);
    arm.lookAt(ear);
    group.add(arm);
  }

  const bp = headSurface(lat, 0, zOffset + 0.035, shape);
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.046, thick * 0.48, 6, 10, Math.PI), frameMat);
  bridge.position.set(0, bp.y + 0.014, bp.z + 0.008);
  group.add(bridge);

  if (style === 'aviator' || style === 'amber' || style === 'mirror') {
    const topBar = new THREE.Mesh(
      new THREE.CylinderGeometry(style === 'mirror' ? 0.016 : 0.009, style === 'mirror' ? 0.016 : 0.009, 0.22, 6),
      frameMat,
    );
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, bp.y + 0.064, bp.z + 0.004);
    group.add(topBar);
  }
  headGroup.add(group);
}

// =====================================================================================
//  SCULPTED 3D HAIR LOCKS & CHARACTER HAIR MASTERPIECES
// =====================================================================================

function buildSculptedHairDetails(
  id: string,
  shape: HeadShape,
  def: HairDef,
  puffs: PuffSet | null,
  hairMat: THREE.MeshStandardMaterial,
  mats: DriverMaterialFactory,
  headGroup: THREE.Group,
  hairBouncer: THREE.Group,
): { ponytail?: THREE.Mesh } {
  const { makeMat } = mats;
  let ponytail: THREE.Mesh | undefined;

  if (id === 'gary') {
    // Clean gleaming bald dome! Snug sculpted 3D horseshoe fringe & sideburns hugging the skull
    for (const s of [-1, 1]) {
      const sbPts = [
        headSurface(0.06, s * 1.24, 0.014, shape),
        headSurface(-0.08, s * 1.28, 0.015, shape),
        headSurface(-0.22, s * 1.26, 0.010, shape),
      ];
      hairBouncer.add(new THREE.Mesh(
        taperedTube(new THREE.CatmullRomCurve3(sbPts), 8, 6, (t) => 0.026 * (1 - 0.45 * t), 0.55),
        hairMat,
      ));
      const hsPts = [
        headSurface(0.05, s * 1.28, 0.014, shape),
        headSurface(0.04, s * 1.66, 0.018, shape),
        headSurface(-0.02, s * 2.18, 0.020, shape),
        headSurface(-0.10, s * 2.85, 0.018, shape),
      ];
      hairBouncer.add(new THREE.Mesh(
        taperedTube(new THREE.CatmullRomCurve3(hsPts), 12, 7, (t) => 0.034 * (0.72 + 0.32 * Math.sin(t * Math.PI)), 0.52),
        hairMat,
      ));
    }
  } else if (id === 'barb') {
    // Swept golden Option A bangs wave + layered salon beehive curls!
    const bangPts = [
      headSurface(0.62, -0.58, 0.075, shape),
      headSurface(0.56, -0.10, 0.145, shape),
      headSurface(0.52, 0.48, 0.135, shape),
      headSurface(0.32, 0.96, 0.115, shape),
    ];
    hairBouncer.add(new THREE.Mesh(
      taperedTube(new THREE.CatmullRomCurve3(bangPts), 16, 9, (t) => 0.115 * Math.sin(t * Math.PI * 0.88 + 0.15) + 0.022, 0.75),
      hairMat,
    ));
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const lon0 = s * (1.02 + k * 0.34);
        const pts = [
          headSurface(0.55, lon0, 0.14, shape),
          headSurface(0.10, lon0 + s * 0.06, 0.13, shape),
          headSurface(-0.34, lon0 - s * 0.08, 0.10, shape),
          headSurface(-0.46, lon0 + s * 0.14, 0.18, shape),
        ];
        hairBouncer.add(new THREE.Mesh(
          taperedTube(new THREE.CatmullRomCurve3(pts), 12, 7, (t) => 0.078 * (1 - 0.32 * t), 0.85),
          hairMat,
        ));
      }
    }
  } else if (id === 'brenda') {
    // Option A chunky ribbed hot-pink hollow-core foam rollers with hair loops & silver clips!
    const curlerMat = makeMat(0xf4469c, 0.42, 0.02);
    const coreMat = makeMat(0xffe4f2, 0.48, 0.02);
    const clipMat = mats.makePaintMat(0xd4d4d8, 0.15, 0.9, 1.0);
    const curlerGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.27, 12);
    const coreGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.295, 10);
    const bandGeo = new THREE.TorusGeometry(0.098, 0.018, 6, 12);
    const spots: [number, number][] = [
      [1.26, 0.0], [0.98, 0.02], [0.92, 0.56], [0.92, -0.56], [0.68, 1.05], [0.68, -1.05],
      [0.58, 2.02], [0.58, -2.02], [0.90, 2.68], [0.94, Math.PI], [0.36, 1.56], [0.36, -1.56],
    ];
    for (let idx = 0; idx < spots.length; idx++) {
      const [lat, lon] = spots[idx];
      const n = dirFromLatLon(lat, lon);
      const p = hairSurfacePoint(def, puffs, n, 0.048, shape);
      const curler = new THREE.Mesh(curlerGeo, curlerMat);
      curler.add(new THREE.Mesh(coreGeo, coreMat));
      const wrap = new THREE.Mesh(bandGeo, hairMat);
      wrap.rotation.x = Math.PI / 2;
      curler.add(wrap);
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.024), clipMat);
      clip.position.set(0.095, 0, 0);
      curler.add(clip);

      curler.position.copy(p);
      const tangent = new THREE.Vector3(Math.cos(lon), (idx % 2 ? 0.18 : -0.18), -Math.sin(lon)).normalize();
      curler.quaternion.setFromUnitVectors(_Y, tangent);
      hairBouncer.add(curler);
    }
  } else if (id === 'rick') {
    for (let k = -3; k <= 3; k++) {
      const lon = k * 0.24;
      const pts = [
        headSurface(0.66, lon, 0.045, shape),
        headSurface(0.92, lon * 0.85, 0.165 - Math.abs(k) * 0.012, shape),
        headSurface(1.22, lon * 0.55, 0.145 - Math.abs(k) * 0.01, shape),
        headSurface(0.85, lon > 0 ? Math.PI - lon * 0.5 : -Math.PI - lon * 0.5, 0.08, shape),
      ];
      hairBouncer.add(new THREE.Mesh(
        taperedTube(new THREE.CatmullRomCurve3(pts), 12, 7, (t) => 0.068 * Math.sin(t * Math.PI * 0.85 + 0.15) + 0.016, 0.82),
        hairMat,
      ));
    }
    for (const s of [-1, 1]) {
      const sbPts = [
        headSurface(0.24, s * 1.18, 0.032, shape),
        headSurface(-0.08, s * 1.24, 0.034, shape),
        headSurface(-0.28, s * 1.16, 0.024, shape),
      ];
      hairBouncer.add(new THREE.Mesh(
        taperedTube(new THREE.CatmullRomCurve3(sbPts), 8, 6, (t) => 0.042 * (1 - 0.35 * t), 0.68),
        hairMat,
      ));
    }
  } else if (id === 'carl') {
    // Wild fluffy Option A 3D Einstein silver-white hair waves curving dynamically out BOTH sides!
    const r = rng(404);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 10; k++) {
        const lat0 = -0.18 + (k % 3) * 0.19 + (r() - 0.5) * 0.07;
        const lon0 = s * (1.26 + Math.floor(k / 3) * 0.36 + (r() - 0.5) * 0.14);
        const p0 = headSurface(lat0, lon0, 0.018, shape);
        const outDir = new THREE.Vector3(s * (0.90 + r() * 0.25), 0.14 + (k % 3 - 1) * 0.26, (r() - 0.5) * 0.40).normalize();
        const len = 0.22 + r() * 0.13;
        const p1 = p0.clone().addScaledVector(outDir, len * 0.52).add(new THREE.Vector3(0, 0.05, 0));
        const p2 = p0.clone().addScaledVector(outDir, len).add(new THREE.Vector3(-s * 0.02, 0.11 + (r() - 0.4) * 0.06, -0.05));
        hairBouncer.add(new THREE.Mesh(
          taperedTube(new THREE.CatmullRomCurve3([p0, p1, p2]), 10, 7, (t) => 0.082 * Math.sin((1 - t * 0.82) * Math.PI * 0.5) + 0.012, 0.85),
          hairMat,
        ));
      }
    }
  } else if (id === 'linda') {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const lon = s * (1.05 + k * 0.42);
        const pts = [
          headSurface(0.45, lon, 0.065, shape),
          headSurface(0.05, lon, 0.085, shape),
          headSurface(-0.34, lon + s * 0.08, 0.155, shape),
        ];
        hairBouncer.add(new THREE.Mesh(
          taperedTube(new THREE.CatmullRomCurve3(pts), 10, 6, (t) => 0.065 * (1 - 0.35 * t), 0.78),
          hairMat,
        ));
      }
    }
    const visorMat = new THREE.MeshPhongMaterial({
      color: 0xff3b9a,
      specular: 0xffffff,
      shininess: 110,
      transparent: true,
      opacity: 0.86,
      envMap: mats.envMap ?? null,
      reflectivity: 0.24,
      combine: THREE.AddOperation,
      side: THREE.DoubleSide,
    });
    mats.register(visorMat);
    const bandR = hairSurfacePoint(def, puffs, dirFromLatLon(0.62, Math.PI / 2), 0, shape).x + 0.012;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(bandR, bandR * 1.02, 0.095, 24, 1, true), visorMat);
    band.scale.set(1, 1, 0.98);
    band.position.set(0, headSurface(0.68, 0, 0, shape).y + 0.025, -0.01);
    band.rotation.x = -0.14;
    const brim = new THREE.Mesh(new THREE.RingGeometry(bandR * 0.98, bandR + 0.28, 24, 1, -0.15, Math.PI + 0.3), visorMat);
    brim.rotation.x = -Math.PI / 2 + 0.18;
    brim.rotation.z = Math.PI;
    brim.position.set(0, band.position.y - 0.015, 0.02);
    brim.scale.set(1, 0.98, 1);
    headGroup.add(band, brim);
  } else if (id === 'vern') {
    // Sleek Option A swept-back silver pompadour ridges + thick mullet ponytail + jaw beard!
    for (let k = -3; k <= 3; k++) {
      const lon = k * 0.24;
      const pts = [
        headSurface(0.68, lon, 0.04, shape),
        headSurface(0.95, lon * 0.85, 0.135 - Math.abs(k) * 0.008, shape),
        headSurface(1.24, lon * 0.55, 0.12, shape),
        headSurface(0.55, lon >= 0 ? Math.PI - lon * 0.5 : -Math.PI - lon * 0.5, 0.07, shape),
      ];
      hairBouncer.add(new THREE.Mesh(
        taperedTube(new THREE.CatmullRomCurve3(pts), 12, 7, (t) => 0.056 * Math.sin(t * Math.PI * 0.85 + 0.15) + 0.015, 0.78),
        hairMat,
      ));
    }
    const start = hairSurfacePoint(def, puffs, dirFromLatLon(-0.15, Math.PI), -0.01, shape);
    const curve = new THREE.CatmullRomCurve3([
      start,
      start.clone().add(new THREE.Vector3(0, -0.12, -0.16)),
      start.clone().add(new THREE.Vector3(0.03, -0.36, -0.26)),
      start.clone().add(new THREE.Vector3(0.0, -0.56, -0.22)),
    ]);
    ponytail = new THREE.Mesh(
      taperedTube(curve, 14, 9, (t) => 0.145 * (1 - t) * (0.65 + 0.6 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5)) + 0.018),
      hairMat,
    );
    const pivot = start.clone();
    ponytail.geometry.translate(-pivot.x, -pivot.y, -pivot.z);
    ponytail.position.copy(pivot);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.034, 6, 12), makeMat(0x111827, 0.6, 0.05));
    tie.position.set(0, -0.05, -0.06);
    tie.rotation.x = 0.6;
    ponytail.add(tie);
    headGroup.add(ponytail);

    // Sculpted salt-and-pepper jaw stubble beard + sleek mustache
    const beardDef: HairDef = {
      front: -0.52, side: 0.1, back: -0.1, bald: undefined,
      T: () => 0.026,
      puffs: { count: 90, radius: 0.18, amp: 0.014, seed: 91 },
      tex: 'straight',
      palette: ['#8d9198', '#b3b7bd', '#e6e8eb', '#5a5e64'],
      paintAlpha: 1,
    };
    const beardGeo = new THREE.SphereGeometry(1, 20, 14);
    const bp = beardGeo.attributes.position as THREE.BufferAttribute;
    const bPuffs = buildPuffs(beardDef);
    const nn = new THREE.Vector3();
    const out = new THREE.Vector3();
    for (let i = 0; i < bp.count; i++) {
      nn.fromBufferAttribute(bp, i).normalize();
      const lat = Math.asin(nn.y);
      const lon = Math.atan2(nn.x, nn.z);
      const chin = smoothstep(-0.50, -0.60, lat) * smoothstep(1.15, 0.85, Math.abs(lon));
      const jaw = smoothstep(0.55, 0.78, Math.abs(lon)) * smoothstep(1.75, 1.45, Math.abs(lon)) * smoothstep(0.02, -0.14, lat);
      const m = Math.min(1, chin + jaw) * smoothstep(-1.25, -1.0, lat) * (nn.z > -0.2 ? 1 : 0);
      const t = m * (0.024 + (bPuffs ? puffValue(bPuffs, nn) : 0)) - (1 - m) * 0.06;
      headPoint(nn, HEAD_R + t, shape, out);
      bp.setXYZ(i, out.x, out.y, out.z);
    }
    beardGeo.computeVertexNormals();
    fixSphereSeams(beardGeo, 20, 14);
    const beardMat = new THREE.MeshStandardMaterial({ map: getHairTexture('vern-beard', beardDef), roughness: 0.72 });
    mats.register(beardMat);
    headGroup.add(new THREE.Mesh(beardGeo, beardMat));
  } else if (id === 'debra') {
    const bandMat = makeMat(0xa3e635, 0.68, 0.0);
    const bandY = headSurface(0.62, 0, 0, shape).y;
    const bandR = HEAD_R * Math.cos(0.5) + 0.085;
    const band = new THREE.Mesh(new THREE.TorusGeometry(bandR, 0.060, 8, 24), bandMat);
    band.rotation.x = Math.PI / 2 - 0.3;
    band.position.set(0, bandY - 0.07, -0.02);
    band.scale.set(1.0, 0.98, 1.4);
    headGroup.add(band);
  }

  return { ponytail };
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
    ? [[0.38, -0.42], [0.45, -0.2], [0.53, 0.06], [0.56, 0.28], [0.54, 0.48], [0.49, 0.64], [0.42, 0.76], [0.27, 0.84], [0.16, 0.89]]
    : [[0.33, -0.42], [0.38, -0.2], [0.43, 0.06], [0.46, 0.30], [0.47, 0.50], [0.44, 0.65], [0.37, 0.76], [0.24, 0.84], [0.15, 0.89]];
  const geo = markShared(
    new THREE.LatheGeometry(
      prof.map(([rr, y]) => new THREE.Vector2(rr * ts, y)),
      22,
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
  const shape = HEAD_SHAPES[id] ?? 'dadSquare';
  const st = FACE_STYLES[id] ?? FACE_STYLES.gary;
  const ts = racer.weightClass === 'Heavy' ? 1.15 : racer.weightClass === 'Light' ? 0.96 : 1.05;

  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 0.96, -0.15);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, -0.05, -0.05);
  driverGroup.add(torsoPivot);

  const skinMat = makeMat(app.skinColor, 0.56, 0.0);
  const outfitTex = getOutfitTexture(racer);
  const outfitMat = makeMat(0xffffff, 0.68, 0.03, outfitTex);
  const sleeveMat = makeMat(0xffffff, 0.68, 0.03, getSleeveTexture(racer));
  // Fixed solidOutfitColor matching every Option A outfit!
  const solidOutfitColor =
    id === 'barb' ? 0xc58b3c :
    id === 'gary' ? 0x2f8f3c :
    id === 'brenda' ? 0x3898e0 :
    id === 'rick' ? 0x9c6238 :
    id === 'linda' ? 0x0ea5a4 :
    id === 'vern' ? 0x861440 :
    id === 'debra' ? 0x9333ea : 0xf1f5f9;
  const outfitSolidMat = makeMat(solidOutfitColor, 0.68, 0.03);

  // ---------------- Torso ----------------
  const torsoGeo = getTorsoGeometry(racer.weightClass, ts);
  const torso = new THREE.Mesh(torsoGeo, outfitMat);
  const chestW = id === 'gary' || id === 'vern' ? 1.28 : id === 'rick' ? 1.24 : 1.18;
  torso.scale.set(chestW, 1, 0.86);
  torsoPivot.add(torso);

  const neckR = id === 'gary' || id === 'rick' || id === 'vern' ? 0.175 : 0.145;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(neckR * 0.94, neckR * 1.1, 0.34, 12), skinMat);
  neck.position.set(0, 0.95, 0.0);
  torsoPivot.add(neck);

  // ---------------- Legs (visible thighs & knees in the cockpit) ----------------
  const pantsColor =
    id === 'gary' ? 0xc8b08a :
    id === 'brenda' ? 0xf9a8d4 :
    id === 'rick' ? 0x4b5563 :
    id === 'carl' ? 0x6b7280 :
    id === 'debra' || id === 'barb' ? 0x1f1d24 :
    id === 'linda' ? 0xf1f5f9 :
    id === 'vern' ? 0x3b5b8c : 0x3b5b8c;
  const pantsMat = makeMat(pantsColor, 0.78, 0.02);
  for (const s of [-1, 1]) {
    const hip = new THREE.Vector3(s * 0.19 * ts, -0.22, 0.08);
    const knee = new THREE.Vector3(s * 0.25 * ts, 0.02, 0.66);
    const shin = new THREE.Vector3(s * 0.26 * ts, -0.36, 0.92);
    for (const [a, b, r0] of [[hip, knee, 0.155], [knee, shin, 0.125]] as [THREE.Vector3, THREE.Vector3, number][]) {
      const len = a.distanceTo(b);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 0.9 * ts, r0 * ts, len, 10, 1, true), pantsMat);
      seg.position.copy(a).add(b).multiplyScalar(0.5);
      seg.quaternion.setFromUnitVectors(_Y, b.clone().sub(a).normalize());
      driverGroup.add(seg);
    }
    const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.132 * ts, 10, 8), pantsMat);
    kneeBall.position.copy(knee);
    driverGroup.add(kneeBall);
  }

  // ---------------- Anatomically Sculpted 3D Head ----------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.39, 0.03);
  torsoPivot.add(headGroup);

  const isBaldDome = id === 'gary' || id === 'carl';
  const faceMat = new THREE.MeshStandardMaterial({
    map: getFaceTexture(racer),
    roughness: id === 'gary' ? 0.24 : id === 'carl' ? 0.32 : 0.52,
    metalness: id === 'gary' ? 0.05 : 0.01,
  });
  register(faceMat);
  const headBackMat = isBaldDome
    ? makeMat(app.skinColor, id === 'gary' ? 0.22 : 0.30, id === 'gary' ? 0.06 : 0.02)
    : skinMat;
  const headMesh = new THREE.Mesh(getHeadGeometry(shape), [faceMat, headBackMat]);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Real 3D glossy eyes, sculpted lids, brows, nose & mouth!
  const { blinkGroup, eyesGroup } = build3DEyes(racer, shape, st, skinMat, mats, headGroup);
  const browsGroup = build3DBrows(racer, shape, st, mats, headGroup);
  build3DNose(racer, shape, mats, headGroup);
  const { normalMouth, shockMouth } = build3DMouth(racer, shape, st, mats, headGroup);

  // Sculpted 3D Ears (outer helix + inner hollow)
  const earInnerMat = makeMat(new THREE.Color(app.skinColor).multiplyScalar(0.74).getHex(), 0.68, 0);
  const earScale = id === 'gary' || id === 'carl' ? 1.18 : 1.02;
  for (const s of [-1, 1]) {
    const ep = headSurface(0.01, s * Math.PI * 0.5, -0.015, shape);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.122 * earScale, 12, 8), skinMat);
    ear.scale.set(0.42, 1.05, 0.74);
    ear.position.copy(ep);
    ear.rotation.y = s * 0.38;
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.076 * earScale, 8, 6), earInnerMat);
    inner.scale.set(0.28, 0.96, 0.62);
    inner.position.copy(ep).add(new THREE.Vector3(s * 0.036, 0, 0.012));
    inner.rotation.y = s * 0.38;
    headGroup.add(ear, inner);
  }

  // Earrings
  if (app.earringColor) {
    for (const s of [-1, 1]) {
      const ep = headSurface(-0.22, s * Math.PI * 0.5, 0.03, shape);
      if (id === 'linda' || id === 'barb') {
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), makePaintMat(0xfdfaf3, 0.08, 0.3, 1.2));
        pearl.position.copy(ep);
        headGroup.add(pearl);
      } else {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.02, 6, 16), makePaintMat(app.earringColor, 0.1, 0.95, 1.4));
        hoop.position.copy(ep).add(new THREE.Vector3(0, -0.09, 0));
        hoop.rotation.y = Math.PI / 2;
        headGroup.add(hoop);
      }
    }
  }

  // ---------------- Hair Shell + Sculpted 3D Hair Masterpieces ----------------
  const hairTex = getHairTexture(id, def);
  const hairMat = new THREE.MeshStandardMaterial({
    map: hairTex,
    roughness: id === 'barb' || id === 'vern' ? 0.38 : 0.50,
    metalness: 0.04,
  });
  register(hairMat);
  const { geo: shellGeo, puffs } = buildHairShell(id, def, shape);
  const hairShell = new THREE.Mesh(shellGeo, hairMat);
  const hairBouncer = new THREE.Group();
  hairBouncer.add(hairShell);
  headGroup.add(hairBouncer);

  const { ponytail } = buildSculptedHairDetails(id, shape, def, puffs, hairMat, mats, headGroup, hairBouncer);

  if (app.mustache) {
    // Big Rick's Option A massive multi-strand bristly curling handlebar mustache!
    const stacheMat = makeMat(0x7c7874, 0.62, 0.02, getHairTexture('rick-stache', {
      ...HAIR_DEFS.rick,
      palette: ['#5f5a56', '#948f8a', '#e8e6e3', '#36322f'],
    }));
    for (const s of [-1, 1]) {
      for (const layer of [0, 1]) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          const lon = s * (0.02 + t * (0.76 - layer * 0.08));
          const lat = -0.23 - layer * 0.045 - Math.sin(t * Math.PI * 0.8) * 0.14 + Math.pow(t, 2.5) * 0.44;
          pts.push(headSurface(lat, lon, 0.036 + t * 0.052 + layer * 0.01, shape));
        }
        const geo = taperedTube(
          new THREE.CatmullRomCurve3(pts),
          20,
          9,
          (t) => (layer === 0 ? 0.080 : 0.052) * Math.pow(1 - t, 0.65) + 0.015 * Math.sin(t * Math.PI) + 0.008,
        );
        headGroup.add(new THREE.Mesh(geo, stacheMat));
      }
    }
  }

  buildGlasses(racer, shape, mats, headGroup);

  // ---------------- Collars, Lapels, Jewellery & Signature Props ----------------
  if (id === 'gary' || id === 'carl' || id === 'vern') {
    const collarMat = id === 'gary' ? makeMat(0x236e2d, 0.66, 0.02) : id === 'carl' ? makeMat(0xffffff, 0.56, 0.02) : outfitSolidMat;
    for (const s of [-1, 1]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.030, 0.17), collarMat);
      flap.position.set(s * 0.11, 0.87, 0.15);
      flap.rotation.set(0.9, s * 0.5, s * (id === 'vern' ? 0.9 : 0.52));
      torsoPivot.add(flap);
    }
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.11, 18, 1, true), collarMat);
    band.position.set(0, 0.88, -0.02);
    torsoPivot.add(band);
  }
  if (id === 'barb') {
    // 3D sculpted blazer lapels + pink blouse collar + pearl necklace!
    const lapelMat = makeMat(0xc58b3c, 0.65, 0.02, getSleeveTexture(racer));
    const pinkMat = makeMat(0xec4899, 0.55, 0.02);
    for (const s of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.035), lapelMat);
      lapel.position.set(s * 0.16, 0.62, 0.34);
      lapel.rotation.set(-0.22, s * 0.38, -s * 0.18);
      torsoPivot.add(lapel);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.12), pinkMat);
      collar.position.set(s * 0.10, 0.86, 0.13);
      collar.rotation.set(0.85, s * 0.48, s * 0.55);
      torsoPivot.add(collar);
    }
    const pearlMat = makePaintMat(0xfdf8ee, 0.08, 0.3, 1.2);
    const pearlGeo = new THREE.SphereGeometry(0.028, 7, 6);
    for (let i = 0; i < 17; i++) {
      const a = -1.35 + (i / 16) * 2.7;
      const pearl = new THREE.Mesh(pearlGeo, pearlMat);
      pearl.position.set(Math.sin(a) * 0.21, 0.83 - Math.cos(a) * 0.10, Math.cos(a) * 0.21 + 0.04);
      torsoPivot.add(pearl);
    }
  }
  if (id === 'carl') {
    const tieMat = makeMat(app.tieColor ?? 0xdc2626, 0.42, 0.05);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), tieMat);
    knot.position.set(0, 0.84, 0.26);
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.036, 0.46, 4), tieMat);
    blade.rotation.y = Math.PI / 4;
    blade.scale.set(1, 1, 0.32);
    blade.position.set(0.035, 0.59, 0.34);
    blade.rotation.x = -0.25;
    blade.rotation.z = 0.16;
    torsoPivot.add(knot, blade);
    const protector = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.115, 0.024), makeMat(0xffffff, 0.3, 0.0));
    protector.position.set(0.21 * ts, 0.5, 0.34);
    protector.rotation.y = 0.45;
    torsoPivot.add(protector);
    [0x1d4ed8, 0xdc2626, 0x16a34a, 0xeab308, 0x111827].forEach((col, k) => {
      const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 6), makeMat(col, 0.4, 0.2));
      pen.position.set(0.16 * ts + k * 0.023, 0.578 + (k % 2 ? 0.012 : 0), 0.35 - k * 0.01);
      pen.rotation.z = (k - 2) * 0.05;
      torsoPivot.add(pen);
    });
  }
  if (id === 'brenda') {
    const lapelMat = makeMat(0xf8fafc, 0.88, 0.0);
    for (const s of [-1, 1]) {
      const pts = [
        new THREE.Vector3(s * 0.21, 0.88, -0.08),
        new THREE.Vector3(s * 0.22, 0.82, 0.20),
        new THREE.Vector3(s * 0.09, 0.56, 0.36),
        new THREE.Vector3(-s * 0.02, 0.32, 0.39),
      ];
      torsoPivot.add(new THREE.Mesh(taperedTube(new THREE.CatmullRomCurve3(pts), 14, 8, (t) => 0.076 * (1 - t * 0.45)), lapelMat));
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
    const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.21, 4, 10), makeMat(0x1e293b, 0.58, 0.05));
    pack.rotation.z = Math.PI / 2 + 0.5;
    pack.position.set(0.17, 0.22, 0.40 * ts);
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.014, 0.012), makePaintMat(0xcbd5e1, 0.2, 0.8, 1));
    zip.rotation.z = 0.5;
    zip.position.set(0.17, 0.24, 0.48 * ts);
    torsoPivot.add(pack, zip);
  }
  if (id === 'rick') {
    const tongMat = makePaintMat(0xe2e8f0, 0.1, 0.95, 1.2);
    for (const s of [-1, 1]) {
      const tong = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.38, 0.014), tongMat);
      tong.position.set(0.13 + s * 0.016, 0.04, 0.53);
      tong.rotation.z = -0.35 + s * 0.06;
      torsoPivot.add(tong);
    }
  }
  if (app.goldChain) {
    const chainMat = makePaintMat(0xfacc15, 0.08, 0.95, 1.5);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const frontPull = Math.max(0, Math.cos(a));
      pts.push(new THREE.Vector3(Math.sin(a) * 0.24, 0.86 - frontPull * 0.25, Math.cos(a) * 0.28 + frontPull * 0.16));
    }
    const chain = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 24, 0.030, 6, true), chainMat);
    const medal = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.026, 14), chainMat);
    medal.rotation.x = Math.PI / 2 - 0.35;
    medal.position.set(0, 0.58, 0.44);
    torsoPivot.add(chain, medal);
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
  for (const a of [Math.PI / 2, Math.PI * 1.15, -Math.PI * 0.15]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.025), spokeMat);
    spoke.position.set(Math.cos(a + Math.PI) * 0.15, Math.sin(a + Math.PI) * 0.15, 0);
    spoke.rotation.z = a + Math.PI;
    wheelSpin.add(spoke);
  }
  const topMark = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.09), makeMat(0xfacc15, 0.4, 0.1));
  topMark.position.set(0, 0.27, 0);
  wheelSpin.add(topMark);
  driverGroup.add(wheelPivot);

  // ---------------- Sturdy Caricature Arms with 2-Bone IK ----------------
  const longSleeve = id === 'barb' || id === 'brenda' || id === 'linda' || id === 'vern' || id === 'carl';
  const gloveMat =
    id === 'vern' ? makeMat(0x18181b, 0.4, 0.15) :
    id === 'barb' ? makeMat(0xb91c1c, 0.35, 0.1) :
    id === 'linda' ? makeMat(0xf9a8d4, 0.6, 0.02) : skinMat;
  const L1 = 0.38;
  const L2 = 0.36;
  const armBeef = id === 'gary' || id === 'rick' || id === 'vern' ? 1.14 : 1.0;

  const buildArm = (side: number): ArmRig => {
    const group = new THREE.Group();
    const upperG = new THREE.Group();
    const sleeveR = 0.132 * ts * armBeef;
    if (longSleeve) {
      const g = new THREE.CylinderGeometry(0.112 * ts * armBeef, sleeveR, L1, 10, 1, true);
      g.translate(0, L1 / 2, 0);
      upperG.add(new THREE.Mesh(g, sleeveMat));
    } else {
      const skinG = new THREE.CylinderGeometry(0.092 * ts * armBeef, 0.106 * ts * armBeef, L1, 10, 1, true);
      skinG.translate(0, L1 / 2, 0);
      upperG.add(new THREE.Mesh(skinG, skinMat));
      const slv = new THREE.CylinderGeometry(0.138 * ts * armBeef, sleeveR + 0.012, L1 * 0.56, 10, 1, true);
      slv.translate(0, L1 * 0.28, 0);
      upperG.add(new THREE.Mesh(slv, sleeveMat));
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.136 * ts * armBeef, 0.016, 6, 12), outfitSolidMat);
      hem.rotation.x = Math.PI / 2;
      hem.position.y = L1 * 0.56;
      upperG.add(hem);
    }
    const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(sleeveR + 0.024, 10, 8), outfitSolidMat);
    upperG.add(shoulderBall);

    const foreG = new THREE.Group();
    const foreMat = longSleeve ? sleeveMat : skinMat;
    const fg = new THREE.CylinderGeometry(0.080 * ts * armBeef, (longSleeve ? 0.108 : 0.094) * ts * armBeef, L2, 10, 1, true);
    fg.translate(0, L2 / 2, 0);
    foreG.add(new THREE.Mesh(fg, foreMat));
    if (longSleeve) {
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.088 * ts * armBeef, 0.088 * ts * armBeef, 0.06, 10), id === 'brenda' ? makeMat(0xf8fafc, 0.9, 0) : outfitSolidMat);
      cuff.position.y = L2 - 0.03;
      foreG.add(cuff);
    }
    if (id === 'gary' && side < 0) {
      // Classic Option A dad wristwatch on Gary's left wrist!
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.036, 10), makeMat(0x27272a, 0.5, 0.2));
      band.position.y = L2 - 0.07;
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.018, 10), makePaintMat(0xe2e8f0, 0.15, 0.85, 1.2));
      dial.rotation.z = Math.PI / 2;
      dial.position.set(-0.095, L2 - 0.07, 0);
      foreG.add(band, dial);
    }
    if (id === 'debra') {
      const wb = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.08, 10), makeMat(0x84cc16, 0.75, 0.0));
      wb.position.y = L2 - 0.05;
      foreG.add(wb);
    }
    if (id === 'vern') {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.044, 10), makePaintMat(0xfacc15, 0.1, 0.95, 1.4));
      watch.position.y = L2 - 0.08;
      foreG.add(watch);
    }
    const elbow = new THREE.Mesh(new THREE.SphereGeometry((longSleeve ? 0.112 : 0.094) * ts * armBeef, 8, 7), longSleeve ? outfitSolidMat : skinMat);
    foreG.add(elbow);

    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.106 * (armBeef * 0.96), 10, 8), gloveMat);
    palm.scale.set(1.0, 1.15, 0.92);
    palm.position.y = 0.04;
    const knuckles = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.105, 3, 6), gloveMat);
    knuckles.rotation.z = Math.PI / 2;
    knuckles.position.set(0, 0.102, 0.05);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.072, 3, 6), gloveMat);
    thumb.position.set(-side * 0.074, 0.06, 0.04);
    thumb.rotation.z = side * 0.9;
    hand.add(palm, knuckles, thumb);
    if (id === 'vern' || id === 'barb') {
      const cuffRing = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.082, 0.05, 8), gloveMat);
      cuffRing.position.y = -0.04;
      hand.add(cuffRing);
    }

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
      shoulderLocal: new THREE.Vector3(side * 0.47 * ts, 0.71, 0.0),
      target: new THREE.Vector3(),
    };
  };

  const armL = buildArm(1);
  const armR = buildArm(-1);
  driverGroup.add(armL.group, armR.group);

  // Merge static sub-meshes per rigid driver pivot — preserves ALL animated facial groups (blink, shock, brows, hair!)
  const headExclude = new Set<THREE.Object3D>([hairBouncer, blinkGroup, eyesGroup, browsGroup, normalMouth, shockMouth]);
  if (ponytail) headExclude.add(ponytail);
  const hairExclude = new Set<THREE.Object3D>();
  if (ponytail) hairExclude.add(ponytail);

  mergeStaticChildrenByMaterial(
    driverGroup,
    new Set<THREE.Object3D>([torsoPivot, wheelPivot, armL.group, armR.group]),
  );
  mergeStaticChildrenByMaterial(torsoPivot, new Set<THREE.Object3D>([headGroup]));
  mergeStaticChildrenByMaterial(headGroup, headExclude);
  mergeStaticChildrenByMaterial(hairBouncer, hairExclude);
  mergeStaticChildrenByMaterial(eyesGroup);
  mergeStaticChildrenByMaterial(browsGroup);
  mergeStaticChildrenByMaterial(normalMouth);
  mergeStaticChildrenByMaterial(wheelSpin);

  // ---------------- Pose & 3D Facial Expression Solver ----------------
  const gripLocal = new THREE.Vector3();
  const wheelMatrix = new THREE.Matrix4();
  const shoulderTmp = new THREE.Vector3();
  const desired = new THREE.Vector3();
  let blinkTimer = 1.5 + Math.random() * 3;
  let blinkHold = 0;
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

    wheelSpin.rotation.z = THREE.MathUtils.lerp(wheelSpin.rotation.z, -p.steer * 0.75 - p.driftDir * 0.35, snap ? 1 : 0.3);
    if (!celebrate && !panic) {
      wheelSpin.updateMatrix();
      wheelMatrix.multiplyMatrices(wheelPivot.matrix, wheelSpin.matrix);
    }

    torsoPivot.rotation.z = THREE.MathUtils.lerp(torsoPivot.rotation.z, -p.steer * 0.16 - p.driftDir * 0.12, snap ? 1 : 0.18);
    torsoPivot.rotation.x = THREE.MathUtils.lerp(torsoPivot.rotation.x, p.isBoosting ? 0.1 : panic ? -0.12 : 0, snap ? 1 : 0.12);
    torsoPivot.updateMatrix();

    headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, p.steer * 0.38 + p.driftDir * 0.18, snap ? 1 : 0.15);
    headGroup.rotation.z = THREE.MathUtils.lerp(headGroup.rotation.z, panic ? Math.sin(p.time * 18) * 0.15 : 0, snap ? 1 : 0.2);
    headGroup.position.y = 1.39 + Math.sin(p.time * 13) * Math.min(0.02, Math.abs(p.speed) * 0.0006);

    for (let ai = 0; ai < 2; ai++) {
      const arm = arms[ai];
      if (celebrate) {
        const pump = Math.sin(p.time * 9 + arm.side) * 0.08;
        desired.set(arm.side * 0.64 * ts, 1.62 + pump, 0.22);
        desired.applyMatrix4(torsoPivot.matrix);
      } else if (panic) {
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

    // Real 3D animated facial expressions: blink, shock brow lift, and 3D O-gasp mouth!
    let isBlinking = false;
    if (!panic && !snap) {
      blinkTimer -= p.dt;
      if (blinkTimer <= 0) {
        blinkHold = 0.12;
        blinkTimer = 2.0 + Math.random() * 3.4;
      }
      if (blinkHold > 0) {
        blinkHold -= p.dt;
        isBlinking = true;
      }
    }
    blinkGroup.visible = isBlinking;
    eyesGroup.visible = !isBlinking;
    normalMouth.visible = !panic;
    shockMouth.visible = panic;
    const targetBrowY = panic ? 0.048 : celebrate ? 0.022 : 0;
    browsGroup.position.y = THREE.MathUtils.lerp(browsGroup.position.y, targetBrowY, snap ? 1 : 0.25);

    // Bouncy hair spring
    if (!snap) {
      if (p.isGrounded && !wasGrounded) hairVel -= 2.4;
      wasGrounded = p.isGrounded;
      const accel = -hairOff * 140 - hairVel * 9 + Math.sin(p.time * 21) * Math.min(1, Math.abs(p.speed) * 0.02) * 0.9;
      hairVel += accel * p.dt;
      hairOff += hairVel * p.dt;
      hairOff = THREE.MathUtils.clamp(hairOff, -0.12, 0.12);
      const bouncy = id === 'barb' || id === 'debra' || id === 'carl' || id === 'brenda' ? 1 : 0.35;
      hairBouncer.scale.set(1 - hairOff * 0.3 * bouncy, 1 + hairOff * bouncy, 1 - hairOff * 0.3 * bouncy);
      if (ponytail) {
        ponytail.rotation.x = -Math.min(0.6, Math.abs(p.speed) * 0.012) + Math.sin(p.time * 11) * 0.06;
        ponytail.rotation.z = Math.sin(p.time * 7) * 0.12 - p.steer * 0.25;
      }
    }
  };

  pose({ dt: 0.016, time: 0, speed: 0, steer: 0, driftDir: 0, isBoosting: false, isGrounded: true, spinoutTimer: 0, trickTimer: 0, hitFlash: 0, squishTimer: 0 }, true);

  return {
    driverGroup,
    torsoPivot,
    headGroup,
    leftArm: armL.group,
    rightArm: armR.group,
    ponytail,
    update: (p) => pose(p, false),
  };
}

/** Utility used by the kart builder: solid hair colour for matching accents. */
export function getHairBaseColor(id: string): number {
  return new THREE.Color((HAIR_DEFS[id] ?? HAIR_DEFS.gary).palette[0]).getHex();
}
