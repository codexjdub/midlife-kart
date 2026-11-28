export type TrackTheme = 'suburbia' | 'superstore' | 'beach' | 'rainbow';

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

export interface TrackConfig {
  id: TrackTheme;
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
  itemBoxProgress: number[];
  coinLines: { tStart: number; count: number; lateral: number }[];
  accentColor: string;
}

export const TRACKS: TrackConfig[] = [
  {
    id: 'suburbia',
    name: 'Suburbia Circuit',
    subtitle: 'Cul-de-Sacs, Manicured Lawns & Pink Flamingos',
    difficulty: '★☆☆ Easy',
    laps: 3,
    defaultHalfWidth: 12.5,
    offroadWidth: 26,
    skyTop: '#38bdf8',
    skyBottom: '#bae6fd',
    fogColor: 0xbfe8ff,
    fogNear: 260,
    fogFar: 950,
    groundColor: 0x4ea832,
    roadColor: '#3f454d',
    curbA: '#e63946',
    curbB: '#ffffff',
    ambientLight: 0xdff4ff,
    sunColor: 0xfff8e7,
    sunIntensity: 1.35,
    accentColor: '#22c55e',
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -120 },
      { x: 45, y: 2, z: -210 },
      { x: 145, y: 4, z: -230 },
      { x: 230, y: 2, z: -175 },
      { x: 245, y: 0, z: -85 },
      { x: 175, y: 0, z: -30 },
      { x: 195, y: 3, z: 55 },
      { x: 255, y: 5, z: 135 },
      { x: 195, y: 3, z: 215 },
      { x: 85, y: 1, z: 220 },
      { x: 10, y: 0, z: 145 },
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
    id: 'superstore',
    name: 'Superstore Parking Lot',
    subtitle: 'Sharp Aisles, Runaway Carts & Bulk-Buy Chaos',
    difficulty: '★★☆ Medium',
    laps: 3,
    defaultHalfWidth: 11.8,
    offroadWidth: 22,
    skyTop: '#f59e0b',
    skyBottom: '#fde68a',
    fogColor: 0xfde2b0,
    fogNear: 240,
    fogFar: 900,
    groundColor: 0x646b75,
    roadColor: '#2d333b',
    curbA: '#facc15',
    curbB: '#1e293b',
    ambientLight: 0xffeacc,
    sunColor: 0xffd599,
    sunIntensity: 1.4,
    accentColor: '#f59e0b',
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -135 },
      { x: 70, y: 0, z: -185 },
      { x: 170, y: 0, z: -175 },
      { x: 215, y: 0, z: -105 },
      { x: 130, y: 2, z: -55 },
      { x: 115, y: 3, z: 25 },
      { x: 225, y: 2, z: 85 },
      { x: 240, y: 0, z: 185 },
      { x: 135, y: 0, z: 225 },
      { x: 35, y: 0, z: 195 },
      { x: -10, y: 0, z: 110 },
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
    itemBoxProgress: [0.15, 0.39, 0.65, 0.87],
    coinLines: [
      { tStart: 0.04, count: 5, lateral: -0.3 },
      { tStart: 0.27, count: 5, lateral: 0.35 },
      { tStart: 0.50, count: 5, lateral: 0.0 },
      { tStart: 0.74, count: 5, lateral: 0.25 },
    ],
  },
  {
    id: 'beach',
    name: 'Boardwalk Beach',
    subtitle: 'Sunscreen, Palm Shortcuts & Pier Jumps',
    difficulty: '★★☆ Medium',
    laps: 3,
    defaultHalfWidth: 13.0,
    offroadWidth: 28,
    skyTop: '#0284c7',
    skyBottom: '#7dd3fc',
    fogColor: 0x99e2ff,
    fogNear: 280,
    fogFar: 980,
    groundColor: 0xe9c46a,
    roadColor: '#b08968',
    curbA: '#06b6d4',
    curbB: '#ffffff',
    ambientLight: 0xe0f7ff,
    sunColor: 0xfffbeb,
    sunIntensity: 1.45,
    accentColor: '#06b6d4',
    controlPoints: [
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 1, z: -130 },
      { x: -65, y: 3, z: -220 },
      { x: 35, y: 5, z: -285 },
      { x: 165, y: 3, z: -245 },
      { x: 250, y: 1, z: -145 },
      { x: 230, y: 2, z: -25 },
      { x: 155, y: 4, z: 45 },
      { x: 205, y: 2, z: 155 },
      { x: 115, y: 1, z: 225 },
      { x: 15, y: 1, z: 165 },
    ],
    boostPads: [
      { t: 0.16, lateral: -0.2 },
      { t: 0.42, lateral: 0.25 },
      { t: 0.67, lateral: 0 },
      { t: 0.91, lateral: 0 },
    ],
    ramps: [
      { t: 0.28, lateral: 0 },
      { t: 0.55, lateral: 0 },
      { t: 0.81, lateral: 0 },
    ],
    itemBoxProgress: [0.12, 0.37, 0.61, 0.84],
    coinLines: [
      { tStart: 0.06, count: 5, lateral: 0.3 },
      { tStart: 0.32, count: 5, lateral: -0.3 },
      { tStart: 0.58, count: 5, lateral: 0.25 },
      { tStart: 0.86, count: 5, lateral: 0.0 },
    ],
  },
  {
    id: 'rainbow',
    name: 'Midlife Rainbow Road',
    subtitle: 'Cosmic Disco Track • Mind the Open Edges!',
    difficulty: '★★★ Pro',
    laps: 3,
    defaultHalfWidth: 11.4,
    offroadWidth: 0,
    skyTop: '#070b1a',
    skyBottom: '#162447',
    fogColor: 0x0b1228,
    fogNear: 340,
    fogFar: 1150,
    groundColor: 0x070b1a,
    roadColor: '#rainbow',
    curbA: '#fde047',
    curbB: '#ec4899',
    ambientLight: 0xdbeafe,
    sunColor: 0xffffff,
    sunIntensity: 1.5,
    accentColor: '#ec4899',
    controlPoints: [
      { x: 0, y: 12, z: 0 },
      { x: 0, y: 16, z: -135 },
      { x: 85, y: 26, z: -245, openEdge: true },
      { x: 215, y: 22, z: -225, openEdge: true },
      { x: 280, y: 10, z: -115, openEdge: true },
      { x: 205, y: 18, z: -20 },
      { x: 255, y: 28, z: 95, openEdge: true },
      { x: 210, y: 20, z: 215, openEdge: true },
      { x: 95, y: 8, z: 245, openEdge: true },
      { x: -15, y: 16, z: 185 },
      { x: -35, y: 12, z: 90 },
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
