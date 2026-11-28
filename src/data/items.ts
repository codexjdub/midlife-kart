export type ItemType =
  | 'green_shell'
  | 'red_shell'
  | 'blue_shell'
  | 'banana'
  | 'mushroom'
  | 'triple_mushroom'
  | 'star'
  | 'lightning'
  | 'blooper';

export interface ItemMeta {
  type: ItemType;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  uses: number;
  description: string;
}

export const ITEM_META: Record<ItemType, ItemMeta> = {
  green_shell: {
    type: 'green_shell',
    name: 'Green Shell',
    shortName: 'GREEN',
    icon: '🟢',
    color: '#22c55e',
    uses: 1,
    description: 'Fires straight & ricochets off walls',
  },
  red_shell: {
    type: 'red_shell',
    name: 'Red Shell',
    shortName: 'RED',
    icon: '🔴',
    color: '#ef4444',
    uses: 1,
    description: 'Locks onto the racer ahead of you',
  },
  blue_shell: {
    type: 'blue_shell',
    name: 'Spiny Blue Shell',
    shortName: 'BLUE!',
    icon: '💠',
    color: '#3b82f6',
    uses: 1,
    description: 'Hunts down 1st place with a massive blast',
  },
  banana: {
    type: 'banana',
    name: 'Banana Peel',
    shortName: 'BANANA',
    icon: '🍌',
    color: '#facc15',
    uses: 1,
    description: 'Drops a slippery trap behind you',
  },
  mushroom: {
    type: 'mushroom',
    name: 'Turbo Mushroom',
    shortName: 'SHROOM',
    icon: '🍄',
    color: '#f97316',
    uses: 1,
    description: 'Instant speed burst & off-road immunity',
  },
  triple_mushroom: {
    type: 'triple_mushroom',
    name: 'Triple Mushrooms',
    shortName: '3x SHROOM',
    icon: '🍄',
    color: '#fb923c',
    uses: 3,
    description: 'Three consecutive turbo boosts',
  },
  star: {
    type: 'star',
    name: 'Super Star',
    shortName: 'STAR!',
    icon: '⭐',
    color: '#fde047',
    uses: 1,
    description: 'Invincible speed frenzy — knocks rivals flying',
  },
  lightning: {
    type: 'lightning',
    name: 'Lightning Bolt',
    shortName: 'ZAP!',
    icon: '⚡',
    color: '#eab308',
    uses: 1,
    description: 'Shrinks & slows every rival on the track',
  },
  blooper: {
    type: 'blooper',
    name: 'Ink Blooper',
    shortName: 'INK!',
    icon: '🦑',
    color: '#334155',
    uses: 1,
    description: 'Splats ink across rivals ahead of you',
  },
};

export const ALL_ITEMS: ItemType[] = Object.keys(ITEM_META) as ItemType[];

interface WeightEntry {
  item: ItemType;
  weight: number;
}

// Position-based Mario Kart odds (rank 1..8)
const RANK_ODDS: Record<'first' | 'front' | 'mid' | 'back', WeightEntry[]> = {
  first: [
    { item: 'banana', weight: 46 },
    { item: 'green_shell', weight: 38 },
    { item: 'mushroom', weight: 16 },
  ],
  front: [
    { item: 'green_shell', weight: 28 },
    { item: 'red_shell', weight: 28 },
    { item: 'banana', weight: 20 },
    { item: 'mushroom', weight: 18 },
    { item: 'blooper', weight: 6 },
  ],
  mid: [
    { item: 'red_shell', weight: 24 },
    { item: 'mushroom', weight: 22 },
    { item: 'triple_mushroom', weight: 16 },
    { item: 'green_shell', weight: 12 },
    { item: 'blooper', weight: 10 },
    { item: 'star', weight: 10 },
    { item: 'blue_shell', weight: 6 },
  ],
  back: [
    { item: 'triple_mushroom', weight: 26 },
    { item: 'star', weight: 26 },
    { item: 'lightning', weight: 18 },
    { item: 'blue_shell', weight: 16 },
    { item: 'red_shell', weight: 14 },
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
