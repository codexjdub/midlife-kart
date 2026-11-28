export type ItemType =
  | 'green_shell'
  | 'triple_green_shells'
  | 'red_shell'
  | 'triple_red_shells'
  | 'blue_shell'
  | 'banana'
  | 'triple_bananas'
  | 'mushroom'
  | 'triple_mushroom'
  | 'golden_mushroom'
  | 'bob_omb'
  | 'super_horn'
  | 'star'
  | 'lightning'
  | 'bullet_bill'
  | 'blooper';

export interface ItemMeta {
  type: ItemType;
  name: string;
  shortName: string;
  icon: string;
  svg: string;
  color: string;
  uses: number;
  canTrail?: boolean;
  orbiting?: boolean;
  description: string;
}

const shellSvg = (fill: string, rim: string, winged = false, count = 1) => {
  const one = (dx = 0, dy = 0, s = 1) => `
    <g transform="translate(${dx},${dy}) scale(${s})">
      <ellipse cx="32" cy="36" rx="22" ry="17" fill="${fill}" stroke="#0f172a" stroke-width="3.5"/>
      <path d="M12 39 Q32 48 52 39" fill="none" stroke="${rim}" stroke-width="6" stroke-linecap="round"/>
      <polygon points="32,20 42,27 38,37 26,37 22,27" fill="rgba(255,255,255,0.22)" stroke="#0f172a" stroke-width="2"/>
      ${
        winged
          ? `<polygon points="32,10 27,22 37,22" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
             <polygon points="15,24 6,16 14,32" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
             <polygon points="49,24 58,16 50,32" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>`
          : ''
      }
    </g>`;
  if (count === 3) {
    return `<svg viewBox="0 0 64 64" width="52" height="52">${one(-8, -8, 0.62)}${one(22, -8, 0.62)}${one(7, 16, 0.66)}</svg>`;
  }
  return `<svg viewBox="0 0 64 64" width="52" height="52">${one()}</svg>`;
};

const bananaSvg = (count = 1) => {
  const one = (dx = 0, dy = 0, s = 1) => `
    <g transform="translate(${dx},${dy}) scale(${s})">
      <path d="M32 10 C38 22 48 34 52 46 C42 52 22 52 12 46 C16 34 26 22 32 10Z" fill="#facc15" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M32 10 L32 45" stroke="#ca8a04" stroke-width="2.5"/>
      <rect x="29" y="7" width="6" height="7" rx="2" fill="#78350f"/>
      <circle cx="27" cy="34" r="2.2" fill="#0f172a"/>
      <circle cx="37" cy="34" r="2.2" fill="#0f172a"/>
    </g>`;
  if (count === 3) {
    return `<svg viewBox="0 0 64 64" width="52" height="52">${one(-8, -6, 0.62)}${one(22, -6, 0.62)}${one(7, 15, 0.65)}</svg>`;
  }
  return `<svg viewBox="0 0 64 64" width="52" height="52">${one()}</svg>`;
};

const mushroomSvg = (cap: string, spot: string, crown = false, count = 1) => {
  const one = (dx = 0, dy = 0, s = 1) => `
    <g transform="translate(${dx},${dy}) scale(${s})">
      <path d="M12 34 C12 16 52 16 52 34 Z" fill="${cap}" stroke="#0f172a" stroke-width="3.5"/>
      <circle cx="24" cy="25" r="5" fill="${spot}"/>
      <circle cx="40" cy="25" r="5" fill="${spot}"/>
      <circle cx="32" cy="19" r="4" fill="${spot}"/>
      <rect x="21" y="34" width="22" height="18" rx="6" fill="#fef3c7" stroke="#0f172a" stroke-width="3.5"/>
      <line x1="28" y1="39" x2="28" y2="45" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
      <line x1="36" y1="39" x2="36" y2="45" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
      ${crown ? `<polygon points="22,16 26,6 32,12 38,6 42,16" fill="#fde047" stroke="#0f172a" stroke-width="2.5"/>` : ''}
    </g>`;
  if (count === 3) {
    return `<svg viewBox="0 0 64 64" width="52" height="52">${one(-7, -6, 0.62)}${one(22, -6, 0.62)}${one(7, 15, 0.65)}</svg>`;
  }
  return `<svg viewBox="0 0 64 64" width="52" height="52">${one()}</svg>`;
};

export const ITEM_META: Record<ItemType, ItemMeta> = {
  green_shell: {
    type: 'green_shell',
    name: 'Green Shell',
    shortName: 'GREEN',
    icon: '🟢',
    svg: shellSvg('#16a34a', '#fef3c7'),
    color: '#22c55e',
    uses: 1,
    canTrail: true,
    description: 'Fires straight & ricochets — hold to trail behind as a shield',
  },
  triple_green_shells: {
    type: 'triple_green_shells',
    name: 'Triple Green Shells',
    shortName: '3x GREEN',
    icon: '🟢',
    svg: shellSvg('#16a34a', '#fef3c7', false, 3),
    color: '#16a34a',
    uses: 3,
    orbiting: true,
    description: '3 orbiting Green Shells protect your kart & fire one by one',
  },
  red_shell: {
    type: 'red_shell',
    name: 'Red Shell',
    shortName: 'RED',
    icon: '🔴',
    svg: shellSvg('#dc2626', '#fef3c7'),
    color: '#ef4444',
    uses: 1,
    canTrail: true,
    description: 'Homing shell locks onto the racer ahead — hold to shield',
  },
  triple_red_shells: {
    type: 'triple_red_shells',
    name: 'Triple Red Shells',
    shortName: '3x RED',
    icon: '🔴',
    svg: shellSvg('#dc2626', '#fef3c7', false, 3),
    color: '#dc2626',
    uses: 3,
    orbiting: true,
    description: '3 orbiting homing Red Shells',
  },
  blue_shell: {
    type: 'blue_shell',
    name: 'Spiny Blue Shell',
    shortName: 'BLUE!',
    icon: '💠',
    svg: shellSvg('#2563eb', '#e0f2fe', true),
    color: '#3b82f6',
    uses: 1,
    description: 'Hunts down 1st place with a massive shockwave blast',
  },
  banana: {
    type: 'banana',
    name: 'Banana Peel',
    shortName: 'BANANA',
    icon: '🍌',
    svg: bananaSvg(1),
    color: '#facc15',
    uses: 1,
    canTrail: true,
    description: 'Drop behind or hold to block incoming shells',
  },
  triple_bananas: {
    type: 'triple_bananas',
    name: 'Triple Bananas',
    shortName: '3x BANANA',
    icon: '🍌',
    svg: bananaSvg(3),
    color: '#eab308',
    uses: 3,
    orbiting: true,
    description: '3 trailing Banana Peels block shells & drop one by one',
  },
  mushroom: {
    type: 'mushroom',
    name: 'Dash Mushroom',
    shortName: 'SHROOM',
    icon: '🍄',
    svg: mushroomSvg('#ef4444', '#ffffff'),
    color: '#f97316',
    uses: 1,
    description: 'Instant turbo boost & off-road shortcut immunity',
  },
  triple_mushroom: {
    type: 'triple_mushroom',
    name: 'Triple Mushrooms',
    shortName: '3x SHROOM',
    icon: '🍄',
    svg: mushroomSvg('#ef4444', '#ffffff', false, 3),
    color: '#fb923c',
    uses: 3,
    description: 'Three consecutive turbo boosts',
  },
  golden_mushroom: {
    type: 'golden_mushroom',
    name: 'Golden Mushroom',
    shortName: 'GOLD!',
    icon: '🍄',
    svg: mushroomSvg('#facc15', '#ffffff', true),
    color: '#eab308',
    uses: 1,
    description: 'Mash Use Item for 6 seconds of unlimited turbo boosts!',
  },
  bob_omb: {
    type: 'bob_omb',
    name: 'Bob-omb',
    shortName: 'BOB-OMB',
    icon: '💣',
    svg: `<svg viewBox="0 0 64 64" width="52" height="52">
      <circle cx="32" cy="36" r="19" fill="#1e293b" stroke="#0f172a" stroke-width="3.5"/>
      <path d="M32 17 C34 10 42 8 46 11" fill="none" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round"/>
      <circle cx="48" cy="11" r="5" fill="#f97316"/>
      <circle cx="48" cy="11" r="2.5" fill="#fef08a"/>
      <ellipse cx="26" cy="34" rx="3" ry="5" fill="#ffffff"/>
      <ellipse cx="38" cy="34" rx="3" ry="5" fill="#ffffff"/>
      <ellipse cx="24" cy="54" rx="7" ry="4" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
      <ellipse cx="40" cy="54" rx="7" ry="4" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
    </svg>`,
    color: '#475569',
    uses: 1,
    description: 'Lobs an explosive Bob-omb that blasts everyone nearby',
  },
  super_horn: {
    type: 'super_horn',
    name: 'Super Horn',
    shortName: 'HORN!',
    icon: '📢',
    svg: `<svg viewBox="0 0 64 64" width="52" height="52">
      <polygon points="14,24 28,24 46,12 46,52 28,40 14,40" fill="#ef4444" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <ellipse cx="46" cy="32" rx="6" ry="20" fill="#facc15" stroke="#0f172a" stroke-width="3"/>
      <path d="M54 20 Q60 32 54 44" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
    color: '#ef4444',
    uses: 1,
    description: 'Sonic blast shatters incoming Red & Blue Shells!',
  },
  star: {
    type: 'star',
    name: 'Super Star',
    shortName: 'STAR!',
    icon: '⭐',
    svg: `<svg viewBox="0 0 64 64" width="52" height="52">
      <polygon points="32,6 39,23 58,24 43,36 48,55 32,44 16,55 21,36 6,24 25,23" fill="#fde047" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <line x1="27" y1="27" x2="27" y2="34" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="37" y1="27" x2="37" y2="34" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
    </svg>`,
    color: '#fde047',
    uses: 1,
    description: 'Invincible rainbow speed frenzy — sends rivals flying',
  },
  lightning: {
    type: 'lightning',
    name: 'Lightning Bolt',
    shortName: 'ZAP!',
    icon: '⚡',
    svg: `<svg viewBox="0 0 64 64" width="52" height="52">
      <polygon points="38,4 14,35 30,35 24,60 50,27 34,27" fill="#facc15" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
    </svg>`,
    color: '#eab308',
    uses: 1,
    description: 'Strikes & shrinks every rival on the track',
  },
  bullet_bill: {
    type: 'bullet_bill',
    name: 'Bullet Bill',
    shortName: 'BULLET!',
    icon: '🚀',
    svg: `<svg viewBox="0 0 64 64" width="52" height="52">
      <path d="M12 20 L40 20 C52 20 56 26 56 32 C56 38 52 44 40 44 L12 44 Z" fill="#1e293b" stroke="#0f172a" stroke-width="3.5"/>
      <rect x="8" y="22" width="6" height="20" rx="2" fill="#f97316"/>
      <path d="M34 26 L44 29 L38 35 Z" fill="#ffffff"/>
      <circle cx="39" cy="31" r="2.2" fill="#0f172a"/>
      <path d="M22 38 Q28 42 32 37" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
    color: '#1e293b',
    uses: 1,
    description: 'Auto-pilot rocket blasts down the track knocking rivals aside!',
  },
  blooper: {
    type: 'blooper',
    name: 'Blooper',
    shortName: 'INK!',
    icon: '🦑',
    svg: `<svg viewBox="0 0 64 64" width="52" height="52">
      <path d="M32 8 C46 8 52 24 46 38 L42 54 L36 44 L32 54 L28 44 L22 54 L18 38 C12 24 18 8 32 8Z" fill="#f8fafc" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="20" y="23" width="24" height="10" rx="5" fill="#0f172a"/>
      <circle cx="27" cy="28" r="2.8" fill="#ffffff"/>
      <circle cx="37" cy="28" r="2.8" fill="#ffffff"/>
    </svg>`,
    color: '#334155',
    uses: 1,
    description: 'Splats ink across racers ahead of you',
  },
};

export const ALL_ITEMS: ItemType[] = Object.keys(ITEM_META) as ItemType[];

interface WeightEntry {
  item: ItemType;
  weight: number;
}

// Authentic Mario Kart 8 Deluxe position-weighted odds (rank 1..8)
const RANK_ODDS: Record<'first' | 'front' | 'mid' | 'back', WeightEntry[]> = {
  first: [
    { item: 'banana', weight: 38 },
    { item: 'green_shell', weight: 32 },
    { item: 'super_horn', weight: 18 },
    { item: 'mushroom', weight: 12 },
  ],
  front: [
    { item: 'red_shell', weight: 24 },
    { item: 'green_shell', weight: 18 },
    { item: 'triple_bananas', weight: 14 },
    { item: 'triple_green_shells', weight: 12 },
    { item: 'mushroom', weight: 14 },
    { item: 'bob_omb', weight: 10 },
    { item: 'super_horn', weight: 8 },
  ],
  mid: [
    { item: 'red_shell', weight: 18 },
    { item: 'triple_red_shells', weight: 12 },
    { item: 'triple_green_shells', weight: 10 },
    { item: 'mushroom', weight: 14 },
    { item: 'triple_mushroom', weight: 14 },
    { item: 'bob_omb', weight: 10 },
    { item: 'blooper', weight: 8 },
    { item: 'star', weight: 8 },
    { item: 'blue_shell', weight: 6 },
  ],
  back: [
    { item: 'bullet_bill', weight: 22 },
    { item: 'golden_mushroom', weight: 18 },
    { item: 'star', weight: 20 },
    { item: 'lightning', weight: 14 },
    { item: 'triple_mushroom', weight: 14 },
    { item: 'blue_shell', weight: 12 },
  ],
};

export function rollItemForRank(rank: number): { type: ItemType; uses: number } {
  const bucket =
    rank <= 1 ? RANK_ODDS.first :
    rank <= 3 ? RANK_ODDS.front :
    rank <= 5 ? RANK_ODDS.mid :
    RANK_ODDS.back;

  const total = bucket.reduce((sum, e) => sum + e.weight, 0);
  let r = Math.random() * total;
  for (const entry of bucket) {
    r -= entry.weight;
    if (r <= 0) {
      return { type: entry.item, uses: ITEM_META[entry.item].uses };
    }
  }
  const fallback = bucket[0].item;
  return { type: fallback, uses: ITEM_META[fallback].uses };
}
