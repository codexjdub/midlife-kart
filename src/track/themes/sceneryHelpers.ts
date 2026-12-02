import * as THREE from 'three';
import { TrackSpline } from '../TrackSpline';

export interface SceneryOrbiter {
  obj: THREE.Object3D;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  baseY: number;
  speed: number;
  phase: number;
  bobAmp: number;
  faceTangent: boolean;
}

export interface SceneryContext {
  spline: TrackSpline;
  group: THREE.Group;
  disposables: { dispose: () => void }[];
  animatedProps: THREE.Object3D[];
  fireProps: THREE.Object3D[];
  swayingPalms: THREE.Object3D[];
  shaderMaterials: THREE.ShaderMaterial[];
  orbiters: SceneryOrbiter[];
  envMap?: THREE.CubeTexture;
}

export function createFoliageTexture(): THREE.CanvasTexture {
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

export function createBarkTexture(palm = false): THREE.CanvasTexture {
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

export function createPalmFrondTexture(): THREE.CanvasTexture {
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

export function buildCurvedPalmFrondGeo(): THREE.BufferGeometry {
  // Arched 3D curved frond plane (base at origin, curves outward along +Z and droops gracefully downward!)
  const geo = new THREE.PlaneGeometry(3.2, 7.6, 2, 5);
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

export function createStoneMasonryTexture(): THREE.CanvasTexture {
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

export function createStadiumTierTexture(): THREE.CanvasTexture {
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

export function createGasGiantTexture(): THREE.CanvasTexture {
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

export function createBlimpTexture(): THREE.CanvasTexture {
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

export function createSponsorBillboardTexture(label: string, bgA: string, bgB: string, accent: string): THREE.CanvasTexture {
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

export function createQBlockTexture(): THREE.CanvasTexture {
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

const _ibPos = new THREE.Vector3();
const _ibScale = new THREE.Vector3();
const _ibEuler = new THREE.Euler();
const _ibQuat = new THREE.Quaternion();
const _ibLocal = new THREE.Matrix4();
const _ibDefaultColor = new THREE.Color(0xffffff);

interface InstanceBucket {
  matrices: THREE.Matrix4[];
  colors: (THREE.Color | null)[];
  hasColor: boolean;
}

/**
 * Collects static scenery transforms grouped by (BufferGeometry, Material) and
 * flushes them into minimal THREE.InstancedMesh draw calls with frozen matrices
 * and accurate bounding spheres for frustum culling.
 */
export class InstancedBatch {
  private readonly buckets = new Map<THREE.BufferGeometry, Map<THREE.Material, InstanceBucket>>();

  private getBucket(geo: THREE.BufferGeometry, mat: THREE.Material): InstanceBucket {
    let byMat = this.buckets.get(geo);
    if (!byMat) {
      byMat = new Map();
      this.buckets.set(geo, byMat);
    }
    let bucket = byMat.get(mat);
    if (!bucket) {
      bucket = { matrices: [], colors: [], hasColor: false };
      byMat.set(mat, bucket);
    }
    return bucket;
  }

  public addMatrix(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrix: THREE.Matrix4,
    color?: number | THREE.Color,
  ): void {
    const bucket = this.getBucket(geo, mat);
    bucket.matrices.push(matrix.clone());
    if (color !== undefined) {
      bucket.colors.push(color instanceof THREE.Color ? color.clone() : new THREE.Color(color));
      bucket.hasColor = true;
    } else {
      bucket.colors.push(null);
    }
  }

  public addWorld(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    color?: number | THREE.Color,
  ): void {
    _ibPos.set(x, y, z);
    _ibEuler.set(rx, ry, rz);
    _ibQuat.setFromEuler(_ibEuler);
    _ibScale.set(sx, sy, sz);
    _ibLocal.compose(_ibPos, _ibQuat, _ibScale);
    this.addMatrix(geo, mat, _ibLocal, color);
  }

  public addLocal(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    parentMatrix: THREE.Matrix4,
    lx: number,
    ly: number,
    lz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    color?: number | THREE.Color,
  ): void {
    _ibPos.set(lx, ly, lz);
    _ibEuler.set(rx, ry, rz);
    _ibQuat.setFromEuler(_ibEuler);
    _ibScale.set(sx, sy, sz);
    _ibLocal.compose(_ibPos, _ibQuat, _ibScale);
    _ibLocal.premultiply(parentMatrix);
    this.addMatrix(geo, mat, _ibLocal, color);
  }

  public getBucketCount(): number {
    let total = 0;
    this.buckets.forEach((byMat) => {
      total += byMat.size;
    });
    return total;
  }

  public getInstanceCount(): number {
    let total = 0;
    this.buckets.forEach((byMat) => {
      byMat.forEach((b) => {
        total += b.matrices.length;
      });
    });
    return total;
  }

  public flush(group: THREE.Group, disposables: { dispose: () => void }[]): THREE.InstancedMesh[] {
    const meshes: THREE.InstancedMesh[] = [];
    const emitBatch = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      indices: number[],
      bucket: { matrices: THREE.Matrix4[]; colors: (THREE.Color | null)[]; hasColor: boolean },
    ) => {
      const n = indices.length;
      if (n === 0) return;
      const im = new THREE.InstancedMesh(geo, mat, n);
      for (let i = 0; i < n; i++) {
        const src = indices[i];
        im.setMatrixAt(i, bucket.matrices[src]);
        if (bucket.hasColor) {
          im.setColorAt(i, bucket.colors[src] ?? _ibDefaultColor);
        }
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.computeBoundingBox();
      im.matrixAutoUpdate = false;
      im.updateMatrix();
      group.add(im);
      disposables.push(im);
      meshes.push(im);
    };

    this.buckets.forEach((byMat, geo) => {
      byMat.forEach((bucket, mat) => {
        const count = bucket.matrices.length;
        if (count === 0) return;

        // Spatial 2x2 quadrant partitioning enables frustum culling of off-screen scenery behind the camera!
        if (count >= 16) {
          let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
          for (let i = 0; i < count; i++) {
            const e = bucket.matrices[i].elements;
            const x = e[12];
            const z = e[14];
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (z < minZ) minZ = z;
            if (z > maxZ) maxZ = z;
          }
          if (maxX - minX > 160 || maxZ - minZ > 160) {
            const midX = (minX + maxX) * 0.5;
            const midZ = (minZ + maxZ) * 0.5;
            const quads: [number[], number[], number[], number[]] = [[], [], [], []];
            for (let i = 0; i < count; i++) {
              const e = bucket.matrices[i].elements;
              const q = (e[12] >= midX ? 1 : 0) | (e[14] >= midZ ? 2 : 0);
              quads[q].push(i);
            }
            for (let q = 0; q < 4; q++) {
              emitBatch(geo, mat, quads[q], bucket);
            }
            return;
          }
        }

        const im = new THREE.InstancedMesh(geo, mat, count);
        for (let i = 0; i < count; i++) {
          im.setMatrixAt(i, bucket.matrices[i]);
          if (bucket.hasColor) {
            im.setColorAt(i, bucket.colors[i] ?? _ibDefaultColor);
          }
        }
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        im.computeBoundingBox();
        im.matrixAutoUpdate = false;
        im.updateMatrix();
        group.add(im);
        disposables.push(im);
        meshes.push(im);
      });
    });
    this.buckets.clear();
    return meshes;
  }
}

/**
 * Merges multiple compatible BufferGeometries (with position, normal, optional uv,
 * and optional index) into a single static BufferGeometry to cut draw calls.
 */
export function mergeSimpleGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  let hasUv = true;
  let hasIndex = false;

  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    if (!g.attributes.uv) hasUv = false;
    if (g.index) {
      hasIndex = true;
      totalIndices += g.index.count;
    } else {
      totalIndices += g.attributes.position.count;
    }
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = hasUv ? new Float32Array(totalVerts * 2) : null;
  const indices = hasIndex ? new Uint32Array(totalIndices) : null;

  let vOffset = 0;
  let iOffset = 0;

  for (const g of geos) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    positions.set(pos.array as Float32Array, vOffset * 3);
    if (norm) normals.set(norm.array as Float32Array, vOffset * 3);
    if (uvs && uv) uvs.set(uv.array as Float32Array, vOffset * 2);

    if (indices) {
      if (g.index) {
        const idxArr = g.index.array;
        for (let i = 0; i < idxArr.length; i++) {
          indices[iOffset + i] = idxArr[i] + vOffset;
        }
        iOffset += idxArr.length;
      } else {
        for (let i = 0; i < pos.count; i++) {
          indices[iOffset + i] = vOffset + i;
        }
        iOffset += pos.count;
      }
    }
    vOffset += pos.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (indices) merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds a single merged BufferGeometry containing all 9 arching feathered palm fronds
 * for a swaying palm crown (9 draw calls -> 1 draw call per palm!).
 */
export function buildMergedPalmCrownFrondGeo(): THREE.BufferGeometry {
  const base = buildCurvedPalmFrondGeo();
  const parts: THREE.BufferGeometry[] = [];
  const mat = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3(0, 0, 0);
  const scale = new THREE.Vector3();

  for (let fr = 0; fr < 9; fr++) {
    const copy = base.clone();
    euler.set(fr % 2 === 0 ? 0.14 : -0.18, (fr / 9) * Math.PI * 2, 0, 'XYZ');
    quat.setFromEuler(euler);
    const sc = fr % 2 === 0 ? 1.24 : 1.05;
    scale.set(sc, sc, sc);
    mat.compose(pos, quat, scale);
    copy.applyMatrix4(mat);
    parts.push(copy);
  }

  const merged = mergeSimpleGeometries(parts);
  base.dispose();
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Builds a single merged BufferGeometry containing the 3 coconuts tucked under a palm crown.
 */
export function buildMergedCoconutClusterGeo(): THREE.BufferGeometry {
  const base = new THREE.SphereGeometry(0.44, 8, 8);
  const parts: THREE.BufferGeometry[] = [];
  const mat = new THREE.Matrix4();

  for (let c = 0; c < 3; c++) {
    const copy = base.clone();
    const ang = (c / 3) * Math.PI * 2;
    mat.makeTranslation(Math.cos(ang) * 0.58, -0.45, Math.sin(ang) * 0.58);
    copy.applyMatrix4(mat);
    parts.push(copy);
  }

  const merged = mergeSimpleGeometries(parts);
  base.dispose();
  parts.forEach((p) => p.dispose());
  return merged;
}


