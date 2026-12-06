import { EngineClass } from '../data/racers';

export type TrophyRank = 'gold' | 'silver' | 'bronze';

export type AchievementId =
  | 'lawn_striper'
  | 'never_spilled'
  | 'hoa_enforcer'
  | 'propane_overdrive'
  | 'balloon_boss'
  | 'survivor_200cc'
  | 'couch_rivalry'
  | 'trophy_collector';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  icon: string;
  desc: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'lawn_striper', title: '6 AM Lawn Striper', icon: '🌿', desc: 'Win a race playing as Gary.' },
  { id: 'never_spilled', title: 'Never Spilled the Coffee', icon: '☕', desc: 'Finish a race with zero spinouts.' },
  { id: 'hoa_enforcer', title: 'HOA Bylaw Enforcer', icon: '📋', desc: 'Land 3 item hits on rivals in a single race.' },
  { id: 'propane_overdrive', title: 'Propane Overdrive', icon: '🔥', desc: 'Trigger 2 Ultimates in one race.' },
  { id: 'balloon_boss', title: 'Balloon Boss', icon: '🎈', desc: 'Win a Balloon Battle Arena match.' },
  { id: 'survivor_200cc', title: '200cc Survivor', icon: '⚡', desc: 'Finish Top 3 in a 200cc race.' },
  { id: 'couch_rivalry', title: 'Couch Rivalry', icon: '👥', desc: 'Complete a 2-Player Split-Screen race.' },
  { id: 'trophy_collector', title: 'Midlife Legend', icon: '🏆', desc: 'Earn 3 Cup trophies to unlock Mirror Mode & 24K Gold Paint.' },
];

export interface ProgressionData {
  // key: `${cupId}:${cc}` -> best TrophyRank
  cupTrophies: Record<string, TrophyRank>;
  achievements: AchievementId[];
  racesCompleted: number;
  battleWins: number;
  mirrorUnlocked: boolean;
}

export interface RaceTelemetryForAwards {
  mode: string;
  racerId: string;
  cc: EngineClass;
  rank: number;
  spinouts: number;
  itemHits: number;
  ultimatesUsed: number;
  isSplitScreen: boolean;
  cupId?: string;
  cupRank?: number;
}

const STORAGE_KEY = 'midlife_kart_progression_v5';

const RANK_SCORE: Record<TrophyRank, number> = { bronze: 1, silver: 2, gold: 3 };

export function loadProgression(): ProgressionData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        cupTrophies: p.cupTrophies && typeof p.cupTrophies === 'object' ? p.cupTrophies : {},
        achievements: Array.isArray(p.achievements) ? p.achievements : [],
        racesCompleted: typeof p.racesCompleted === 'number' ? p.racesCompleted : 0,
        battleWins: typeof p.battleWins === 'number' ? p.battleWins : 0,
        mirrorUnlocked: Boolean(p.mirrorUnlocked),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    cupTrophies: {},
    achievements: [],
    racesCompleted: 0,
    battleWins: 0,
    mirrorUnlocked: false,
  };
}

export function saveProgression(data: ProgressionData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function getTotalTrophyCount(p: ProgressionData): number {
  return Object.keys(p.cupTrophies).length;
}

export function isCarbonPaintUnlocked(p: ProgressionData): boolean {
  return getTotalTrophyCount(p) >= 1 || p.achievements.length >= 2;
}

export function isGoldPaintUnlocked(p: ProgressionData): boolean {
  return getTotalTrophyCount(p) >= 3 || p.achievements.includes('trophy_collector');
}

export function isMirrorModeUnlocked(p: ProgressionData): boolean {
  return p.mirrorUnlocked || getTotalTrophyCount(p) >= 1 || p.achievements.length >= 2;
}

/** Records a completed race/cup/battle and returns newly unlocked achievement titles + trophy info. */
export function recordRaceAwards(t: RaceTelemetryForAwards): {
  newAchievements: AchievementDef[];
  newTrophy: TrophyRank | null;
  progression: ProgressionData;
} {
  const prog = loadProgression();
  prog.racesCompleted += 1;
  let newTrophy: TrophyRank | null = null;

  if (t.cupId && t.cupRank && t.cupRank <= 3) {
    const earned: TrophyRank = t.cupRank === 1 ? 'gold' : t.cupRank === 2 ? 'silver' : 'bronze';
    const key = `${t.cupId}:${t.cc}`;
    const prev = prog.cupTrophies[key];
    if (!prev || RANK_SCORE[earned] > RANK_SCORE[prev]) {
      prog.cupTrophies[key] = earned;
      newTrophy = earned;
    }
  }

  const newlyUnlocked: AchievementId[] = [];
  const grant = (id: AchievementId) => {
    if (!prog.achievements.includes(id)) {
      prog.achievements.push(id);
      newlyUnlocked.push(id);
    }
  };

  if (t.rank === 1 && t.racerId === 'gary') grant('lawn_striper');
  if (t.spinouts === 0 && t.mode !== 'battle') grant('never_spilled');
  if (t.itemHits >= 3) grant('hoa_enforcer');
  if (t.ultimatesUsed >= 2) grant('propane_overdrive');
  if (t.mode === 'battle' && t.rank === 1) {
    prog.battleWins += 1;
    grant('balloon_boss');
  }
  if (t.cc === 200 && t.rank <= 3) grant('survivor_200cc');
  if (t.isSplitScreen) grant('couch_rivalry');
  if (getTotalTrophyCount(prog) >= 3) {
    prog.mirrorUnlocked = true;
    grant('trophy_collector');
  }
  if (getTotalTrophyCount(prog) >= 1 || prog.achievements.length >= 2) {
    prog.mirrorUnlocked = true;
  }

  saveProgression(prog);
  const newAchievements = newlyUnlocked
    .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
    .filter((a): a is AchievementDef => Boolean(a));

  return { newAchievements, newTrophy, progression: prog };
}
