import * as THREE from 'three';

export interface ReplayKartPose {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  steer: number;
  driftDir: number;
  isBoosting: boolean;
}

const MAX_FRAMES = 300; // 10 seconds at 30 Hz
const RECORD_DT = 1 / 30;
const FLOATS_PER_KART = 8;

/**
 * Zero-GC fixed-size ring buffer recording the last 10 seconds of all karts
 * for instant TV-broadcast Highlight Replays!
 */
export class ReplayRecorder {
  private readonly maxKarts: number;
  private readonly times = new Float32Array(MAX_FRAMES);
  private readonly data: Float32Array;
  private head = 0;
  private count = 0;
  private accum = 0;
  private simTime = 0;

  constructor(maxKarts = 8) {
    this.maxKarts = maxKarts;
    this.data = new Float32Array(MAX_FRAMES * maxKarts * FLOATS_PER_KART);
  }

  public reset() {
    this.head = 0;
    this.count = 0;
    this.accum = 0;
    this.simTime = 0;
  }

  public getDuration(): number {
    if (this.count < 2) return 0;
    const oldest = (this.head - this.count + MAX_FRAMES) % MAX_FRAMES;
    const newest = (this.head - 1 + MAX_FRAMES) % MAX_FRAMES;
    return Math.max(0, this.times[newest] - this.times[oldest]);
  }

  public getFrameCount(): number {
    return this.count;
  }

  public recordStep(
    dt: number,
    karts: readonly {
      position: THREE.Vector3;
      heading: number;
      speed: number;
      driftDir: number;
      boostTimer: number;
      starTimer?: number;
      visualSteer?: number;
    }[],
  ) {
    this.simTime += dt;
    this.accum += dt;
    if (this.accum < RECORD_DT && this.count > 0) return;
    this.accum = 0;

    const slot = this.head;
    this.times[slot] = this.simTime;
    const base = slot * this.maxKarts * FLOATS_PER_KART;
    const n = Math.min(karts.length, this.maxKarts);
    for (let k = 0; k < n; k++) {
      const kart = karts[k];
      const off = base + k * FLOATS_PER_KART;
      this.data[off] = kart.position.x;
      this.data[off + 1] = kart.position.y;
      this.data[off + 2] = kart.position.z;
      this.data[off + 3] = kart.heading;
      this.data[off + 4] = kart.speed;
      this.data[off + 5] = kart.visualSteer ?? 0;
      this.data[off + 6] = kart.driftDir;
      this.data[off + 7] = kart.boostTimer > 0 || (kart.starTimer ?? 0) > 0 ? 1 : 0;
    }

    this.head = (this.head + 1) % MAX_FRAMES;
    if (this.count < MAX_FRAMES) this.count++;
  }

  /** Samples interpolated pose for kart `kartIndex` at elapsed offset `elapsedSec` (0 .. duration). */
  public sampleKart(elapsedSec: number, kartIndex: number, out: ReplayKartPose): boolean {
    if (this.count === 0 || kartIndex >= this.maxKarts) return false;
    const oldest = (this.head - this.count + MAX_FRAMES) % MAX_FRAMES;
    const tStart = this.times[oldest];
    const targetT = tStart + Math.max(0, elapsedSec);

    let lo = 0;
    let hi = this.count - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      const slot = (oldest + mid) % MAX_FRAMES;
      if (this.times[slot] <= targetT) lo = mid;
      else hi = mid;
    }

    const s0 = (oldest + lo) % MAX_FRAMES;
    const s1 = (oldest + hi) % MAX_FRAMES;
    const t0 = this.times[s0];
    const t1 = this.times[s1];
    const alpha = t1 > t0 + 0.0001 ? Math.max(0, Math.min(1, (targetT - t0) / (t1 - t0))) : 0;

    const o0 = (s0 * this.maxKarts + kartIndex) * FLOATS_PER_KART;
    const o1 = (s1 * this.maxKarts + kartIndex) * FLOATS_PER_KART;

    out.x = THREE.MathUtils.lerp(this.data[o0], this.data[o1], alpha);
    out.y = THREE.MathUtils.lerp(this.data[o0 + 1], this.data[o1 + 1], alpha);
    out.z = THREE.MathUtils.lerp(this.data[o0 + 2], this.data[o1 + 2], alpha);
    const h0 = this.data[o0 + 3];
    const h1 = this.data[o1 + 3];
    const dh = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0));
    out.heading = h0 + dh * alpha;
    out.speed = THREE.MathUtils.lerp(this.data[o0 + 4], this.data[o1 + 4], alpha);
    out.steer = THREE.MathUtils.lerp(this.data[o0 + 5], this.data[o1 + 5], alpha);
    out.driftDir = this.data[o0 + 6];
    out.isBoosting = this.data[o0 + 7] > 0.5;
    return true;
  }
}
