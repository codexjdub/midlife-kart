import * as THREE from 'three';
import { TrackSpline, TrackProjection } from '../track/TrackSpline';
import { disposeObjectTree, markShared } from '../utils/dispose';
import { makeGlowSprite } from './KartBody';

const _ultProj = {} as TrackProjection;

export interface UltimateMeta {
  racerId: string;
  name: string;
  tagline: string;
  icon: string;
  color: string;
  hex: number;
  duration: number;
}

export const ULTIMATE_META: Record<string, UltimateMeta> = {
  barb: {
    racerId: 'barb',
    name: 'HOA VIOLATION!',
    tagline: 'Giant Citation Cones + Fines Rivals (-3 Coins)',
    icon: '📋',
    color: '#ec4899',
    hex: 0xec4899,
    duration: 4.0,
  },
  gary: {
    racerId: 'gary',
    name: 'FRESH CUT!',
    tagline: 'Mower-Blade Shield + Off-Road Grass Turbo',
    icon: '🌿',
    color: '#22c55e',
    hex: 0x22c55e,
    duration: 5.5,
  },
  brenda: {
    racerId: 'brenda',
    name: 'TRIPLE-SHOT ESPRESSO!',
    tagline: 'Hyper-Accel + Zero-Slip Caffeine Cornering',
    icon: '☕',
    color: '#a855f7',
    hex: 0xa855f7,
    duration: 4.8,
  },
  rick: {
    racerId: 'rick',
    name: 'PROPANE OVERDRIVE!',
    tagline: 'Twin BBQ Jet Afterburner + Fiery Smoke Trail',
    icon: '🔥',
    color: '#f97316',
    hex: 0xf97316,
    duration: 5.0,
  },
  linda: {
    racerId: 'linda',
    name: 'EXTREME COUPONER!',
    tagline: 'Steals Rival Ahead’s Item & Doubles Uses!',
    icon: '✂️',
    color: '#14b8a6',
    hex: 0x14b8a6,
    duration: 2.2,
  },
  vern: {
    racerId: 'vern',
    name: 'MIDLIFE V8!',
    tagline: 'Roaring Rear-Tire Wheelie at 150% Top Speed!',
    icon: '🏁',
    color: '#f59e0b',
    hex: 0xf59e0b,
    duration: 4.5,
  },
  debra: {
    racerId: 'debra',
    name: 'ZUMBA SHOCKWAVE!',
    tagline: '3 Neon Bass Rings Bounce Nearby Rivals Skyward!',
    icon: '💃',
    color: '#a3e635',
    hex: 0xa3e635,
    duration: 3.6,
  },
  carl: {
    racerId: 'carl',
    name: 'PIVOT TABLE!',
    tagline: 'Excel Grid Warp Beam +35m Down Track!',
    icon: '📊',
    color: '#2563eb',
    hex: 0x2563eb,
    duration: 2.4,
  },
};

export function getUltimateMeta(racerId: string): UltimateMeta {
  return ULTIMATE_META[racerId] ?? ULTIMATE_META.barb;
}

export type CrisisChargeSource =
  | 'drift_1'
  | 'drift_2'
  | 'drift_3'
  | 'trick'
  | 'sky_ring'
  | 'slipstream'
  | 'coin'
  | 'hit_rival';

const CHARGE_AMOUNTS: Record<CrisisChargeSource, number> = {
  drift_1: 12,
  drift_2: 22,
  drift_3: 34,
  trick: 18,
  sky_ring: 24,
  slipstream: 20,
  coin: 7,
  hit_rival: 25,
};

/** Pure Crisis Meter charge helper (clamps 0..100). */
export function addCrisisCharge(current: number, source: CrisisChargeSource): number {
  const delta = CHARGE_AMOUNTS[source] ?? 10;
  return Math.min(100, Math.max(0, current + delta));
}

export interface UltimateHazard {
  kind: 'citation_cone' | 'propane_flame';
  ownerId: number;
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  radius: number;
}

interface ExpandingRingFX {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

let cachedConeGeo: THREE.BufferGeometry | null = null;
let cachedConeBaseGeo: THREE.BufferGeometry | null = null;
let cachedRingGeo: THREE.BufferGeometry | null = null;
let cachedFlameGeo: THREE.BufferGeometry | null = null;
let cachedConeMat: THREE.MeshStandardMaterial | null = null;
let cachedConeStripeMat: THREE.MeshBasicMaterial | null = null;
let cachedFlameMat: THREE.MeshBasicMaterial | null = null;

function ensureUltimateGeos() {
  if (!cachedConeGeo) cachedConeGeo = markShared(new THREE.ConeGeometry(0.95, 2.5, 12));
  if (!cachedConeBaseGeo) cachedConeBaseGeo = markShared(new THREE.BoxGeometry(2.1, 0.28, 2.1));
  if (!cachedRingGeo) {
    cachedRingGeo = markShared(new THREE.TorusGeometry(1.0, 0.18, 8, 28));
    cachedRingGeo.rotateX(Math.PI / 2);
  }
  if (!cachedFlameGeo) cachedFlameGeo = markShared(new THREE.DodecahedronGeometry(1.05, 0));
  if (!cachedConeMat) cachedConeMat = markShared(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }));
  if (!cachedConeStripeMat) cachedConeStripeMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  if (!cachedFlameMat) {
    cachedFlameMat = markShared(new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.82 }));
  }
}

/**
 * Manages active 3D world-space Ultimate hazards (Barb's Citation Cones, Big Rick's Propane Fire Trail)
 * and expanding shockwave rings (Debra's Zumba Bass Rings, Carl's Excel Warp Portal).
 */
export class UltimateFxManager {
  private readonly group = new THREE.Group();
  public readonly hazards: UltimateHazard[] = [];
  private readonly rings: ExpandingRingFX[] = [];

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  public spawnCitationWave(ownerId: number, origin: THREE.Vector3, heading: number) {
    ensureUltimateGeos();
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    for (const lat of [-3.6, 0, 3.6]) {
      const coneGroup = new THREE.Group();
      const body = new THREE.Mesh(cachedConeGeo!, cachedConeMat!);
      body.position.y = 1.35;
      const base = new THREE.Mesh(cachedConeBaseGeo!, cachedConeMat!);
      base.position.y = 0.14;
      const stripe = new THREE.Mesh(cachedConeGeo!, cachedConeStripeMat!);
      stripe.scale.set(0.68, 0.22, 0.68);
      stripe.position.y = 1.6;
      const glow = makeGlowSprite(0xec4899, 2.8, 0.55);
      glow.position.y = 1.5;
      coneGroup.add(body, base, stripe, glow);

      const pos = new THREE.Vector3(
        origin.x + fwdX * 5.2 + rightX * lat,
        origin.y,
        origin.z + fwdZ * 5.2 + rightZ * lat,
      );
      coneGroup.position.copy(pos);
      this.group.add(coneGroup);
      this.hazards.push({
        kind: 'citation_cone',
        ownerId,
        mesh: coneGroup,
        position: pos,
        velocity: new THREE.Vector3(fwdX * 68, 0, fwdZ * 68),
        life: 3.4,
        radius: 2.35,
      });
    }
  }

  public spawnPropanePuff(ownerId: number, pos: THREE.Vector3) {
    ensureUltimateGeos();
    const wrap = new THREE.Group();
    const puff = new THREE.Mesh(cachedFlameGeo!, cachedFlameMat!);
    puff.position.y = 1.0;
    const glow = makeGlowSprite(0xff6b00, 3.2, 0.72);
    glow.position.y = 1.05;
    wrap.add(puff, glow);
    const p = pos.clone();
    wrap.position.copy(p);
    this.group.add(wrap);
    this.hazards.push({
      kind: 'propane_flame',
      ownerId,
      mesh: wrap,
      position: p,
      velocity: new THREE.Vector3(0, 0, 0),
      life: 2.4,
      radius: 2.25,
    });
  }

  public spawnPulseRing(pos: THREE.Vector3, colorHex: number, maxScale = 16, maxLife = 0.58) {
    ensureUltimateGeos();
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
    });
    const mesh = new THREE.Mesh(cachedRingGeo!, mat);
    mesh.position.set(pos.x, pos.y + 0.9, pos.z);
    mesh.scale.setScalar(1.2);
    this.group.add(mesh);
    this.rings.push({ mesh, life: maxLife, maxLife, maxScale });
  }

  public update(dt: number, spline: TrackSpline) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      if (h.life <= 0) {
        this.group.remove(h.mesh);
        disposeObjectTree(h.mesh);
        this.hazards.splice(i, 1);
        continue;
      }
      if (h.kind === 'citation_cone') {
        h.position.addScaledVector(h.velocity, dt);
        const proj = spline.projectInto(h.position, _ultProj);
        h.position.y = proj.groundY;
        h.mesh.position.copy(h.position);
        h.mesh.rotation.y += dt * 7;
      } else {
        const s = 0.85 + Math.sin(h.life * 20) * 0.2;
        h.mesh.scale.setScalar(s);
        h.mesh.rotation.y += dt * 4;
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(1.2 + prog * r.maxScale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.85;
    }
  }

  public removeHazardAt(index: number) {
    const h = this.hazards[index];
    if (!h) return;
    this.group.remove(h.mesh);
    disposeObjectTree(h.mesh);
    this.hazards.splice(index, 1);
  }

  public dispose() {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      this.removeHazardAt(i);
    }
    for (const r of this.rings) {
      this.group.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
    }
    this.rings.length = 0;
    this.group.parent?.remove(this.group);
  }
}
