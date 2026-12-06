import * as THREE from 'three';
import { TrackConfig } from '../data/tracks';

export interface TrackFrame {
  index: number;
  t: number; // 0..1
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  normal: THREE.Vector3;
  halfWidth: number;
  openEdge: boolean;
  curvature: number; // signed curvature for AI cornering
  isAntiGrav: boolean;
  bankAngle: number; // radians; >0 lifts +right edge, <0 lifts -left edge
}

export interface TrackProjection {
  index: number;
  t: number;
  lateral: number; // signed distance from centerline (+right, -left)
  groundY: number;
  frame: TrackFrame;
  distanceSq: number;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);

/** Pure helper: smoothly eases Anti-Gravity banking in/out across zone boundaries. */
export function computeAntiGravBank(
  t: number,
  zones?: { tStart: number; tEnd: number; bankAngle: number }[],
): { isAntiGrav: boolean; bankAngle: number } {
  if (!zones || zones.length === 0) {
    return { isAntiGrav: false, bankAngle: 0 };
  }
  const wrapped = ((t % 1) + 1) % 1;
  for (const z of zones) {
    if (wrapped >= z.tStart && wrapped <= z.tEnd) {
      const span = Math.max(0.001, z.tEnd - z.tStart);
      const easeLen = Math.min(0.025, span * 0.25);
      const distIn = wrapped - z.tStart;
      const distOut = z.tEnd - wrapped;
      let weight = 1;
      if (distIn < easeLen) {
        const u = distIn / easeLen;
        weight = u * u * (3 - 2 * u);
      } else if (distOut < easeLen) {
        const u = distOut / easeLen;
        weight = u * u * (3 - 2 * u);
      }
      return { isAntiGrav: true, bankAngle: z.bankAngle * weight };
    }
  }
  return { isAntiGrav: false, bankAngle: 0 };
}

export class TrackSpline {
  public readonly config: TrackConfig;
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly frames: TrackFrame[] = [];
  public readonly totalLength: number;
  public readonly sampleCount: number;
  public readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number };

  constructor(config: TrackConfig, sampleCount = 520) {
    this.config = config;
    this.sampleCount = sampleCount;

    const pts = config.controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.45);
    this.totalLength = this.curve.getLength();

    const cpCount = config.controlPoints.length;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i < sampleCount; i++) {
      const t = i / sampleCount;
      const position = this.curve.getPointAt(t);
      const tangent = this.curve.getTangentAt(t).normalize();

      const right = new THREE.Vector3().crossVectors(tangent, WORLD_UP);
      if (right.lengthSq() < 1e-6) {
        right.set(1, 0, 0);
      } else {
        right.normalize();
      }
      const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();

      // Interpolate control point properties
      const scaled = t * cpCount;
      const cpIdx = Math.floor(scaled) % cpCount;
      const nextCpIdx = (cpIdx + 1) % cpCount;
      const frac = scaled - Math.floor(scaled);
      const cpA = config.controlPoints[cpIdx];
      const cpB = config.controlPoints[nextCpIdx];
      const halfWidth = THREE.MathUtils.lerp(
        cpA.width ?? config.defaultHalfWidth,
        cpB.width ?? config.defaultHalfWidth,
        frac,
      );
      const openEdge = Boolean(cpA.openEdge && cpB.openEdge);
      const ag = computeAntiGravBank(t, config.antiGravZones);

      if (position.x < minX) minX = position.x;
      if (position.x > maxX) maxX = position.x;
      if (position.z < minZ) minZ = position.z;
      if (position.z > maxZ) maxZ = position.z;

      this.frames.push({
        index: i,
        t,
        position,
        tangent,
        right,
        normal,
        halfWidth,
        openEdge,
        curvature: 0,
        isAntiGrav: ag.isAntiGrav,
        bankAngle: ag.bankAngle,
      });
    }

    // Compute signed curvature across each frame
    for (let i = 0; i < sampleCount; i++) {
      const prev = this.frames[(i - 4 + sampleCount) % sampleCount];
      const next = this.frames[(i + 4) % sampleCount];
      const curr = this.frames[i];
      const deltaTan = new THREE.Vector3().subVectors(next.tangent, prev.tangent);
      curr.curvature = deltaTan.dot(curr.right);
    }

    const pad = config.defaultHalfWidth + 18;
    this.bounds = {
      minX: minX - pad,
      maxX: maxX + pad,
      minZ: minZ - pad,
      maxZ: maxZ + pad,
    };
  }

  public getFrameAtT(t: number): TrackFrame {
    const wrapped = ((t % 1) + 1) % 1;
    const idx = Math.floor(wrapped * this.sampleCount) % this.sampleCount;
    return this.frames[idx];
  }

  public getWorldPoint(t: number, lateralOffset = 0, heightOffset = 0): THREE.Vector3 {
    const wrapped = ((t % 1) + 1) % 1;
    const fIdx = wrapped * this.sampleCount;
    const i0 = Math.floor(fIdx) % this.sampleCount;
    const i1 = (i0 + 1) % this.sampleCount;
    const frac = fIdx - Math.floor(fIdx);
    const f0 = this.frames[i0];
    const f1 = this.frames[i1];

    const pos = new THREE.Vector3().lerpVectors(f0.position, f1.position, frac);
    const right = new THREE.Vector3().lerpVectors(f0.right, f1.right, frac).normalize();
    const bankAngle = THREE.MathUtils.lerp(f0.bankAngle, f1.bankAngle, frac);
    const halfWidth = THREE.MathUtils.lerp(f0.halfWidth, f1.halfWidth, frac);
    const clampedLat = THREE.MathUtils.clamp(lateralOffset, -halfWidth - 2.0, halfWidth + 2.0);
    pos.addScaledVector(right, lateralOffset);
    pos.y += Math.sin(bankAngle) * clampedLat + heightOffset;
    return pos;
  }

  public project(pos: THREE.Vector3, hintIndex?: number): TrackProjection {
    const out: TrackProjection = {
      index: 0,
      t: 0,
      lateral: 0,
      groundY: 0,
      frame: this.frames[0],
      distanceSq: 0,
    };
    return this.projectInto(pos, out, hintIndex);
  }

  public projectInto(pos: THREE.Vector3, out: TrackProjection, hintIndex?: number): TrackProjection {
    const n = this.sampleCount;
    const frames = this.frames;
    const px = pos.x;
    const pz = pos.z;
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex !== undefined) {
      const windowBack = 18;
      const windowAhead = 28;
      for (let off = -windowBack; off <= windowAhead; off++) {
        let i = hintIndex + off;
        if (i < 0) i += n;
        else if (i >= n) i -= n;
        const p = frames[i].position;
        const dx = px - p.x;
        const dz = pz - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
      // Fallback to 2-pass coarse-to-fine scan if far from hint (82 checks vs 520 = 6.3x faster!)
      if (bestDistSq > 1600) {
        bestDistSq = Infinity;
        const stride = 8;
        for (let i = 0; i < n; i += stride) {
          const p = frames[i].position;
          const dx = px - p.x;
          const dz = pz - p.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }
        const coarseIdx = bestIdx;
        for (let off = -stride; off <= stride; off++) {
          let i = coarseIdx + off;
          if (i < 0) i += n;
          else if (i >= n) i -= n;
          const p = frames[i].position;
          const dx = px - p.x;
          const dz = pz - p.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }
      }
    } else {
      const stride = 8;
      for (let i = 0; i < n; i += stride) {
        const p = frames[i].position;
        const dx = px - p.x;
        const dz = pz - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
      const coarseIdx = bestIdx;
      for (let off = -stride; off <= stride; off++) {
        let i = coarseIdx + off;
        if (i < 0) i += n;
        else if (i >= n) i -= n;
        const p = frames[i].position;
        const dx = px - p.x;
        const dz = pz - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    const frame = frames[bestIdx];
    const nextFrame = frames[(bestIdx + 1) % n];
    const prevFrame = frames[(bestIdx - 1 + n) % n];

    const relX = px - frame.position.x;
    const relZ = pz - frame.position.z;

    // Fine fractional interpolation along segment
    const segForward = relX * frame.tangent.x + relZ * frame.tangent.z;
    const segLen = this.totalLength / n;
    const frac = THREE.MathUtils.clamp(segForward / segLen, -0.5, 0.5);

    const interpT = (((bestIdx + frac) / n) % 1 + 1) % 1;
    const lateral = relX * frame.right.x + relZ * frame.right.z;
    const interpBank =
      frac >= 0
        ? THREE.MathUtils.lerp(frame.bankAngle, nextFrame.bankAngle, frac)
        : THREE.MathUtils.lerp(frame.bankAngle, prevFrame.bankAngle, -frac);
    const clampedLat = THREE.MathUtils.clamp(lateral, -frame.halfWidth - 2.0, frame.halfWidth + 2.0);
    const baseY =
      frac >= 0
        ? THREE.MathUtils.lerp(frame.position.y, nextFrame.position.y, frac)
        : THREE.MathUtils.lerp(frame.position.y, prevFrame.position.y, -frac);
    const groundY = baseY + Math.sin(interpBank) * clampedLat;

    out.index = bestIdx;
    out.t = interpT;
    out.lateral = lateral;
    out.groundY = groundY;
    out.frame = frame;
    out.distanceSq = bestDistSq;
    return out;
  }
}
