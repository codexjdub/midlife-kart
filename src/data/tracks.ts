export type TrackTheme =
  | 'mario_circuit'
  | 'koopa_beach'
  | 'bowsers_castle'
  | 'rainbow_road'
  | 'hoa_cul_de_sac'
  | 'mega_mart'
  | 'pickleball_club'
  | 'dmv_driftway';

export type CupId = 'classic' | 'suburban' | 'midlife_cup' | 'all_cup';

export interface CupDef {
  id: CupId;
  name: string;
  icon: string;
  subtitle: string;
  trackIds: TrackTheme[];
}

export const CUPS: CupDef[] = [
  {
    id: 'classic',
    name: 'Classic Cup',
    icon: '🏆',
    subtitle: '3 Races • Mario Circuit → Koopa Beach → Bowser’s Castle',
    trackIds: ['mario_circuit', 'koopa_beach', 'bowsers_castle'],
  },
  {
    id: 'suburban',
    name: 'Suburban Cup',
    icon: '🏡',
    subtitle: '3 Races • HOA Cul-de-Sac → Mega-Mart → Rainbow Road',
    trackIds: ['hoa_cul_de_sac', 'mega_mart', 'rainbow_road'],
  },
  {
    id: 'midlife_cup',
    name: 'Midlife Legends Cup',
    icon: '🏓',
    subtitle: '3 Races • Pickleball Club → DMV Driftway → HOA Cul-de-Sac',
    trackIds: ['pickleball_club', 'dmv_driftway', 'hoa_cul_de_sac'],
  },
  {
    id: 'all_cup',
    name: 'All-Cup Tour',
    icon: '🌟',
    subtitle: '8-Course Grand Marathon • Every Track Back-to-Back!',
    trackIds: [
      'mario_circuit',
      'koopa_beach',
      'bowsers_castle',
      'hoa_cul_de_sac',
      'mega_mart',
      'pickleball_club',
      'dmv_driftway',
      'rainbow_road',
    ],
  },
];

export function getCupById(id: CupId): CupDef {
  return CUPS.find((c) => c.id === id) ?? CUPS[0];
}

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

export interface GlideRampDef {
  t: number;
  lateral: number;
  lift?: number; // initial vertical launch impulse (default 17.5)
}

export interface SkyRingDef {
  t: number;
  lateral: number;
  height: number; // height above road groundY
}

export interface ThwompDef {
  t: number;
  lateral: number;
  phase: number;
}

export interface RidingMowerDef {
  t: number;            // spline progress along the road
  speed: number;        // oscillation angular speed (rad/s)
  range: number;        // lateral patrol fraction of halfWidth (0..0.85)
  phase: number;
  color: number;
}

export interface SprinklerDef {
  t: number;            // spline progress
  side: -1 | 1;         // left or right curb
  phase: number;
}

export interface SpinBumperDef {
  t: number;            // spline progress inside anti-grav zone
  lateral: number;      // -1..1 fraction of halfWidth
}

export interface AntiGravZoneDef {
  tStart: number;       // 0..1 spline start
  tEnd: number;         // 0..1 spline end (tEnd > tStart)
  bankAngle: number;    // radians (+ banks right edge up, - banks left edge up)
  bumpers?: SpinBumperDef[];
}

export interface ShortcutZoneDef {
  tStart: number;       // 0..1 spline start
  tEnd: number;         // 0..1 spline end
  side: -1 | 1;         // -1 left off-road cut, +1 right off-road cut
  label: string;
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
  glideRamps?: GlideRampDef[];
  skyRings?: SkyRingDef[];
  antiGravZones?: AntiGravZoneDef[];
  shortcuts?: ShortcutZoneDef[];
  thwomps?: ThwompDef[];
  mowers?: RidingMowerDef[];
  sprinklers?: SprinklerDef[];
  itemBoxProgress: number[];
  coinLines: { tStart: number; count: number; lateral: number }[];
  accentColor: string;
}

export const TRACKS: TrackConfig[] = [
  {
    id: 'mario_circuit',
    cupName: 'Classic Cup',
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
    glideRamps: [
      { t: 0.45, lateral: 0, lift: 18.5 },
    ],
    skyRings: [
      { t: 0.49, lateral: 0, height: 11.5 },
      { t: 0.53, lateral: -0.15, height: 10.5 },
    ],
    antiGravZones: [
      {
        tStart: 0.16,
        tEnd: 0.36,
        bankAngle: -0.34,
        bumpers: [
          { t: 0.21, lateral: -0.35 },
          { t: 0.27, lateral: 0.32 },
          { t: 0.32, lateral: -0.25 },
        ],
      },
      {
        tStart: 0.66,
        tEnd: 0.84,
        bankAngle: 0.32,
        bumpers: [
          { t: 0.71, lateral: 0.3 },
          { t: 0.78, lateral: -0.3 },
        ],
      },
    ],
    shortcuts: [
      { tStart: 0.56, tEnd: 0.63, side: -1, label: 'Hillside Apex Cut' },
      { tStart: 0.85, tEnd: 0.91, side: 1, label: 'Castle Lawn Cut' },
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
    cupName: 'Classic Cup',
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
    glideRamps: [
      { t: 0.34, lateral: 0, lift: 19.0 },
    ],
    skyRings: [
      { t: 0.38, lateral: 0, height: 12.0 },
      { t: 0.42, lateral: 0.15, height: 11.0 },
    ],
    antiGravZones: [
      {
        tStart: 0.54,
        tEnd: 0.76,
        bankAngle: -0.36,
        bumpers: [
          { t: 0.59, lateral: 0.3 },
          { t: 0.66, lateral: -0.32 },
          { t: 0.72, lateral: 0.28 },
        ],
      },
    ],
    shortcuts: [
      { tStart: 0.46, tEnd: 0.52, side: -1, label: 'Lagoon Sandbar Cut' },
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
    cupName: 'Classic Cup',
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
    glideRamps: [
      { t: 0.59, lateral: 0, lift: 19.5 },
    ],
    skyRings: [
      { t: 0.63, lateral: 0, height: 12.5 },
      { t: 0.67, lateral: 0.1, height: 11.5 },
    ],
    antiGravZones: [
      {
        tStart: 0.26,
        tEnd: 0.48,
        bankAngle: 0.40,
        bumpers: [
          { t: 0.31, lateral: -0.3 },
          { t: 0.38, lateral: 0.3 },
          { t: 0.43, lateral: -0.28 },
        ],
      },
      {
        tStart: 0.78,
        tEnd: 0.92,
        bankAngle: -0.38,
        bumpers: [
          { t: 0.83, lateral: 0.28 },
          { t: 0.88, lateral: -0.28 },
        ],
      },
    ],
    shortcuts: [
      { tStart: 0.16, tEnd: 0.22, side: 1, label: 'Ember Bridge Cut' },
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
    cupName: 'Suburban Legends Cup',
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
    glideRamps: [
      { t: 0.36, lateral: 0, lift: 20.0 },
      { t: 0.70, lateral: 0, lift: 19.5 },
    ],
    skyRings: [
      { t: 0.40, lateral: 0, height: 13.0 },
      { t: 0.44, lateral: 0, height: 11.5 },
      { t: 0.74, lateral: 0, height: 12.5 },
    ],
    antiGravZones: [
      {
        tStart: 0.12,
        tEnd: 0.33,
        bankAngle: -0.44,
        bumpers: [
          { t: 0.17, lateral: -0.3 },
          { t: 0.23, lateral: 0.3 },
          { t: 0.29, lateral: -0.25 },
        ],
      },
      {
        tStart: 0.48,
        tEnd: 0.67,
        bankAngle: 0.44,
        bumpers: [
          { t: 0.53, lateral: 0.3 },
          { t: 0.60, lateral: -0.3 },
        ],
      },
      {
        tStart: 0.80,
        tEnd: 0.94,
        bankAngle: -0.40,
        bumpers: [
          { t: 0.86, lateral: 0.25 },
        ],
      },
    ],
    shortcuts: [
      { tStart: 0.04, tEnd: 0.10, side: 1, label: 'Starlight Apex Skip' },
    ],
    itemBoxProgress: [0.13, 0.35, 0.59, 0.82],
    coinLines: [
      { tStart: 0.04, count: 5, lateral: 0 },
      { tStart: 0.30, count: 5, lateral: 0 },
      { tStart: 0.52, count: 5, lateral: 0 },
      { tStart: 0.72, count: 5, lateral: 0 },
    ],
  },
  {
    id: 'hoa_cul_de_sac',
    cupName: 'Suburban Legends Cup',
    name: 'HOA Cul-de-Sac',
    subtitle: 'Rogue Riding Mowers, Lawn Sprinklers & Aggressive Bylaw Signs',
    difficulty: '★★☆ Medium',
    laps: 3,
    defaultHalfWidth: 12.6,
    offroadWidth: 26,
    skyTop: '#2482e0',
    skyBottom: '#dff4ff',
    fogColor: 0xd4efff,
    fogNear: 270,
    fogFar: 940,
    groundColor: 0x3fa335,
    roadColor: '#434a54',
    curbA: '#e2e8f0',
    curbB: '#cbd5e1',
    ambientLight: 0xedf9ff,
    sunColor: 0xfff8df,
    sunIntensity: 1.45,
    accentColor: '#16a34a',
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -125 },
      { x: -68, y: 2, z: -210 },
      { x: -15, y: 4, z: -295 },
      { x: 102, y: 4, z: -298 },
      { x: 158, y: 2, z: -210 },
      { x: 118, y: 1, z: -112 },
      { x: 202, y: 3, z: -38 },
      { x: 232, y: 4, z: 72 },
      { x: 172, y: 2, z: 178 },
      { x: 66, y: 0.5, z: 198 },
      { x: 0, y: 0, z: 118 },
    ],
    boostPads: [
      { t: 0.08, lateral: 0 },
      { t: 0.34, lateral: -0.25 },
      { t: 0.62, lateral: 0.25 },
      { t: 0.89, lateral: 0 },
    ],
    ramps: [
      { t: 0.26, lateral: 0 },
      { t: 0.75, lateral: 0 },
    ],
    glideRamps: [
      { t: 0.48, lateral: 0, lift: 18.5 },
    ],
    skyRings: [
      { t: 0.52, lateral: 0, height: 11.5 },
      { t: 0.56, lateral: 0.12, height: 10.5 },
    ],
    antiGravZones: [
      {
        tStart: 0.20,
        tEnd: 0.40,
        bankAngle: -0.34,
        bumpers: [
          { t: 0.25, lateral: 0.3 },
          { t: 0.33, lateral: -0.3 },
        ],
      },
    ],
    shortcuts: [
      { tStart: 0.64, tEnd: 0.72, side: 1, label: 'Neighbor Lawn Cut' },
    ],
    mowers: [
      { t: 0.16, speed: 1.35, range: 0.72, phase: 0.2, color: 0x15803d },
      { t: 0.44, speed: 1.55, range: 0.76, phase: 2.0, color: 0xdc2626 },
      { t: 0.68, speed: 1.4, range: 0.74, phase: 4.1, color: 0x16a34a },
      { t: 0.83, speed: 1.65, range: 0.70, phase: 1.1, color: 0xea580c },
    ],
    sprinklers: [
      { t: 0.05, side: 1, phase: 0.0 },
      { t: 0.12, side: -1, phase: 1.4 },
      { t: 0.31, side: 1, phase: 2.3 },
      { t: 0.54, side: -1, phase: 0.7 },
      { t: 0.71, side: 1, phase: 3.1 },
      { t: 0.92, side: -1, phase: 1.9 },
    ],
    itemBoxProgress: [0.11, 0.38, 0.60, 0.85],
    coinLines: [
      { tStart: 0.04, count: 5, lateral: -0.3 },
      { tStart: 0.29, count: 5, lateral: 0.3 },
      { tStart: 0.52, count: 5, lateral: 0.0 },
      { tStart: 0.78, count: 5, lateral: -0.25 },
    ],
  },
  {
    id: 'mega_mart',
    cupName: 'Suburban Legends Cup',
    name: 'Mega-Mart Sunday Rush',
    subtitle: 'Parking Lot → Bulk Warehouse Aisles, Free Samples & Loading Dock Glide!',
    difficulty: '★★☆ Medium',
    laps: 3,
    defaultHalfWidth: 13.0,
    offroadWidth: 22,
    skyTop: '#2563eb',
    skyBottom: '#dbeafe',
    fogColor: 0xdbeafe,
    fogNear: 260,
    fogFar: 920,
    groundColor: 0x475569,
    roadColor: '#3f4752',
    curbA: '#ef4444',
    curbB: '#facc15',
    ambientLight: 0xf8fafc,
    sunColor: 0xfffdf2,
    sunIntensity: 1.48,
    accentColor: '#ef4444',
    // Start in sunny Sunday Parking Lot -> blast through sliding glass doors into Warehouse Aisles ->
    // Free Sample Stand hairpin -> Loading Dock Glide Ramp back into the Parking Lot!
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -120 },
      { x: 26, y: 0.5, z: -222, width: 13.8 },     // Warehouse Entrance Sliding Doors
      { x: 118, y: 0.5, z: -252, width: 13.6 },    // Aisle 1 (Bulk Cereal & Snacks)
      { x: 215, y: 0.5, z: -206, width: 13.6 },    // Free Sample Stand Turn!
      { x: 235, y: 0.5, z: -98, width: 13.4 },     // Aisle 5 (Jumbo Toilet Paper Towers!)
      { x: 148, y: 0.5, z: -48, width: 13.4 },     // Checkout Lane Chicane
      { x: 144, y: 4.5, z: 54, width: 13.0 },      // Elevated Loading Dock Exit!
      { x: 218, y: 2.0, z: 150, width: 13.2 },     // Outer Parking Lot Sweep
      { x: 122, y: 0.5, z: 214, width: 13.2 },     // Cart Corral Hairpin
      { x: 18, y: 0, z: 162, width: 13.0 },
      { x: 0, y: 0, z: 86 },
    ],
    boostPads: [
      { t: 0.09, lateral: 0 },
      { t: 0.34, lateral: 0 },          // Free Sample Stand Turbo!
      { t: 0.55, lateral: -0.2 },       // Express Checkout Boost!
      { t: 0.89, lateral: 0 },
    ],
    ramps: [
      { t: 0.26, lateral: 0 },
      { t: 0.81, lateral: 0.2 },
    ],
    glideRamps: [
      { t: 0.65, lateral: 0, lift: 19.5 }, // Loading Dock Skyway Launch back to the Parking Lot!
    ],
    skyRings: [
      { t: 0.69, lateral: 0, height: 12.0 },
      { t: 0.73, lateral: -0.1, height: 10.5 },
    ],
    antiGravZones: [
      {
        tStart: 0.22,
        tEnd: 0.44,
        bankAngle: -0.34,
        bumpers: [
          { t: 0.28, lateral: -0.3 },
          { t: 0.36, lateral: 0.3 },
          { t: 0.41, lateral: -0.25 },
        ],
      },
    ],
    shortcuts: [
      { tStart: 0.78, tEnd: 0.86, side: 1, label: 'Cart Corral Cut' },
    ],
    // Stray motorized shopping-cart hazards patrolling the parking lot & aisles!
    mowers: [
      { t: 0.14, speed: 1.35, range: 0.72, phase: 0.4, color: 0xdc2626 },
      { t: 0.44, speed: 1.55, range: 0.70, phase: 2.1, color: 0x2563eb },
      { t: 0.78, speed: 1.45, range: 0.74, phase: 3.9, color: 0xdc2626 },
    ],
    itemBoxProgress: [0.12, 0.36, 0.58, 0.85],
    coinLines: [
      { tStart: 0.05, count: 5, lateral: 0.25 },
      { tStart: 0.30, count: 5, lateral: -0.2 },
      { tStart: 0.49, count: 5, lateral: 0.0 },
      { tStart: 0.76, count: 5, lateral: 0.2 },
    ],
  },
  {
    id: 'pickleball_club',
    cupName: 'Midlife Legends Cup',
    name: 'Pickleball Club Royale',
    subtitle: 'Country-Club Turquoise Courts, Bouncing Pickleball Hazards & Pergola Jumps!',
    difficulty: '★★☆ Medium',
    laps: 3,
    defaultHalfWidth: 13.0,
    offroadWidth: 22,
    skyTop: '#0284c7',
    skyBottom: '#cffafe',
    fogColor: 0xdff7fb,
    fogNear: 260,
    fogFar: 940,
    groundColor: 0x15803d,
    roadColor: '#0e7490',
    curbA: '#facc15',
    curbB: '#ffffff',
    ambientLight: 0xf0fdf4,
    sunColor: 0xfffce8,
    sunIntensity: 1.52,
    accentColor: '#06b6d4',
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -115 },
      { x: 46, y: 1.0, z: -215, width: 13.8 },      // Center Court Straight
      { x: 148, y: 2.5, z: -240, width: 13.4 },     // Kitchen-Line Sweep
      { x: 228, y: 5.5, z: -165, width: 13.2 },     // Elevated Pergola Overlook
      { x: 210, y: 1.5, z: -55, width: 13.6 },      // Baseline Chicane
      { x: 132, y: 0.5, z: 18, width: 13.2 },       // Clubhouse Terrace Turn
      { x: 186, y: 1.0, z: 122, width: 13.6 },      // Pro-Shop Hairpin
      { x: 112, y: 3.8, z: 205, width: 13.0 },      // Country-Club Balcony Launch!
      { x: 18, y: 0.5, z: 162, width: 13.0 },
      { x: 0, y: 0, z: 82 },
    ],
    boostPads: [
      { t: 0.11, lateral: -0.2 },
      { t: 0.37, lateral: 0.2 },
      { t: 0.62, lateral: 0.0 },
      { t: 0.89, lateral: 0.0 },
    ],
    ramps: [
      { t: 0.25, lateral: 0 },
      { t: 0.54, lateral: -0.15 },
    ],
    glideRamps: [
      { t: 0.77, lateral: 0, lift: 19.0 },
    ],
    skyRings: [
      { t: 0.81, lateral: 0, height: 11.5 },
      { t: 0.85, lateral: 0.1, height: 10.0 },
    ],
    antiGravZones: [
      {
        tStart: 0.24,
        tEnd: 0.46,
        bankAngle: -0.35,
        bumpers: [
          { t: 0.30, lateral: 0.3 },
          { t: 0.39, lateral: -0.3 },
        ],
      },
    ],
    shortcuts: [
      { tStart: 0.55, tEnd: 0.63, side: -1, label: 'Clubhouse Patio Cut' },
    ],
    // Giant bouncing neon-lime pickleball court sweepers!
    mowers: [
      { t: 0.19, speed: 1.6, range: 0.75, phase: 0.2, color: 0xa3e635 },
      { t: 0.48, speed: 1.8, range: 0.72, phase: 2.0, color: 0xfacc15 },
      { t: 0.71, speed: 1.5, range: 0.74, phase: 4.1, color: 0xa3e635 },
    ],
    sprinklers: [
      { t: 0.30, side: 1, phase: 0.4 },
      { t: 0.66, side: -1, phase: 2.3 },
    ],
    itemBoxProgress: [0.12, 0.35, 0.59, 0.86],
    coinLines: [
      { tStart: 0.05, count: 5, lateral: 0.25 },
      { tStart: 0.31, count: 5, lateral: -0.25 },
      { tStart: 0.56, count: 5, lateral: 0.0 },
      { tStart: 0.88, count: 5, lateral: -0.2 },
    ],
  },
  {
    id: 'dmv_driftway',
    cupName: 'Midlife Legends Cup',
    name: 'DMV Driftway',
    subtitle: 'Ticket-Counter Hairpins, Moving Waiting Benches & Parallel-Park Shortcuts!',
    difficulty: '★★★ Hard',
    laps: 3,
    defaultHalfWidth: 12.2,
    offroadWidth: 20,
    skyTop: '#475569',
    skyBottom: '#cbd5e1',
    fogColor: 0xdbe2ea,
    fogNear: 240,
    fogFar: 880,
    groundColor: 0x64748b,
    roadColor: '#334155',
    curbA: '#f59e0b',
    curbB: '#1e293b',
    ambientLight: 0xf1f5f9,
    sunColor: 0xf8fafc,
    sunIntensity: 1.42,
    accentColor: '#f59e0b',
    controlPoints: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -110 },
      { x: -34, y: 0.5, z: -206, width: 12.6 },     // Now Serving #407 Gantry
      { x: 56, y: 1.5, z: -252, width: 12.2 },      // Vision-Test Hairpin
      { x: 162, y: 3.5, z: -216, width: 12.4 },     // Written Exam Bridge
      { x: 208, y: 1.0, z: -118, width: 12.2 },     // Waiting-Room Bench S-Curve
      { x: 124, y: 0.5, z: -56, width: 12.0 },      // Photo-Booth Chicane
      { x: 174, y: 4.5, z: 48, width: 12.4 },       // Road-Test Cone Slalom Overpass
      { x: 132, y: 2.0, z: 158, width: 12.2 },      // Parallel-Park Hairpin
      { x: 24, y: 0.5, z: 174, width: 12.4 },
      { x: 0, y: 0, z: 86 },
    ],
    boostPads: [
      { t: 0.08, lateral: 0 },
      { t: 0.34, lateral: -0.25 },
      { t: 0.58, lateral: 0.25 },
      { t: 0.86, lateral: 0 },
    ],
    ramps: [
      { t: 0.22, lateral: 0.15 },
      { t: 0.72, lateral: 0 },
    ],
    glideRamps: [
      { t: 0.64, lateral: 0, lift: 18.8 },
    ],
    skyRings: [
      { t: 0.68, lateral: 0, height: 11.2 },
      { t: 0.72, lateral: -0.1, height: 9.8 },
    ],
    antiGravZones: [
      {
        tStart: 0.20,
        tEnd: 0.42,
        bankAngle: -0.36,
        bumpers: [
          { t: 0.26, lateral: -0.3 },
          { t: 0.35, lateral: 0.3 },
        ],
      },
    ],
    shortcuts: [
      { tStart: 0.76, tEnd: 0.84, side: 1, label: 'Parallel-Park Cut' },
    ],
    // Sliding DMV waiting-room bench / orange-cone hazards!
    mowers: [
      { t: 0.16, speed: 1.45, range: 0.74, phase: 0.6, color: 0xf97316 },
      { t: 0.45, speed: 1.65, range: 0.72, phase: 2.4, color: 0x0f172a },
      { t: 0.79, speed: 1.55, range: 0.74, phase: 4.3, color: 0xf97316 },
    ],
    itemBoxProgress: [0.11, 0.37, 0.60, 0.84],
    coinLines: [
      { tStart: 0.04, count: 5, lateral: -0.2 },
      { tStart: 0.28, count: 5, lateral: 0.2 },
      { tStart: 0.51, count: 5, lateral: 0.0 },
      { tStart: 0.80, count: 5, lateral: 0.2 },
    ],
  },
];

/** Returns a horizontally mirrored copy of a TrackConfig for Mirror Mode! */
export function mirrorTrackConfig(track: TrackConfig): TrackConfig {
  return {
    ...track,
    name: `${track.name} (Mirror)`,
    controlPoints: track.controlPoints.map((cp) => ({ ...cp, x: -cp.x })),
    boostPads: track.boostPads.map((b) => ({ ...b, lateral: -b.lateral })),
    ramps: track.ramps.map((r) => ({ ...r, lateral: -r.lateral })),
    glideRamps: track.glideRamps?.map((g) => ({ ...g, lateral: -g.lateral })),
    skyRings: track.skyRings?.map((s) => ({ ...s, lateral: -s.lateral })),
    antiGravZones: track.antiGravZones?.map((z) => ({
      ...z,
      bankAngle: -z.bankAngle,
      bumpers: z.bumpers?.map((b) => ({ ...b, lateral: -b.lateral })),
    })),
    shortcuts: track.shortcuts?.map((sc) => ({
      ...sc,
      side: (sc.side === 1 ? -1 : 1) as -1 | 1,
    })),
    thwomps: track.thwomps?.map((th) => ({ ...th, lateral: -th.lateral })),
    mowers: track.mowers?.map((m) => ({ ...m, phase: m.phase + Math.PI })),
    sprinklers: track.sprinklers?.map((sp) => ({ ...sp, side: (sp.side === 1 ? -1 : 1) as -1 | 1 })),
    coinLines: track.coinLines.map((c) => ({ ...c, lateral: -c.lateral })),
  };
}

