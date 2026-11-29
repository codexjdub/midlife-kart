import * as THREE from 'three';

export interface GhostSample {
  t: number;
  x: number;
  y: number;
  z: number;
  h: number;
}

export interface StoredGhost {
  trackId: string;
  racerId: string;
  totalTime: number;
  // Compact flat array: [t, x, y, z, h, ...] rounded to 2 decimals to keep localStorage tiny
  data: number[];
}

const GHOST_PREFIX = 'midlife_kart_ghost_v1:';
const SAMPLE_INTERVAL = 1 / 15; // 15 Hz (~3 KB per 2-minute run)
const MAX_SAMPLES = 3600;       // Up to 4 minutes

export function loadGhost(trackId: string): StoredGhost | null {
  try {
    const raw = localStorage.getItem(GHOST_PREFIX + trackId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredGhost;
    if (parsed && Array.isArray(parsed.data) && parsed.data.length >= 10) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveGhostIfFaster(trackId: string, racerId: string, totalTime: number, samples: GhostSample[]): boolean {
  if (!isFinite(totalTime) || totalTime < 10 || samples.length < 10) return false;
  const existing = loadGhost(trackId);
  if (existing && existing.totalTime <= totalTime) return false;

  const flat: number[] = [];
  for (const s of samples) {
    flat.push(
      Math.round(s.t * 100) / 100,
      Math.round(s.x * 100) / 100,
      Math.round(s.y * 100) / 100,
      Math.round(s.z * 100) / 100,
      Math.round(s.h * 1000) / 1000,
    );
  }
  const payload: StoredGhost = { trackId, racerId, totalTime, data: flat };
  try {
    localStorage.setItem(GHOST_PREFIX + trackId, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export class GhostRecorder {
  private samples: GhostSample[] = [];
  private nextSampleTime = 0;

  public reset() {
    this.samples = [];
    this.nextSampleTime = 0;
  }

  public record(raceTime: number, pos: THREE.Vector3, heading: number) {
    if (this.samples.length >= MAX_SAMPLES) return;
    if (raceTime >= this.nextSampleTime) {
      this.samples.push({ t: raceTime, x: pos.x, y: pos.y, z: pos.z, h: heading });
      this.nextSampleTime = raceTime + SAMPLE_INTERVAL;
    }
  }

  public getSamples(): GhostSample[] {
    return this.samples;
  }
}

export class GhostPlayer {
  private readonly data: number[];
  private readonly count: number;
  private cursor = 0;

  constructor(ghost: StoredGhost) {
    this.data = ghost.data;
    this.count = Math.floor(ghost.data.length / 5);
  }

  public reset() {
    this.cursor = 0;
  }

  public sampleAt(raceTime: number, outPos: THREE.Vector3): { heading: number; done: boolean } {
    if (this.count === 0) return { heading: 0, done: true };
    if (this.count === 1) {
      outPos.set(this.data[1], this.data[2], this.data[3]);
      return { heading: this.data[4], done: true };
    }

    while (this.cursor < this.count - 2 && this.data[(this.cursor + 1) * 5] <= raceTime) {
      this.cursor++;
    }

    const i0 = this.cursor * 5;
    const i1 = Math.min(this.count - 1, this.cursor + 1) * 5;
    const t0 = this.data[i0];
    const t1 = this.data[i1];
    const span = Math.max(0.0001, t1 - t0);
    const alpha = Math.max(0, Math.min(1, (raceTime - t0) / span));

    outPos.set(
      THREE.MathUtils.lerp(this.data[i0 + 1], this.data[i1 + 1], alpha),
      THREE.MathUtils.lerp(this.data[i0 + 2], this.data[i1 + 2], alpha),
      THREE.MathUtils.lerp(this.data[i0 + 3], this.data[i1 + 3], alpha),
    );

    const h0 = this.data[i0 + 4];
    const h1 = this.data[i1 + 4];
    const diff = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0));
    const heading = h0 + diff * alpha;
    const done = this.cursor >= this.count - 2 && raceTime >= t1;
    return { heading, done };
  }
}
