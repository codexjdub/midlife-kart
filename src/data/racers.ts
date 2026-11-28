export type WeightClass = 'Light' | 'Medium' | 'Heavy';

export type HairStyle =
  | 'perm'
  | 'combover'
  | 'curlers'
  | 'spiky'
  | 'visor'
  | 'ponytail'
  | 'afro'
  | 'tufts';

export type GlassesType = 'cateye' | 'aviator' | 'none' | 'mirror' | 'thick' | 'amber';

export interface RacerStats {
  speed: number;    // 1..5
  accel: number;    // 1..5
  handling: number; // 1..5
  weight: number;   // 1..5
}

export interface RacerAppearance {
  hairStyle: HairStyle;
  hairColor: number;
  skinColor: number;
  outfitColor: number;
  outfitAccent: number;
  glasses: GlassesType;
  mustache?: boolean;
  sweatbandColor?: number;
  visorColor?: number;
  curlerColor?: number;
  goldChain?: boolean;
  tieColor?: number;
  earringColor?: number;
}

export interface RacerConfig {
  id: string;
  name: string;
  nickname: string;
  age: number;
  tagline: string;
  weightClass: WeightClass;
  portrait: string;
  kartPreview: string;
  color: string;
  kartHex: number;
  accentHex: number;
  stats: RacerStats;
  appearance: RacerAppearance;
}

export const RACERS: RacerConfig[] = [
  {
    id: 'barb',
    name: 'Barb',
    nickname: 'The Perm',
    age: 54,
    tagline: 'HOA President. Zero chill. Maximum hairspray.',
    weightClass: 'Light',
    portrait: '',
    kartPreview: '',
    color: '#e63946',
    kartHex: 0xe63946,
    accentHex: 0xffc857,
    stats: { speed: 3, accel: 5, handling: 5, weight: 2 },
    appearance: {
      hairStyle: 'perm',
      hairColor: 0xe8c468,
      skinColor: 0xf4c2a1,
      outfitColor: 0xd98e32,
      outfitAccent: 0x3b2314,
      glasses: 'cateye',
      earringColor: 0xffd166,
    },
  },
  {
    id: 'gary',
    name: 'Gary',
    nickname: 'Lawn King',
    age: 52,
    tagline: 'Freshly mowed turf & aerodynamic comb-over.',
    weightClass: 'Medium',
    portrait: '',
    kartPreview: '',
    color: '#2da44e',
    kartHex: 0x2da44e,
    accentHex: 0xffffff,
    stats: { speed: 4, accel: 4, handling: 4, weight: 3 },
    appearance: {
      hairStyle: 'combover',
      hairColor: 0x6b5b4d,
      skinColor: 0xf0b896,
      outfitColor: 0x2b7de9,
      outfitAccent: 0xffffff,
      glasses: 'aviator',
    },
  },
  {
    id: 'brenda',
    name: 'Brenda',
    nickname: 'Curled & Caffeinated',
    age: 50,
    tagline: '64oz iced coffee in hand. Bathrobe on. Outta my way!',
    weightClass: 'Medium',
    portrait: '',
    kartPreview: '',
    color: '#219ebc',
    kartHex: 0x219ebc,
    accentHex: 0xff6b9d,
    stats: { speed: 3, accel: 5, handling: 4, weight: 3 },
    appearance: {
      hairStyle: 'curlers',
      hairColor: 0x8d3b2b,
      skinColor: 0xf7cab0,
      outfitColor: 0x8ecae6,
      outfitAccent: 0xffffff,
      glasses: 'none',
      curlerColor: 0xff5ca8,
    },
  },
  {
    id: 'rick',
    name: 'Big Rick',
    nickname: 'BBQ Boss',
    age: 56,
    tagline: 'Propane-powered torque & championship tongs.',
    weightClass: 'Heavy',
    portrait: '',
    kartPreview: '',
    color: '#f77f00',
    kartHex: 0xf77f00,
    accentHex: 0xd62828,
    stats: { speed: 5, accel: 2, handling: 3, weight: 5 },
    appearance: {
      hairStyle: 'spiky',
      hairColor: 0x6e665f,
      skinColor: 0xe6a880,
      outfitColor: 0xd62828,
      outfitAccent: 0xfcbf49,
      glasses: 'mirror',
      mustache: true,
    },
  },
  {
    id: 'linda',
    name: 'Linda',
    nickname: 'Coupon Queen',
    age: 51,
    tagline: 'Double-clipped discounts & triple-clipped apexes.',
    weightClass: 'Light',
    portrait: '',
    kartPreview: '',
    color: '#00a896',
    kartHex: 0x00a896,
    accentHex: 0xff4d94,
    stats: { speed: 3, accel: 5, handling: 5, weight: 2 },
    appearance: {
      hairStyle: 'visor',
      hairColor: 0x7b5642,
      skinColor: 0xf5c4a8,
      outfitColor: 0x00a896,
      outfitAccent: 0xe040fb,
      glasses: 'none',
      visorColor: 0xff4d94,
      earringColor: 0xf8f9fa,
    },
  },
  {
    id: 'vern',
    name: 'Uncle Vern',
    nickname: 'Midlife Crisis',
    age: 58,
    tagline: 'Bought a turbo kart instead of a sports car.',
    weightClass: 'Heavy',
    portrait: '',
    kartPreview: '',
    color: '#eab308',
    kartHex: 0xd99b00,
    accentHex: 0x8b1e3f,
    stats: { speed: 5, accel: 3, handling: 2, weight: 5 },
    appearance: {
      hairStyle: 'ponytail',
      hairColor: 0x9e9e9e,
      skinColor: 0xe8ae8a,
      outfitColor: 0x8b1e3f,
      outfitAccent: 0xfacc15,
      glasses: 'amber',
      goldChain: true,
    },
  },
  {
    id: 'debra',
    name: 'Debra',
    nickname: 'Zumba Fury',
    age: 49,
    tagline: '190 BPM cardio energy. Never lifts off the gas.',
    weightClass: 'Medium',
    portrait: '',
    kartPreview: '',
    color: '#d9048e',
    kartHex: 0xd9048e,
    accentHex: 0xa3e635,
    stats: { speed: 4, accel: 4, handling: 4, weight: 3 },
    appearance: {
      hairStyle: 'afro',
      hairColor: 0x261c1a,
      skinColor: 0xe3a888,
      outfitColor: 0xec4899,
      outfitAccent: 0xa3e635,
      glasses: 'none',
      sweatbandColor: 0x84cc16,
    },
  },
  {
    id: 'carl',
    name: 'Carl',
    nickname: 'Spreadsheet',
    age: 55,
    tagline: 'Calculated the optimal drift angle to 4 decimals.',
    weightClass: 'Light',
    portrait: '',
    kartPreview: '',
    color: '#2563eb',
    kartHex: 0x2563eb,
    accentHex: 0xef4444,
    stats: { speed: 3, accel: 4, handling: 5, weight: 2 },
    appearance: {
      hairStyle: 'tufts',
      hairColor: 0x8f949a,
      skinColor: 0xf6c9ae,
      outfitColor: 0xf8fafc,
      outfitAccent: 0xdc2626,
      glasses: 'thick',
      tieColor: 0x1d4ed8,
    },
  },
];

export type EngineClass = 50 | 100 | 150 | 200;

export interface PhysicsTuning {
  maxSpeed: number;
  accel: number;
  handling: number;
  driftTurnBonus: number;
  weight: number;
}

export function getRacerPhysics(racer: RacerConfig, cc: EngineClass): PhysicsTuning {
  const ccScale =
    cc === 50 ? 0.84 :
    cc === 100 ? 1.0 :
    cc === 150 ? 1.16 :
    1.34; // 200cc frantic Mario Kart mode!
  const s = racer.stats;
  return {
    maxSpeed: (46 + s.speed * 1.9) * ccScale,
    accel: (26 + s.accel * 2.9) * ccScale,
    handling: (1.92 + s.handling * 0.15) * (cc === 200 ? 1.12 : 1.0),
    driftTurnBonus: (0.62 + s.handling * 0.055) * (cc === 200 ? 1.12 : 1.0),
    weight: 0.75 + s.weight * 0.15,
  };
}
