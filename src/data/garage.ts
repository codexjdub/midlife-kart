import { RacerConfig, RacerStats } from './racers';

export type ChassisId = 'stock' | 'mower' | 'minivan' | 'convertible';
export type TireId = 'slicks' | 'newbalance' | 'whitewalls' | 'knobbies';
export type GliderId = 'parasol' | 'hoa_canopy' | 'patio' | 'turbo_wing';
export type PaintId = 'racer' | 'gold24k' | 'carbon' | 'sunset_chrome';

export interface StatDelta {
  speed: number;
  accel: number;
  handling: number;
  weight: number;
}

export interface GaragePart<T extends string> {
  id: T;
  name: string;
  icon: string;
  desc: string;
  delta: StatDelta;
  unlockHint?: string;
}

export interface PaintFinish {
  id: PaintId;
  name: string;
  icon: string;
  desc: string;
  bodyHex?: number;
  accentHex?: number;
  metalness?: number;
  roughness?: number;
  unlockHint?: string;
}

export interface GarageLoadout {
  chassis: ChassisId;
  tires: TireId;
  glider: GliderId;
  paint: PaintId;
}

export const CHASSIS_PARTS: GaragePart<ChassisId>[] = [
  {
    id: 'stock',
    name: 'Stock F-Kart',
    icon: '🏎️',
    desc: 'Balanced arcade frame with crisp aero.',
    delta: { speed: 0, accel: 0, handling: 0, weight: 0 },
  },
  {
    id: 'mower',
    name: 'Riding Mower',
    icon: '🚜',
    desc: 'Zero-turn lawn torque & off-road bite.',
    delta: { speed: -0.35, accel: 0.7, handling: 0.55, weight: 0.25 },
  },
  {
    id: 'minivan',
    name: 'Turbo Minivan',
    icon: '🚐',
    desc: 'Heavy soccer-practice hauler with V6 top speed.',
    delta: { speed: 0.65, accel: -0.3, handling: -0.35, weight: 0.85 },
  },
  {
    id: 'convertible',
    name: 'Midlife Roadster',
    icon: '🚘',
    desc: 'Low-slung weekend sports car with razor handling.',
    delta: { speed: 0.45, accel: 0.15, handling: 0.5, weight: -0.35 },
  },
];

export const TIRE_PARTS: GaragePart<TireId>[] = [
  {
    id: 'slicks',
    name: 'Arcade Slicks',
    icon: '⚫',
    desc: 'Clean all-around racing rubber.',
    delta: { speed: 0, accel: 0, handling: 0, weight: 0 },
  },
  {
    id: 'newbalance',
    name: 'New Balance 608s',
    icon: '👟',
    desc: 'Grass-stained dad comfort with supreme accel & grip.',
    delta: { speed: -0.2, accel: 0.55, handling: 0.45, weight: -0.1 },
  },
  {
    id: 'whitewalls',
    name: 'Classic Whitewalls',
    icon: '⚪',
    desc: 'Vintage cruise style with silky top speed.',
    delta: { speed: 0.5, accel: -0.1, handling: 0.2, weight: 0.1 },
  },
  {
    id: 'knobbies',
    name: 'Monster Knobbies',
    icon: '🛞',
    desc: 'Oversized turf treads that shrug off bumps.',
    delta: { speed: 0.15, accel: -0.15, handling: -0.1, weight: 0.65 },
  },
];

export const GLIDER_PARTS: GaragePart<GliderId>[] = [
  {
    id: 'parasol',
    name: 'Classic Glider',
    icon: '🪂',
    desc: 'Reliable arcade airfoil.',
    delta: { speed: 0, accel: 0, handling: 0, weight: 0 },
  },
  {
    id: 'hoa_canopy',
    name: 'HOA Event Canopy',
    icon: '⛺',
    desc: 'Wide pop-up tent for floaty airtime.',
    delta: { speed: -0.1, accel: 0.25, handling: 0.35, weight: 0.1 },
  },
  {
    id: 'patio',
    name: 'Patio Umbrella',
    icon: '⛱️',
    desc: 'Striped backyard shade with snappy glide turns.',
    delta: { speed: 0.1, accel: 0.3, handling: 0.25, weight: -0.15 },
  },
  {
    id: 'turbo_wing',
    name: 'Carbon Aero Wing',
    icon: '✈️',
    desc: 'Low-drag spoiler wing for max diving speed.',
    delta: { speed: 0.45, accel: -0.1, handling: 0.1, weight: 0.15 },
  },
];

export const PAINT_FINISHES: PaintFinish[] = [
  {
    id: 'racer',
    name: 'Signature Paint',
    icon: '🎨',
    desc: 'Each driver’s classic factory colors.',
  },
  {
    id: 'sunset_chrome',
    name: 'Sunset Chrome',
    icon: '🌅',
    desc: 'Mirrored coral-gold coastal metallic finish.',
    bodyHex: 0xf97316,
    accentHex: 0xfef08a,
    metalness: 0.72,
    roughness: 0.16,
  },
  {
    id: 'carbon',
    name: 'Executive Carbon',
    icon: '🖤',
    desc: 'Stealth matte-carbon weave with neon trim.',
    bodyHex: 0x1e293b,
    accentHex: 0x38bdf8,
    metalness: 0.55,
    roughness: 0.24,
    unlockHint: 'Unlock by winning any Cup or 2 Achievements',
  },
  {
    id: 'gold24k',
    name: '24K Midlife Gold',
    icon: '🏆',
    desc: 'Pure solid championship gold clearcoat.',
    bodyHex: 0xfacc15,
    accentHex: 0xffffff,
    metalness: 0.92,
    roughness: 0.12,
    unlockHint: 'Unlock by earning 3 Cup Trophies',
  },
];

export const DEFAULT_LOADOUT: GarageLoadout = {
  chassis: 'stock',
  tires: 'slicks',
  glider: 'parasol',
  paint: 'racer',
};

const LOADOUT_STORAGE_KEY = 'midlife_kart_garage_v5';

export function loadGarageLoadout(): GarageLoadout {
  try {
    const raw = localStorage.getItem(LOADOUT_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        chassis: CHASSIS_PARTS.some((x) => x.id === p.chassis) ? p.chassis : 'stock',
        tires: TIRE_PARTS.some((x) => x.id === p.tires) ? p.tires : 'slicks',
        glider: GLIDER_PARTS.some((x) => x.id === p.glider) ? p.glider : 'parasol',
        paint: PAINT_FINISHES.some((x) => x.id === p.paint) ? p.paint : 'racer',
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_LOADOUT };
}

export function saveGarageLoadout(loadout: GarageLoadout) {
  try {
    localStorage.setItem(LOADOUT_STORAGE_KEY, JSON.stringify(loadout));
  } catch {
    // ignore storage errors
  }
}

export function getCombinedStats(racer: RacerConfig, loadout: GarageLoadout): RacerStats {
  const c = CHASSIS_PARTS.find((x) => x.id === loadout.chassis) ?? CHASSIS_PARTS[0];
  const t = TIRE_PARTS.find((x) => x.id === loadout.tires) ?? TIRE_PARTS[0];
  const g = GLIDER_PARTS.find((x) => x.id === loadout.glider) ?? GLIDER_PARTS[0];
  const clamp = (v: number) => Math.max(1, Math.min(5, Math.round((v) * 10) / 10));
  return {
    speed: clamp(racer.stats.speed + c.delta.speed + t.delta.speed + g.delta.speed),
    accel: clamp(racer.stats.accel + c.delta.accel + t.delta.accel + g.delta.accel),
    handling: clamp(racer.stats.handling + c.delta.handling + t.delta.handling + g.delta.handling),
    weight: clamp(racer.stats.weight + c.delta.weight + t.delta.weight + g.delta.weight),
  };
}

export function getPaintFinish(paintId: PaintId): PaintFinish {
  return PAINT_FINISHES.find((p) => p.id === paintId) ?? PAINT_FINISHES[0];
}
