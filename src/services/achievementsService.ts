import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { GameMap, PlayerProfile } from '../types';
import { getMyProfile } from './profileService';
import { hasCompletedCubiomas2026 } from './cubiomasService';
import { getPetWallet } from './petService';
import {
  fetchUserMaps,
  fetchWorldRecordsHeldByPlayer,
} from './mapStorage';
import { fetchAllExploreWorlds, getLocalWorlds } from './worldStorage';
import { fetchCommunityAddons } from './addonService';

export type AchievementCategory =
  | 'creator'
  | 'gameplay'
  | 'minigames'
  | 'social'
  | 'events';

export type AchievementIconKey =
  | 'hammer'
  | 'layers'
  | 'trophy'
  | 'crown'
  | 'soccer'
  | 'shield'
  | 'sparkles'
  | 'book'
  | 'heart'
  | 'flame'
  | 'gift'
  | 'flag'
  | 'compass'
  | 'globe'
  | 'puzzle'
  | 'users'
  | 'medal'
  | 'message'
  | 'coins'
  | 'star';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  iconKey: AchievementIconKey;
  /** Flat hex fill color (no gradients). */
  badgeBg: string;
  /** Flat hex icon/accent color (no gradients). */
  badgeInk: string;
  requirementLabel: string;
}

export interface AchievementStatsSnapshot {
  mapsCreated: number;
  maxLikesOnSingleMap: number;
  worldRecordsHeld: number;
  mapsCleared: number;
  worldsCreated: number;
  addonsCreated: number;
  partiesPlayed: number;
  partiesWon: number;
  coins: number;
  soccerBestScore: number;
  soccerBestStreak: number;
  soccerGamesPlayed: number;
  playedMashups: boolean;
  tutorialComplete: boolean;
  playedCubiofest: boolean;
  sentChat: boolean;
  playedDaily: boolean;
}

export interface UnlockedAchievementRecord {
  id: string;
  unlockedAt: string;
}

export interface NewlyUnlockedAchievement {
  definition: AchievementDefinition;
  unlockedAt: string;
}

export const ACHIEVEMENTS_STORAGE_KEY = 'cubio_achievements_v1';
export const ACHIEVEMENT_FLAGS_STORAGE_KEY = 'cubio_achievement_flags_v1';
export const ACHIEVEMENTS_UNLOCKED_EVENT = 'cubio_achievements_unlocked';
export const ACHIEVEMENTS_UPDATED_EVENT = 'cubio_achievements_updated';

const SOCCER_STATS_KEY = 'cubio_minigame_soccer_stats_v1';

export const ACHIEVEMENTS_CATALOG: AchievementDefinition[] = [
  {
    id: 'first_map',
    title: 'First Map',
    description: 'Build and save your very first Cubio course.',
    category: 'creator',
    iconKey: 'hammer',
    badgeBg: '#ff851b',
    badgeInk: '#291002',
    requirementLabel: 'Create 1 map',
  },
  {
    id: 'map_builder_5',
    title: 'Master Builder',
    description: 'Create 5 or more maps for players to explore.',
    category: 'creator',
    iconKey: 'layers',
    badgeBg: '#e06300',
    badgeInk: '#fff4e8',
    requirementLabel: 'Create 5 maps',
  },
  {
    id: 'world_record',
    title: 'World Record!',
    description: 'You got a world record on a map!',
    category: 'gameplay',
    iconKey: 'trophy',
    badgeBg: '#f59e0b',
    badgeInk: '#291002',
    requirementLabel: 'Hold 1 world record',
  },
  {
    id: 'wr_champion_5',
    title: 'Record Breaker',
    description: 'Hold 5 or more active world records across Cubio.',
    category: 'gameplay',
    iconKey: 'crown',
    badgeBg: '#d97706',
    badgeInk: '#fff8ec',
    requirementLabel: 'Hold 5 world records',
  },
  {
    id: 'soccer_1000',
    title: 'Rising Keeper',
    description: 'Score 1,000 or more in Cubio Soccer.',
    category: 'minigames',
    iconKey: 'soccer',
    badgeBg: '#22a06b',
    badgeInk: '#092418',
    requirementLabel: '1,000+ Soccer score',
  },
  {
    id: 'soccer_5000',
    title: 'Soccer Legend',
    description: 'Score more than 5,000 on Cubio Soccer!',
    category: 'minigames',
    iconKey: 'star',
    badgeBg: '#168052',
    badgeInk: '#ecfdf5',
    requirementLabel: 'Over 5,000 Soccer score',
  },
  {
    id: 'soccer_streak_10',
    title: 'Brick Wall',
    description: 'Save 10 shots in a row during a Cubio Soccer match.',
    category: 'minigames',
    iconKey: 'shield',
    badgeBg: '#0ea5e9',
    badgeInk: '#082636',
    requirementLabel: '10 save streak',
  },
  {
    id: 'played_mashups',
    title: 'Played Mini Mashups!',
    description: 'Jump into a fast-paced Mini Mashups challenge.',
    category: 'minigames',
    iconKey: 'sparkles',
    badgeBg: '#ff7018',
    badgeInk: '#291002',
    requirementLabel: 'Play Mini Mashups',
  },
  {
    id: 'tutorial_complete',
    title: 'Completed the Tutorial!',
    description: 'Finish the guided tour across Cubio and the editor.',
    category: 'gameplay',
    iconKey: 'book',
    badgeBg: '#ff9b3d',
    badgeInk: '#291002',
    requirementLabel: 'Complete the Tutorial',
  },
  {
    id: 'likes_10',
    title: 'Crowd Favorite',
    description: 'Earn 10 or more likes on a single map.',
    category: 'creator',
    iconKey: 'heart',
    badgeBg: '#f97316',
    badgeInk: '#291002',
    requirementLabel: '10 likes on 1 map',
  },
  {
    id: 'likes_100',
    title: 'Got 100 Likes!',
    description: 'Got 100 likes on a map!',
    category: 'creator',
    iconKey: 'flame',
    badgeBg: '#c2410c',
    badgeInk: '#fff4e8',
    requirementLabel: '100 likes on 1 map',
  },
  {
    id: 'played_cubiofest',
    title: 'Played Cubiofest!',
    description: 'Celebrate and play the Cubiofest seasonal event.',
    category: 'events',
    iconKey: 'gift',
    badgeBg: '#b45309',
    badgeInk: '#fff7ed',
    requirementLabel: 'Play Cubiofest',
  },
  {
    id: 'first_clear',
    title: 'First Victory',
    description: 'Reach the flag and clear your very first map.',
    category: 'gameplay',
    iconKey: 'flag',
    badgeBg: '#ea580c',
    badgeInk: '#fff7ed',
    requirementLabel: 'Clear 1 map',
  },
  {
    id: 'clears_25',
    title: 'Course Runner',
    description: 'Clear 25 or more maps across Cubio.',
    category: 'gameplay',
    iconKey: 'compass',
    badgeBg: '#9a3412',
    badgeInk: '#ffedd5',
    requirementLabel: 'Clear 25 maps',
  },
  {
    id: 'first_world',
    title: 'World Maker',
    description: 'Publish or build your first multi-level World.',
    category: 'creator',
    iconKey: 'globe',
    badgeBg: '#0284c7',
    badgeInk: '#f0f9ff',
    requirementLabel: 'Create 1 World',
  },
  {
    id: 'first_addon',
    title: 'Addon Crafter',
    description: 'Create a custom add-on for the community.',
    category: 'creator',
    iconKey: 'puzzle',
    badgeBg: '#7c3aed',
    badgeInk: '#f5f3ff',
    requirementLabel: 'Create 1 add-on',
  },
  {
    id: 'party_player',
    title: 'Party Time',
    description: 'Play a live multiplayer party with friends.',
    category: 'social',
    iconKey: 'users',
    badgeBg: '#fb923c',
    badgeInk: '#291002',
    requirementLabel: 'Play 1 party',
  },
  {
    id: 'party_winner',
    title: 'Party Champ',
    description: 'Win a live multiplayer race.',
    category: 'social',
    iconKey: 'medal',
    badgeBg: '#ca8a04',
    badgeInk: '#fefce8',
    requirementLabel: 'Win 1 party',
  },
  {
    id: 'chat_first',
    title: 'Say Hello!',
    description: 'Send a message in Cubio Chat.',
    category: 'social',
    iconKey: 'message',
    badgeBg: '#ea580c',
    badgeInk: '#fff7ed',
    requirementLabel: 'Send 1 chat message',
  },
  {
    id: 'coin_collector',
    title: 'Coin Collector',
    description: 'Hold 1,000 or more Coins in your wallet.',
    category: 'gameplay',
    iconKey: 'coins',
    badgeBg: '#eab308',
    badgeInk: '#291002',
    requirementLabel: '1,000+ Coins',
  },
  {
    id: 'map_builder_10',
    title: 'Level Architect',
    description: 'Create 10 or more maps for the Cubio community.',
    category: 'creator',
    iconKey: 'layers',
    badgeBg: '#c2410c',
    badgeInk: '#fff7ed',
    requirementLabel: 'Create 10 maps',
  },
  {
    id: 'map_builder_25',
    title: 'Studio Legend',
    description: 'Create 25 or more maps across your creator studio.',
    category: 'creator',
    iconKey: 'crown',
    badgeBg: '#9a3412',
    badgeInk: '#ffedd5',
    requirementLabel: 'Create 25 maps',
  },
  {
    id: 'likes_25',
    title: 'Rising Creator',
    description: 'Earn 25 or more likes on a single map.',
    category: 'creator',
    iconKey: 'heart',
    badgeBg: '#ea580c',
    badgeInk: '#fff7ed',
    requirementLabel: '25 likes on 1 map',
  },
  {
    id: 'likes_50',
    title: 'Fan Favorite',
    description: 'Earn 50 or more likes on a single map.',
    category: 'creator',
    iconKey: 'flame',
    badgeBg: '#dc2626',
    badgeInk: '#fef2f2',
    requirementLabel: '50 likes on 1 map',
  },
  {
    id: 'worlds_3',
    title: 'World Builder Pro',
    description: 'Build or publish 3 or more multi-level Worlds.',
    category: 'creator',
    iconKey: 'globe',
    badgeBg: '#0369a1',
    badgeInk: '#f0f9ff',
    requirementLabel: 'Create 3 Worlds',
  },
  {
    id: 'clears_5',
    title: 'Momentum Runner',
    description: 'Reach the flag and clear 5 maps across Cubio.',
    category: 'gameplay',
    iconKey: 'flag',
    badgeBg: '#fb923c',
    badgeInk: '#291002',
    requirementLabel: 'Clear 5 maps',
  },
  {
    id: 'clears_10',
    title: 'Stage Veteran',
    description: 'Clear 10 or more maps across Cubio.',
    category: 'gameplay',
    iconKey: 'compass',
    badgeBg: '#f97316',
    badgeInk: '#291002',
    requirementLabel: 'Clear 10 maps',
  },
  {
    id: 'clears_50',
    title: 'Marathon Master',
    description: 'Clear 50 or more maps across Cubio.',
    category: 'gameplay',
    iconKey: 'medal',
    badgeBg: '#7c2d12',
    badgeInk: '#ffedd5',
    requirementLabel: 'Clear 50 maps',
  },
  {
    id: 'wr_champion_3',
    title: 'Speedster Trio',
    description: 'Hold 3 or more active world records at once.',
    category: 'gameplay',
    iconKey: 'trophy',
    badgeBg: '#d97706',
    badgeInk: '#fffbeb',
    requirementLabel: 'Hold 3 world records',
  },
  {
    id: 'wr_champion_10',
    title: 'Untouchable',
    description: 'Hold 10 or more active world records across Cubio.',
    category: 'gameplay',
    iconKey: 'crown',
    badgeBg: '#b45309',
    badgeInk: '#fef3c7',
    requirementLabel: 'Hold 10 world records',
  },
  {
    id: 'soccer_first',
    title: 'Kickoff!',
    description: 'Complete your first match in Cubio Soccer.',
    category: 'minigames',
    iconKey: 'soccer',
    badgeBg: '#16a34a',
    badgeInk: '#f0fdf4',
    requirementLabel: 'Play 1 Soccer match',
  },
  {
    id: 'soccer_2500',
    title: 'Golden Gloves',
    description: 'Score 2,500 or more in a Cubio Soccer match.',
    category: 'minigames',
    iconKey: 'shield',
    badgeBg: '#15803d',
    badgeInk: '#f0fdf4',
    requirementLabel: '2,500+ Soccer score',
  },
  {
    id: 'soccer_10000',
    title: 'Unstoppable Keeper',
    description: 'Score 10,000 or more in Cubio Soccer.',
    category: 'minigames',
    iconKey: 'star',
    badgeBg: '#14532d',
    badgeInk: '#dcfce7',
    requirementLabel: '10,000+ Soccer score',
  },
  {
    id: 'soccer_games_5',
    title: 'Pitch Regular',
    description: 'Play 5 or more matches of Cubio Soccer.',
    category: 'minigames',
    iconKey: 'soccer',
    badgeBg: '#0d9488',
    badgeInk: '#f0fdfa',
    requirementLabel: 'Play 5 Soccer matches',
  },
  {
    id: 'party_host_5',
    title: 'Party Regular',
    description: 'Join or host 5 multiplayer parties.',
    category: 'social',
    iconKey: 'users',
    badgeBg: '#f97316',
    badgeInk: '#fff7ed',
    requirementLabel: 'Play 5 parties',
  },
  {
    id: 'party_winner_3',
    title: 'Triple Crown',
    description: 'Win 3 live multiplayer races.',
    category: 'social',
    iconKey: 'crown',
    badgeBg: '#a16207',
    badgeInk: '#fefce8',
    requirementLabel: 'Win 3 parties',
  },
  {
    id: 'coin_hoarder_5000',
    title: 'Treasure Hunter',
    description: 'Hold 5,000 or more Coins in your wallet.',
    category: 'gameplay',
    iconKey: 'coins',
    badgeBg: '#d97706',
    badgeInk: '#291002',
    requirementLabel: '5,000+ Coins',
  },
  {
    id: 'coin_tycoon_10000',
    title: 'Coin Tycoon',
    description: 'Hold 10,000 or more Coins in your wallet.',
    category: 'gameplay',
    iconKey: 'coins',
    badgeBg: '#92400e',
    badgeInk: '#fef3c7',
    requirementLabel: '10,000+ Coins',
  },
  {
    id: 'visited_daily',
    title: 'Daily Challenger',
    description: 'Jump into a Daily Cloud Map verified by Cubio.AI.',
    category: 'events',
    iconKey: 'sparkles',
    badgeBg: '#ff851b',
    badgeInk: '#291002',
    requirementLabel: 'Play a Daily Map',
  },
  {
    id: 'addon_builder_3',
    title: 'Mod Master',
    description: 'Create 3 or more custom add-ons for Cubio.',
    category: 'creator',
    iconKey: 'puzzle',
    badgeBg: '#6d28d9',
    badgeInk: '#f5f3ff',
    requirementLabel: 'Create 3 add-ons',
  },
];

export const ACHIEVEMENTS_BY_ID: Record<string, AchievementDefinition> = Object.fromEntries(
  ACHIEVEMENTS_CATALOG.map((a) => [a.id, a])
);

export type AchievementFlagKey =
  | 'played_mashups'
  | 'played_cubiofest'
  | 'tutorial_complete'
  | 'sent_chat'
  | 'played_soccer'
  | 'played_daily';

function loadFlags(): Partial<Record<AchievementFlagKey, boolean>> {
  try {
    const raw = localStorage.getItem(ACHIEVEMENT_FLAGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveFlags(flags: Partial<Record<AchievementFlagKey, boolean>>) {
  try {
    localStorage.setItem(ACHIEVEMENT_FLAGS_STORAGE_KEY, JSON.stringify(flags));
  } catch {}
}

export function markAchievementFlag(flag: AchievementFlagKey, triggerScan = true) {
  const flags = loadFlags();
  if (!flags[flag]) {
    flags[flag] = true;
    saveFlags(flags);
  }
  if (flag === 'tutorial_complete') {
    try {
      localStorage.setItem('cag_tutorial_seen', 'true');
    } catch {}
  }
  if (triggerScan) {
    void evaluateAndUnlockAchievements({ includeCloud: false });
  }
}

export function loadUnlockedAchievements(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (ACHIEVEMENTS_BY_ID[k] && typeof v === 'string') {
          cleaned[k] = v;
        }
      }
      return cleaned;
    }
  } catch {}
  return {};
}

function saveUnlockedAchievements(records: Record<string, string>) {
  try {
    localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(records));
  } catch {}
}

export function parseAchievementIdsJson(raw?: string | null): string[] {
  if (!raw || typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((id): id is string => typeof id === 'string' && Boolean(ACHIEVEMENTS_BY_ID[id]));
    }
  } catch {}
  return [];
}

function readSoccerStats(): { bestScore: number; bestStreak: number; gamesPlayed: number } {
  try {
    const raw = localStorage.getItem(SOCCER_STATS_KEY);
    if (!raw) return { bestScore: 0, bestStreak: 0, gamesPlayed: 0 };
    const parsed = JSON.parse(raw);
    return {
      bestScore: Math.max(0, Number(parsed?.bestScore || 0)),
      bestStreak: Math.max(0, Number(parsed?.bestStreak || 0)),
      gamesPlayed: Math.max(0, Number(parsed?.gamesPlayed || 0)),
    };
  } catch {
    return { bestScore: 0, bestStreak: 0, gamesPlayed: 0 };
  }
}

export function computeEarnedIdsFromStats(stats: AchievementStatsSnapshot): string[] {
  const earned: string[] = [];
  if (stats.mapsCreated >= 1) earned.push('first_map');
  if (stats.mapsCreated >= 5) earned.push('map_builder_5');
  if (stats.worldRecordsHeld >= 1) earned.push('world_record');
  if (stats.worldRecordsHeld >= 5) earned.push('wr_champion_5');
  if (stats.soccerBestScore >= 1000) earned.push('soccer_1000');
  if (stats.soccerBestScore > 5000) earned.push('soccer_5000');
  if (stats.soccerBestStreak >= 10) earned.push('soccer_streak_10');
  if (stats.playedMashups) earned.push('played_mashups');
  if (stats.tutorialComplete) earned.push('tutorial_complete');
  if (stats.maxLikesOnSingleMap >= 10) earned.push('likes_10');
  if (stats.maxLikesOnSingleMap >= 100) earned.push('likes_100');
  if (stats.playedCubiofest) earned.push('played_cubiofest');
  if (stats.mapsCleared >= 1) earned.push('first_clear');
  if (stats.mapsCleared >= 25) earned.push('clears_25');
  if (stats.worldsCreated >= 1) earned.push('first_world');
  if (stats.addonsCreated >= 1) earned.push('first_addon');
  if (stats.partiesPlayed >= 1) earned.push('party_player');
  if (stats.partiesWon >= 1) earned.push('party_winner');
  if (stats.sentChat) earned.push('chat_first');
  if (stats.coins >= 1000) earned.push('coin_collector');
  if (stats.mapsCreated >= 10) earned.push('map_builder_10');
  if (stats.mapsCreated >= 25) earned.push('map_builder_25');
  if (stats.maxLikesOnSingleMap >= 25) earned.push('likes_25');
  if (stats.maxLikesOnSingleMap >= 50) earned.push('likes_50');
  if (stats.worldsCreated >= 3) earned.push('worlds_3');
  if (stats.mapsCleared >= 5) earned.push('clears_5');
  if (stats.mapsCleared >= 10) earned.push('clears_10');
  if (stats.mapsCleared >= 50) earned.push('clears_50');
  if (stats.worldRecordsHeld >= 3) earned.push('wr_champion_3');
  if (stats.worldRecordsHeld >= 10) earned.push('wr_champion_10');
  if (stats.soccerGamesPlayed >= 1) earned.push('soccer_first');
  if (stats.soccerBestScore >= 2500) earned.push('soccer_2500');
  if (stats.soccerBestScore >= 10000) earned.push('soccer_10000');
  if (stats.soccerGamesPlayed >= 5) earned.push('soccer_games_5');
  if (stats.partiesPlayed >= 5) earned.push('party_host_5');
  if (stats.partiesWon >= 3) earned.push('party_winner_3');
  if (stats.coins >= 5000) earned.push('coin_hoarder_5000');
  if (stats.coins >= 10000) earned.push('coin_tycoon_10000');
  if (stats.playedDaily) earned.push('visited_daily');
  if (stats.addonsCreated >= 3) earned.push('addon_builder_3');
  return earned;
}

export function computePublicAchievementsForProfile(params: {
  profile?: Partial<PlayerProfile> & { achievementsJson?: string } | null;
  maps?: GameMap[];
  worldRecordsCount?: number;
  worldsCount?: number;
  addonsCount?: number;
  isSelf?: boolean;
}): AchievementDefinition[] {
  const {
    profile,
    maps = [],
    worldRecordsCount = 0,
    worldsCount = 0,
    addonsCount = 0,
    isSelf = false,
  } = params;

  const maxLikes = maps.reduce((mx, m) => Math.max(mx, Number(m.likesCount || 0)), 0);
  const localFlags = isSelf ? loadFlags() : {};
  const soccer = isSelf ? readSoccerStats() : { bestScore: 0, bestStreak: 0, gamesPlayed: 0 };
  const tutorialSeenLocal = isSelf
    ? (() => {
        try {
          return localStorage.getItem('cag_tutorial_seen') === 'true';
        } catch {
          return false;
        }
      })()
    : false;
  const walletCoins = isSelf
    ? (() => {
        try {
          return Number(getPetWallet().coins || 0);
        } catch {
          return 0;
        }
      })()
    : 0;

  const stats: AchievementStatsSnapshot = {
    mapsCreated: Math.max(Number(profile?.mapsCreated || 0), maps.length),
    maxLikesOnSingleMap: maxLikes,
    worldRecordsHeld: Math.max(0, worldRecordsCount),
    mapsCleared: Number(profile?.mapsCleared || 0),
    worldsCreated: Math.max(0, worldsCount),
    addonsCreated: Math.max(Number(profile?.addonsCreated || 0), addonsCount),
    partiesPlayed: Number(profile?.partiesPlayed || 0),
    partiesWon: Number(profile?.partiesWon || 0),
    coins: Math.max(Number((profile as { coins?: number } | null)?.coins || 0), walletCoins),
    soccerBestScore: soccer.bestScore,
    soccerBestStreak: soccer.bestStreak,
    soccerGamesPlayed: soccer.gamesPlayed,
    playedMashups: Boolean(localFlags.played_mashups),
    tutorialComplete: Boolean(localFlags.tutorial_complete || tutorialSeenLocal),
    playedCubiofest: Boolean(
      localFlags.played_cubiofest ||
        (Array.isArray(profile?.cubiofestClaimedDays) && profile!.cubiofestClaimedDays.length > 0) ||
        profile?.cubiomas2026Completed ||
        (isSelf && hasCompletedCubiomas2026())
    ),
    sentChat: Boolean(localFlags.sent_chat),
    playedDaily: Boolean(localFlags.played_daily),
  };

  const idSet = new Set<string>(computeEarnedIdsFromStats(stats));

  // Include synced cloud achievement IDs on public profiles
  for (const cloudId of parseAchievementIdsJson((profile as any)?.achievementsJson)) {
    idSet.add(cloudId);
  }

  // Include locally unlocked achievements for self
  if (isSelf) {
    for (const localId of Object.keys(loadUnlockedAchievements())) {
      idSet.add(localId);
    }
  }

  return ACHIEVEMENTS_CATALOG.filter((def) => idSet.has(def.id));
}

async function syncAchievementsToProfileCloud(profileId: string, unlockedIds: string[]) {
  if (!profileId || profileId.startsWith('local_')) return;
  try {
    const ref = doc(db, 'profiles', profileId);
    await setDoc(
      ref,
      {
        achievementsJson: JSON.stringify(unlockedIds.slice(0, 60)),
      },
      { merge: true }
    );
  } catch {
    // Non-blocking sync
  }
}

export async function gatherMyAchievementStats(
  includeCloud = true
): Promise<AchievementStatsSnapshot> {
  const profile = getMyProfile();
  const flags = loadFlags();
  const soccer = readSoccerStats();
  const localWorldsCount = (() => {
    try {
      return getLocalWorlds().length;
    } catch {
      return 0;
    }
  })();
  const walletCoins = (() => {
    try {
      return Number(getPetWallet().coins || 0);
    } catch {
      return 0;
    }
  })();
  const tutorialSeenLocal = (() => {
    try {
      return localStorage.getItem('cag_tutorial_seen') === 'true';
    } catch {
      return false;
    }
  })();

  let mapsCreated = Number(profile.mapsCreated || 0);
  let maxLikesOnSingleMap = 0;
  let worldRecordsHeld = 0;
  let worldsCreated = localWorldsCount;
  let addonsCreated = Number(profile.addonsCreated || 0);

  if (includeCloud && profile.id) {
    try {
      const [userMaps, wrMaps, allWorlds, communityAddons] = await Promise.all([
        fetchUserMaps(profile.name, profile.id).catch(() => []),
        fetchWorldRecordsHeldByPlayer(profile.id, profile.name).catch(() => []),
        fetchAllExploreWorlds().catch(() => []),
        fetchCommunityAddons().catch(() => []),
      ]);
      mapsCreated = Math.max(mapsCreated, userMaps.length);
      maxLikesOnSingleMap = userMaps.reduce(
        (mx, m) => Math.max(mx, Number(m.likesCount || 0)),
        0
      );
      worldRecordsHeld = Math.max(worldRecordsHeld, wrMaps.length);
      const myNameLower = String(profile.name || '').trim().toLowerCase();
      const myCloudWorlds = allWorlds.filter(
        (w) =>
          (profile.id && w.authorId === profile.id) ||
          (myNameLower && String(w.authorName || '').trim().toLowerCase() === myNameLower)
      );
      worldsCreated = Math.max(worldsCreated, myCloudWorlds.length);
      const myAddons = communityAddons.filter(
        (a) =>
          (profile.id && a.authorId === profile.id) ||
          (myNameLower && String(a.authorName || '').trim().toLowerCase() === myNameLower)
      );
      addonsCreated = Math.max(addonsCreated, myAddons.length);
    } catch {
      // Fall back gracefully to local stats
    }
  }

  return {
    mapsCreated,
    maxLikesOnSingleMap,
    worldRecordsHeld,
    mapsCleared: Number(profile.mapsCleared || 0),
    worldsCreated,
    addonsCreated,
    partiesPlayed: Number(profile.partiesPlayed || 0),
    partiesWon: Number(profile.partiesWon || 0),
    coins: Math.max(Number((profile as { coins?: number } | null)?.coins || 0), walletCoins),
    soccerBestScore: soccer.bestScore,
    soccerBestStreak: soccer.bestStreak,
    soccerGamesPlayed: soccer.gamesPlayed,
    playedMashups: Boolean(flags.played_mashups),
    tutorialComplete: Boolean(flags.tutorial_complete || tutorialSeenLocal),
    playedCubiofest: Boolean(
      flags.played_cubiofest ||
        (Array.isArray(profile.cubiofestClaimedDays) && profile.cubiofestClaimedDays.length > 0) ||
        profile.cubiomas2026Completed ||
        hasCompletedCubiomas2026()
    ),
    sentChat: Boolean(flags.sent_chat),
    playedDaily: Boolean(flags.played_daily),
  };
}

let activeScanPromise: Promise<{
  unlocked: Record<string, string>;
  newlyUnlocked: NewlyUnlockedAchievement[];
  stats: AchievementStatsSnapshot;
}> | null = null;

export async function evaluateAndUnlockAchievements(opts?: {
  includeCloud?: boolean;
  silent?: boolean;
}): Promise<{
  unlocked: Record<string, string>;
  newlyUnlocked: NewlyUnlockedAchievement[];
  stats: AchievementStatsSnapshot;
}> {
  const includeCloud = opts?.includeCloud !== false;
  const silent = Boolean(opts?.silent);

  if (activeScanPromise && includeCloud) {
    return activeScanPromise;
  }

  const run = (async () => {
    const stats = await gatherMyAchievementStats(includeCloud);
    const earnedIds = computeEarnedIdsFromStats(stats);
    const existing = loadUnlockedAchievements();
    const profile = getMyProfile();

    // Also pull any already-synced IDs from local profile copy so we don't re-pop old badges
    for (const cid of parseAchievementIdsJson((profile as any)?.achievementsJson)) {
      if (!existing[cid]) {
        existing[cid] = new Date().toISOString();
      }
    }

    const nowIso = new Date().toISOString();
    const newlyUnlocked: NewlyUnlockedAchievement[] = [];

    for (const id of earnedIds) {
      if (!existing[id] && ACHIEVEMENTS_BY_ID[id]) {
        existing[id] = nowIso;
        newlyUnlocked.push({
          definition: ACHIEVEMENTS_BY_ID[id],
          unlockedAt: nowIso,
        });
      }
    }

    if (newlyUnlocked.length > 0) {
      saveUnlockedAchievements(existing);
      void syncAchievementsToProfileCloud(profile.id, Object.keys(existing));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(ACHIEVEMENTS_UPDATED_EVENT));
        if (!silent) {
          window.dispatchEvent(
            new CustomEvent(ACHIEVEMENTS_UNLOCKED_EVENT, { detail: newlyUnlocked })
          );
        }
      }
    }

    return { unlocked: existing, newlyUnlocked, stats };
  })();

  if (includeCloud) {
    activeScanPromise = run;
    try {
      return await run;
    } finally {
      activeScanPromise = null;
    }
  }
  return run;
}

export function getAchievementProgressLabel(
  def: AchievementDefinition,
  stats: AchievementStatsSnapshot
): string {
  switch (def.id) {
    case 'first_map':
      return `${Math.min(1, stats.mapsCreated)} / 1`;
    case 'map_builder_5':
      return `${Math.min(5, stats.mapsCreated)} / 5`;
    case 'world_record':
      return `${Math.min(1, stats.worldRecordsHeld)} / 1`;
    case 'wr_champion_5':
      return `${Math.min(5, stats.worldRecordsHeld)} / 5`;
    case 'soccer_1000':
      return `${Math.min(1000, stats.soccerBestScore)} / 1,000`;
    case 'soccer_5000':
      return `${Math.min(5001, stats.soccerBestScore)} / 5,001`;
    case 'soccer_streak_10':
      return `${Math.min(10, stats.soccerBestStreak)} / 10`;
    case 'likes_10':
      return `${Math.min(10, stats.maxLikesOnSingleMap)} / 10`;
    case 'likes_100':
      return `${Math.min(100, stats.maxLikesOnSingleMap)} / 100`;
    case 'first_clear':
      return `${Math.min(1, stats.mapsCleared)} / 1`;
    case 'clears_25':
      return `${Math.min(25, stats.mapsCleared)} / 25`;
    case 'first_world':
      return `${Math.min(1, stats.worldsCreated)} / 1`;
    case 'first_addon':
      return `${Math.min(1, stats.addonsCreated)} / 1`;
    case 'party_player':
      return `${Math.min(1, stats.partiesPlayed)} / 1`;
    case 'party_winner':
      return `${Math.min(1, stats.partiesWon)} / 1`;
    case 'coin_collector':
      return `${Math.min(1000, stats.coins)} / 1,000`;
    case 'played_mashups':
      return stats.playedMashups ? 'Done' : 'Not yet';
    case 'tutorial_complete':
      return stats.tutorialComplete ? 'Done' : 'Not yet';
    case 'played_cubiofest':
      return stats.playedCubiofest ? 'Done' : 'Not yet';
    case 'chat_first':
      return stats.sentChat ? 'Done' : 'Not yet';
    case 'map_builder_10':
      return `${Math.min(10, stats.mapsCreated)} / 10`;
    case 'map_builder_25':
      return `${Math.min(25, stats.mapsCreated)} / 25`;
    case 'likes_25':
      return `${Math.min(25, stats.maxLikesOnSingleMap)} / 25`;
    case 'likes_50':
      return `${Math.min(50, stats.maxLikesOnSingleMap)} / 50`;
    case 'worlds_3':
      return `${Math.min(3, stats.worldsCreated)} / 3`;
    case 'clears_5':
      return `${Math.min(5, stats.mapsCleared)} / 5`;
    case 'clears_10':
      return `${Math.min(10, stats.mapsCleared)} / 10`;
    case 'clears_50':
      return `${Math.min(50, stats.mapsCleared)} / 50`;
    case 'wr_champion_3':
      return `${Math.min(3, stats.worldRecordsHeld)} / 3`;
    case 'wr_champion_10':
      return `${Math.min(10, stats.worldRecordsHeld)} / 10`;
    case 'soccer_first':
      return `${Math.min(1, stats.soccerGamesPlayed)} / 1`;
    case 'soccer_2500':
      return `${Math.min(2500, stats.soccerBestScore)} / 2,500`;
    case 'soccer_10000':
      return `${Math.min(10000, stats.soccerBestScore)} / 10,000`;
    case 'soccer_games_5':
      return `${Math.min(5, stats.soccerGamesPlayed)} / 5`;
    case 'party_host_5':
      return `${Math.min(5, stats.partiesPlayed)} / 5`;
    case 'party_winner_3':
      return `${Math.min(3, stats.partiesWon)} / 3`;
    case 'coin_hoarder_5000':
      return `${Math.min(5000, stats.coins)} / 5,000`;
    case 'coin_tycoon_10000':
      return `${Math.min(10000, stats.coins)} / 10,000`;
    case 'visited_daily':
      return stats.playedDaily ? 'Done' : 'Not yet';
    case 'addon_builder_3':
      return `${Math.min(3, stats.addonsCreated)} / 3`;
    default:
      return '';
  }
}
