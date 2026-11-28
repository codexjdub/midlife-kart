export type TrackTheme = 'mario_circuit' | 'koopa_beach' | 'bowsers_castle' | 'rainbow_road';

export interface ControlPoint {
  x: number;
  y: number;
  z: number;
  width?: number;       // road half-width override
  openEdge?: boolean;   // if true, falling off road triggers Lakitu tow
}

export interface BoostPadDef {
  t: number;            // 0..1 spline progress
  lateral: number;      // -1..1 fraction of halfWidth
  length?: number;
}

export interface RampDef {
  t: number;
  lateral: number;
}

export interface ThwompDef {
  t: number;
  lateral: number;
  phase: number;
}

export interface TrackConfig {
  id: TrackTheme;
  cupName: string;
  name: string;
  subtitle: string;
  difficulty: string;
  laps: number;
  defaultHalfWidth: number;
  offroadWidth: number;
  skyTop: string;
  skyBottom: string;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  groundColor: number;
  roadColor: string;
  curbA: string;
  curbB: string;
  ambientLight: number;
  sunColor: number;
  sunIntensity: number;
  controlPoints: ControlPoint[];
  boostPads: BoostPadDef[];
  ramps: RampDef[];
  thwomps?: ThwompDef[];
  itemBoxProgress: number[];
  coinLines: { tStart: number; count: number; lateral: number }[];
  accentColor: string;
}

export const TRACKS: TrackConfig[] = [
  {
    id: 'mario_circuit',
    cupName: 'Mushroom Cup',
    name: 'Mario Circuit',
    subtitle: 'Green Warp Pipes, Rolling Hills & Peach’s Castle',
    difficulty: '★☆☆ Easy',
    laps: 3,
    defaultHalfWidth: 12.8,
    offroadWidth: 28,
    skyTop: '#1d9bf0',
    skyBottom: '#b8e8ff',
    fogColor: 0xbde8ff,
    fogNear: 280,
    fogFar: 980,
    groundColor: 0x4db834,
    roadColor: '#484f59',
    curbA: '#e62429',
    curbB: '#ffffff',
    ambientLight: 0xe6f7ff,
    sunColor: 0xfff8e7,
    sunIntensity: 1.4,
    accentColor: '#e62429',
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -125 },
      { x: 48, y: 3, z: -215 },
      { x: 152, y: 6, z: -235 },
      { x: 235, y: 3, z: -175 },
      { x: 250, y: 0, z: -82 },
      { x: 174, y: 0, z: -28 },
      { x: 198, y: 4, z: 58 },
      { x: 260, y: 6, z: 140 },
      { x: 196, y: 3, z: 222 },
      { x: 84, y: 1, z: 226 },
      { x: 8, y: 0, z: 148 },
    ],
    boostPads: [
      { t: 0.14, lateral: 0 },
      { t: 0.44, lateral: -0.25 },
      { t: 0.72, lateral: 0.2 },
      { t: 0.90, lateral: 0 },
    ],
    ramps: [
      { t: 0.30, lateral: 0 },
      { t: 0.78, lateral: 0 },
    ],
    itemBoxProgress: [0.11, 0.36, 0.62, 0.85],
    coinLines: [
      { tStart: 0.05, count: 5, lateral: 0.35 },
      { tStart: 0.24, count: 5, lateral: -0.35 },
      { tStart: 0.52, count: 5, lateral: 0.0 },
      { tStart: 0.80, count: 5, lateral: -0.25 },
    ],
  },
  {
    id: 'koopa_beach',
    cupName: 'Mushroom Cup',
    name: 'Koopa Troopa Beach',
    subtitle: 'Sunlit Lagoon, Giant Koopa Shell Rock & Pier Jumps',
    difficulty: '★★☆ Medium',
    laps: 3,
    defaultHalfWidth: 13.4,
    offroadWidth: 28,
    skyTop: '#0284c7',
    skyBottom: '#7dd3fc',
    fogColor: 0x9ae4ff,
    fogNear: 280,
    fogFar: 980,
    groundColor: 0xf4d380,
    roadColor: '#d9b574',
    curbA: '#06b6d4',
    curbB: '#ffffff',
    ambientLight: 0xe0f8ff,
    sunColor: 0xfffbeb,
    sunIntensity: 1.48,
    accentColor: '#06b6d4',
    controlPoints: [
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 1, z: -130 },
      { x: -68, y: 3, z: -222 },
      { x: 35, y: 5.5, z: -288 },
      { x: 168, y: 3.5, z: -248 },
      { x: 254, y: 1.2, z: -145 },
      { x: 232, y: 2.2, z: -25 },
      { x: 155, y: 4.2, z: 48 },
      { x: 206, y: 2.0, z: 158 },
      { x: 115, y: 1, z: 228 },
      { x: 14, y: 1, z: 166 },
    ],
    boostPads: [
      { t: 0.16, lateral: -0.2 },
      { t: 0.42, lateral: 0.25 },
      { t: 0.67, lateral: 0 },
      { t: 0.91, lateral: 0 },
    ],
    ramps: [
      { t: 0.28, lateral: 0 },
      { t: 0.49, lateral: -0.58 }, // Inner-beach lagoon shortcut ramp!
      { t: 0.55, lateral: 0 },
      { t: 0.81, lateral: 0 },
    ],
    itemBoxProgress: [0.12, 0.37, 0.61, 0.84],
    coinLines: [
      { tStart: 0.06, count: 5, lateral: 0.3 },
      { tStart: 0.32, count: 5, lateral: -0.3 },
      { tStart: 0.46, count: 4, lateral: -0.55 },
      { tStart: 0.58, count: 5, lateral: 0.25 },
      { tStart: 0.86, count: 5, lateral: 0.0 },
    ],
  },
  {
    id: 'bowsers_castle',
    cupName: 'Mushroom Cup',
    name: "Bowser's Castle",
    subtitle: 'Molten Lava Moat, Fire Braziers & Slamming Thwomps!',
    difficulty: '★★★ Hard',
    laps: 3,
    defaultHalfWidth: 11.8,
    offroadWidth: 16,
    skyTop: '#1a060b',
    skyBottom: '#7c1d13',
    fogColor: 0x3b0f0b,
    fogNear: 200,
    fogFar: 780,
    groundColor: 0x291a1c,
    roadColor: '#36323d',
    curbA: '#f97316',
    curbB: '#18181b',
    ambientLight: 0xffb899,
    sunColor: 0xff9248,
    sunIntensity: 1.45,
    accentColor: '#f97316',
    controlPoints: [
      { x: 0, y: 6, z: 0 },
      { x: 0, y: 6, z: -135 },
      { x: 74, y: 10, z: -190 },
      { x: 174, y: 12, z: -178 },
      { x: 222, y: 8, z: -104 },
      { x: 132, y: 10, z: -52 },
      { x: 118, y: 14, z: 28 },
      { x: 228, y: 10, z: 88 },
      { x: 244, y: 6, z: 188 },
      { x: 136, y: 6, z: 228 },
      { x: 32, y: 8, z: 196 },
      { x: -12, y: 6, z: 108 },
    ],
    boostPads: [
      { t: 0.08, lateral: 0 },
      { t: 0.34, lateral: 0.3 },
      { t: 0.57, lateral: -0.25 },
      { t: 0.82, lateral: 0 },
    ],
    ramps: [
      { t: 0.45, lateral: 0 },
      { t: 0.89, lateral: 0 },
    ],
    thwomps: [
      { t: 0.21, lateral: -0.32, phase: 0.0 },
      { t: 0.24, lateral: 0.32, phase: 2.1 },
      { t: 0.50, lateral: 0.0, phase: 1.0 },
      { t: 0.72, lateral: -0.28, phase: 0.5 },
      { t: 0.75, lateral: 0.28, phase: 2.6 },
    ],
    itemBoxProgress: [0.15, 0.39, 0.65, 0.87],
    coinLines: [
      { tStart: 0.04, count: 5, lateral: -0.3 },
      { tStart: 0.27, count: 5, lateral: 0.35 },
      { tStart: 0.52, count: 5, lateral: 0.0 },
      { tStart: 0.77, count: 5, lateral: 0.25 },
    ],
  },
  {
    id: 'rainbow_road',
    cupName: 'Mushroom Cup',
    name: 'Rainbow Road',
    subtitle: 'Starlit Cosmic Highway • Mind the Open Edges!',
    difficulty: '★★★ Pro',
    laps: 3,
    defaultHalfWidth: 11.6,
    offroadWidth: 0,
    skyTop: '#050817',
    skyBottom: '#1a1b4b',
    fogColor: 0x0b102c,
    fogNear: 360,
    fogFar: 1200,
    groundColor: 0x050817,
    roadColor: '#rainbow',
    curbA: '#fde047',
    curbB: '#ec4899',
    ambientLight: 0xdbeafe,
    sunColor: 0xffffff,
    sunIntensity: 1.55,
    accentColor: '#ec4899',
    controlPoints: [
      { x: 0, y: 14, z: 0 },
      { x: 0, y: 18, z: -135 },
      { x: 88, y: 28, z: -248, openEdge: true },
      { x: 218, y: 24, z: -228, openEdge: true },
      { x: 282, y: 12, z: -115, openEdge: true },
      { x: 205, y: 20, z: -18 },
      { x: 258, y: 30, z: 98, openEdge: true },
      { x: 212, y: 22, z: 218, openEdge: true },
      { x: 96, y: 10, z: 248, openEdge: true },
      { x: -16, y: 18, z: 186 },
      { x: -36, y: 14, z: 90 },
    ],
    boostPads: [
      { t: 0.09, lateral: 0 },
      { t: 0.25, lateral: 0.2 },
      { t: 0.48, lateral: -0.2 },
      { t: 0.66, lateral: 0 },
      { t: 0.85, lateral: 0 },
    ],
    ramps: [
      { t: 0.19, lateral: 0 },
      { t: 0.56, lateral: 0 },
      { t: 0.77, lateral: 0 },
    ],
    itemBoxProgress: [0.13, 0.35, 0.59, 0.82],
    coinLines: [
      { tStart: 0.04, count: 5, lateral: 0 },
      { tStart: 0.30, count: 5, lateral: 0 },
      { tStart: 0.52, count: 5, lateral: 0 },
      { tStart: 0.72, count: 5, lateral: 0 },
    ],
  },
];
