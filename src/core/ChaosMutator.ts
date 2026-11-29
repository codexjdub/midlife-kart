export type ChaosMutatorId =
  | 'moon_gravity'
  | 'warp_250cc'
  | 'bob_omb_rain'
  | 'kaiju_karts'
  | 'mirror_chaos'
  | 'shell_storm';

export interface ChaosMutatorDef {
  id: ChaosMutatorId;
  icon: string;
  name: string;
  shortDesc: string;
  color: string;
  gravityMult: number;
  speedMult: number;
  kartScale: number;
  mirrorSteer: boolean;
  bombRain: boolean;
  shellStorm: boolean;
}

export const CHAOS_MUTATORS: ChaosMutatorDef[] = [
  {
    id: 'moon_gravity',
    icon: '🌙',
    name: 'MOON GRAVITY',
    shortDesc: '0.45× gravity — massive floaty hops & sky glides!',
    color: '#38bdf8',
    gravityMult: 0.45,
    speedMult: 1.04,
    kartScale: 1.0,
    mirrorSteer: false,
    bombRain: false,
    shellStorm: false,
  },
  {
    id: 'warp_250cc',
    icon: '⚡',
    name: '250cc WARP SPEED',
    shortDesc: '1.32× hyper speed + extreme warp FOV!',
    color: '#facc15',
    gravityMult: 1.0,
    speedMult: 1.32,
    kartScale: 1.0,
    mirrorSteer: false,
    bombRain: false,
    shellStorm: false,
  },
  {
    id: 'bob_omb_rain',
    icon: '💣',
    name: 'BOB-OMB RAIN',
    shortDesc: 'Watch the red rings — Bob-ombs dropping from the sky!',
    color: '#f97316',
    gravityMult: 1.0,
    speedMult: 1.02,
    kartScale: 1.0,
    mirrorSteer: false,
    bombRain: true,
    shellStorm: false,
  },
  {
    id: 'kaiju_karts',
    icon: '🦖',
    name: 'KAIJU KARTS',
    shortDesc: '1.7× giant karts — heavy bumper-car mayhem!',
    color: '#22c55e',
    gravityMult: 1.0,
    speedMult: 1.06,
    kartScale: 1.7,
    mirrorSteer: false,
    bombRain: false,
    shellStorm: false,
  },
  {
    id: 'mirror_chaos',
    icon: '🪞',
    name: 'MIRROR STEERING',
    shortDesc: 'Left is right, right is left — hold onto your sanity!',
    color: '#c084fc',
    gravityMult: 1.0,
    speedMult: 1.0,
    kartScale: 1.0,
    mirrorSteer: true,
    bombRain: false,
    shellStorm: false,
  },
  {
    id: 'shell_storm',
    icon: '🐢',
    name: 'SHELL STORM',
    shortDesc: 'Every item box deals Triple Green & Red Shells!',
    color: '#10b981',
    gravityMult: 1.0,
    speedMult: 1.05,
    kartScale: 1.0,
    mirrorSteer: false,
    bombRain: false,
    shellStorm: true,
  },
];

export function getChaosMutatorById(id: ChaosMutatorId): ChaosMutatorDef {
  return CHAOS_MUTATORS.find((m) => m.id === id) ?? CHAOS_MUTATORS[0];
}

/**
 * Picks a random Chaos Mutator different from `excludeId` so consecutive laps
 * always feel fresh and surprising.
 */
export function rollNextChaosMutator(excludeId?: ChaosMutatorId | null, rng = Math.random): ChaosMutatorDef {
  const pool = excludeId ? CHAOS_MUTATORS.filter((m) => m.id !== excludeId) : CHAOS_MUTATORS;
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return pool[idx];
}

export interface ActiveChaosState {
  enabled: boolean;
  current: ChaosMutatorDef | null;
  lastRolledLap: number;
  spinTimer: number; // > 0 while HUD slot reel is visually spinning
  previewIndex: number;
}

export function createInitialChaosState(enabled: boolean): ActiveChaosState {
  return {
    enabled,
    current: null,
    lastRolledLap: 0,
    spinTimer: 0,
    previewIndex: 0,
  };
}
