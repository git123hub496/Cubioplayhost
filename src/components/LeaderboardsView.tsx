import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Trophy,
  Crown,
  Medal,
  Layers,
  Globe,
  Package,
  Flag,
  Heart,
  RefreshCw,
  Search,
  ChevronRight,
  Loader2,
  PawPrint,
} from 'lucide-react';
import {
  AvatarConfig,
  GameMap,
  GameWorld,
  LeaderboardCategory,
  LeaderboardEntry,
} from '../types';
import {
  fetchLeaderboardEntries,
  getLeaderboardScore,
  sortLeaderboardEntries,
} from '../services/leaderboardService';
import { formatRecordTimeMs, getMyCreatorId } from '../services/mapStorage';
import { getMyProfile } from '../services/profileService';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { DancingAvatar } from './DancingAvatar';
import { ProfileModal } from './ProfileModal';
import { BtTag, OfficialTag } from './OfficialTag';
import { isBtUser, isOfficialCubioUser } from '../services/cubioService';
import { sounds } from '../services/sound';

interface LeaderboardsViewProps {
  avatar: AvatarConfig;
  onUpdateAvatar: (updated: AvatarConfig) => void;
  onPlayMap: (map: GameMap) => void;
  onPlayWorld?: (world: GameWorld) => void;
  onBack: () => void;
}

interface CategoryConfig {
  id: LeaderboardCategory;
  label: string;
  unitSingular: string;
  unitPlural: string;
  emptyTitle: string;
  emptyHint: string;
  icon: React.ReactNode;
}

const CATEGORIES: CategoryConfig[] = [
  {
    id: 'worldRecords',
    label: 'World Records',
    unitSingular: 'Record',
    unitPlural: 'Records',
    emptyTitle: 'No world records claimed yet',
    emptyHint: 'Beat any verified map as fast as you can to claim the first world record.',
    icon: <Trophy className="w-4 h-4" />,
  },
  {
    id: 'petWorldRecords',
    label: 'Pet World Records',
    unitSingular: 'Pet Record',
    unitPlural: 'Pet Records',
    emptyTitle: 'No pet world records claimed yet',
    emptyHint: 'Equip a pet and clear any verified map fast to claim the first pet world record.',
    icon: <PawPrint className="w-4 h-4" />,
  },
  {
    id: 'mapsMade',
    label: 'Maps Made',
    unitSingular: 'Map',
    unitPlural: 'Maps',
    emptyTitle: 'No community maps found yet',
    emptyHint: 'Build and publish a level in the Map Editor to climb this board.',
    icon: <Layers className="w-4 h-4" />,
  },
  {
    id: 'worldsMade',
    label: 'Worlds Made',
    unitSingular: 'World',
    unitPlural: 'Worlds',
    emptyTitle: 'No worlds published yet',
    emptyHint: 'Combine levels into a campaign in World Builder to appear here.',
    icon: <Globe className="w-4 h-4" />,
  },
  {
    id: 'addonsMade',
    label: 'Add-ons Made',
    unitSingular: 'Add-on',
    unitPlural: 'Add-ons',
    emptyTitle: 'No community add-ons published yet',
    emptyHint: 'Create custom blocks, hats, colors, or themes in Add-on Studio.',
    icon: <Package className="w-4 h-4" />,
  },
  {
    id: 'mapsCleared',
    label: 'Maps Cleared',
    unitSingular: 'Clear',
    unitPlural: 'Clears',
    emptyTitle: 'No cleared runs recorded yet',
    emptyHint: 'Play and beat maps across Explore to climb the clears leaderboard.',
    icon: <Flag className="w-4 h-4" />,
  },
  {
    id: 'totalLikes',
    label: 'Most Liked',
    unitSingular: 'Like',
    unitPlural: 'Likes',
    emptyTitle: 'No community likes recorded yet',
    emptyHint: 'Publish popular maps, worlds, and add-ons to earn stars from players.',
    icon: <Heart className="w-4 h-4" />,
  },
];

export const LeaderboardsView: React.FC<LeaderboardsViewProps> = ({
  avatar,
  onUpdateAvatar,
  onPlayMap,
  onPlayWorld,
  onBack,
}) => {
  const [category, setCategory] = useState<LeaderboardCategory>('worldRecords');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProfile, setSelectedProfile] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const myCreatorId = getMyCreatorId();
  const myProfile = getMyProfile();
  const myNameLower = (avatar.name || myProfile.name || '').trim().toLowerCase();

  const isCurrentUser = useCallback(
    (entry: LeaderboardEntry) => {
      if (entry.playerId === myCreatorId || entry.playerId === myProfile.id) {
        return true;
      }
      return Boolean(myNameLower && entry.name.trim().toLowerCase() === myNameLower);
    },
    [myCreatorId, myProfile.id, myNameLower]
  );

  const loadData = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    try {
      const data = await fetchLeaderboardEntries(forceRefresh);
      setEntries(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const activeCategory = useMemo(
    () => CATEGORIES.find((c) => c.id === category) || CATEGORIES[0],
    [category]
  );

  const rankedEntries = useMemo(
    () => sortLeaderboardEntries(entries, category),
    [entries, category]
  );

  const myRankInfo = useMemo(() => {
    const idx = rankedEntries.findIndex((e) => isCurrentUser(e));
    if (idx < 0) return null;
    return {
      rank: idx + 1,
      entry: rankedEntries[idx],
    };
  }, [rankedEntries, isCurrentUser]);

  const cleanSearch = searchQuery.trim().toLowerCase();

  const filteredWithRanks = useMemo(() => {
    const mapped = rankedEntries.map((entry, idx) => ({
      rank: idx + 1,
      entry,
    }));
    if (!cleanSearch) return mapped;
    return mapped.filter((item) => item.entry.name.toLowerCase().includes(cleanSearch));
  }, [rankedEntries, cleanSearch]);

  const showPodium = !cleanSearch && rankedEntries.length > 0;
  const podiumTopThree = showPodium ? rankedEntries.slice(0, 3) : [];
  const listEntries = showPodium ? filteredWithRanks.slice(3) : filteredWithRanks;

  const formatScoreLabel = (count: number) =>
    `${count} ${count === 1 ? activeCategory.unitSingular : activeCategory.unitPlural}`;

  const getSecondarySummary = (entry: LeaderboardEntry): string => {
    if (category === 'worldRecords') {
      const parts: string[] = [];
      if (entry.bestWorldRecordMs && entry.bestWorldRecordMs > 0) {
        parts.push(`Fastest ${formatRecordTimeMs(entry.bestWorldRecordMs)}`);
      }
      if (entry.petWorldRecordsCount && entry.petWorldRecordsCount > 0) {
        parts.push(`${entry.petWorldRecordsCount} Pet WR`);
      }
      if (entry.worldRecordMaps.length > 0) {
        parts.push(entry.worldRecordMaps[0].title);
      }
      return parts.join(' · ');
    }
    if (category === 'petWorldRecords') {
      const parts: string[] = [];
      if (entry.bestPetWorldRecordMs && entry.bestPetWorldRecordMs > 0) {
        parts.push(`Fastest ${formatRecordTimeMs(entry.bestPetWorldRecordMs)}`);
      }
      if (entry.worldRecordsCount > 0) {
        parts.push(`${entry.worldRecordsCount} WR`);
      }
      const firstPetMap = entry.petWorldRecordMaps?.[0];
      if (firstPetMap) {
        parts.push(firstPetMap.title);
      }
      return parts.join(' · ');
    }
    const summaryParts: string[] = [];
    if (entry.mapsMadeCount > 0 && category !== 'mapsMade') {
      summaryParts.push(`${entry.mapsMadeCount} ${entry.mapsMadeCount === 1 ? 'map' : 'maps'}`);
    }
    if (entry.worldsMadeCount > 0 && category !== 'worldsMade') {
      summaryParts.push(`${entry.worldsMadeCount} ${entry.worldsMadeCount === 1 ? 'world' : 'worlds'}`);
    }
    if (entry.addonsMadeCount > 0 && category !== 'addonsMade') {
      summaryParts.push(`${entry.addonsMadeCount} ${entry.addonsMadeCount === 1 ? 'add-on' : 'add-ons'}`);
    }
    if (entry.worldRecordsCount > 0) {
      summaryParts.push(`${entry.worldRecordsCount} WR`);
    }
    return summaryParts.slice(0, 3).join(' · ') || 'Creator';
  };

  const renderPodiumCard = (entry: LeaderboardEntry, rank: 1 | 2 | 3) => {
    const score = getLeaderboardScore(entry, category);
    const mine = isCurrentUser(entry);

    const frameClasses =
      rank === 1
        ? 'order-1 md:order-2 md:-mt-3 bg-white/65 hover:bg-white/80 dark:bg-white/[0.14] dark:hover:bg-white/[0.20] border-amber-300/80 dark:border-amber-300/45 shadow-xl'
        : rank === 2
        ? 'order-2 md:order-1 md:mt-5 bg-white/50 hover:bg-white/70 dark:bg-white/[0.09] dark:hover:bg-white/[0.15] border-white/85 dark:border-white/20 shadow-lg'
        : 'order-3 md:order-3 md:mt-7 bg-white/45 hover:bg-white/65 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border-white/80 dark:border-white/20 shadow-lg';

    const pedestalClasses =
      rank === 1
        ? 'bg-amber-400/20 dark:bg-amber-400/15 border-amber-300/60 dark:border-amber-300/35 text-amber-800 dark:text-amber-200'
        : rank === 2
        ? 'bg-slate-400/15 dark:bg-white/10 border-white/70 dark:border-white/20 text-slate-800 dark:text-slate-100'
        : 'bg-orange-400/15 dark:bg-orange-400/10 border-orange-300/55 dark:border-orange-300/30 text-orange-800 dark:text-orange-200';

    const rankBadgeIcon =
      rank === 1 ? (
        <Crown className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0" />
      ) : rank === 2 ? (
        <Medal className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" />
      ) : (
        <Medal className="w-4 h-4 text-orange-600 dark:text-orange-300 shrink-0" />
      );

    return (
      <button
        key={`${rank}-${entry.playerId}`}
        type="button"
        onClick={() => {
          sounds.playClick();
          setSelectedProfile({ id: entry.playerId, name: entry.name });
        }}
        className={`w-full text-left rounded-3xl backdrop-blur-2xl border p-5 flex flex-col items-center justify-between gap-3 transition cursor-pointer group ${frameClasses}`}
      >
        <div className="w-full flex items-center justify-between gap-2 text-xs font-black">
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-800 dark:text-white">
            {rankBadgeIcon}
            <span>#{rank}</span>
          </span>
          {mine && (
            <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              You
            </span>
          )}
        </div>

        <div className="py-1 flex items-center justify-center">
          <DancingAvatar
            avatar={entry.avatar}
            size={rank === 1 ? 74 : 58}
            rank={rank}
            showMusicNotes={true}
          />
        </div>

        <div className="w-full text-center space-y-1 min-w-0">
          <div className="flex items-center justify-center gap-1.5 min-w-0">
            <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate group-hover:text-indigo-700 dark:group-hover:text-sky-300 transition">
              {entry.name}
            </span>
            {isOfficialCubioUser(entry.name, entry.playerId) && (
              <OfficialTag size="xs" />
            )}
            {isBtUser(entry.name, entry.playerId) && (
              <BtTag size="xs" />
            )}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 truncate min-h-[16px]">
            {getSecondarySummary(entry)}
          </div>
        </div>

        <div
          className={`w-full py-2.5 px-3 rounded-2xl backdrop-blur-xl border text-center font-mono font-black text-sm tabular-nums ${pedestalClasses}`}
        >
          {formatScoreLabel(score)}
        </div>
      </button>
    );
  };

  return (
    <FullScreenGlassShell
      title="Leaderboards"
      subtitle="Top builders, creators, and world record champions"
      icon={<Trophy className="w-5 h-5 text-amber-500 dark:text-amber-300" />}
      onBack={onBack}
      maxWidthClass="max-w-5xl"
      headerRight={
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            loadData(true);
          }}
          disabled={loading}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/65 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-slate-800 dark:text-white text-xs font-bold shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
          title="Refresh leaderboards"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      }
    >
      <div className="space-y-5">
        {/* Category Switcher */}
        <div
          role="tablist"
          aria-label="Leaderboard categories"
          className="p-1.5 rounded-2xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 shadow-sm flex flex-wrap gap-1.5"
        >
          {CATEGORIES.map((cat) => {
            const active = cat.id === category;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  sounds.playClick();
                  setCategory(cat.id);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'backdrop-blur-xl bg-white/85 dark:bg-white/20 text-slate-950 dark:text-white border border-white dark:border-white/30 shadow-sm'
                    : 'text-slate-700 hover:text-slate-950 hover:bg-white/45 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 border border-transparent'
                }`}
              >
                {cat.icon}
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search + Your Standing Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search players in ${activeCategory.label}...`}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 focus:border-sky-400 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-slate-400 focus:outline-none transition shadow-sm"
            />
          </div>

          {myRankInfo && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setSelectedProfile({
                  id: myRankInfo.entry.playerId,
                  name: myRankInfo.entry.name,
                });
              }}
              className="px-4 py-2 rounded-2xl backdrop-blur-2xl bg-white/55 hover:bg-white/80 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/80 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between sm:justify-center gap-3 shadow-sm transition cursor-pointer shrink-0"
            >
              <span className="text-slate-600 dark:text-slate-300">Your Rank</span>
              <span className="font-mono font-black tabular-nums text-indigo-700 dark:text-sky-300">
                #{myRankInfo.rank} · {formatScoreLabel(getLeaderboardScore(myRankInfo.entry, category))}
              </span>
            </button>
          )}
        </div>

        {/* Loading State */}
        {loading && entries.length === 0 ? (
          <div className="rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 p-12 flex flex-col items-center justify-center gap-3 text-center shadow-lg">
            <Loader2 className="w-7 h-7 animate-spin text-sky-600 dark:text-sky-300" />
            <div className="text-sm font-bold text-slate-800 dark:text-white">
              Loading {activeCategory.label} leaderboard...
            </div>
          </div>
        ) : rankedEntries.length === 0 ? (
          <div className="rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 p-12 flex flex-col items-center justify-center gap-3 text-center shadow-lg">
            <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/10 border border-white/75 dark:border-white/20 text-slate-600 dark:text-slate-300">
              {activeCategory.icon}
            </div>
            <h2 className="text-base font-black text-slate-900 dark:text-white">
              {activeCategory.emptyTitle}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md">
              {activeCategory.emptyHint}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Top 3 Dancing Podium */}
            {showPodium && podiumTopThree.length > 0 && (
              <section
                aria-label="Top 3 dancers podium"
                className="rounded-3xl backdrop-blur-2xl bg-white/40 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 p-4 sm:p-6 shadow-xl"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                  {podiumTopThree[1] && renderPodiumCard(podiumTopThree[1], 2)}
                  {podiumTopThree[0] && renderPodiumCard(podiumTopThree[0], 1)}
                  {podiumTopThree[2] && renderPodiumCard(podiumTopThree[2], 3)}
                </div>
              </section>
            )}

            {/* Full Ranked Dancing List */}
            {filteredWithRanks.length === 0 ? (
              <div className="rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.08] border border-white/80 dark:border-white/15 p-8 text-center text-xs text-slate-600 dark:text-slate-300">
                No players match "{searchQuery.trim()}".
              </div>
            ) : listEntries.length > 0 ? (
              <section aria-label="Leaderboard rankings" className="space-y-2.5">
                {listEntries.map(({ rank, entry }) => {
                  const score = getLeaderboardScore(entry, category);
                  const mine = isCurrentUser(entry);
                  return (
                    <button
                      key={`${rank}-${entry.playerId}`}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setSelectedProfile({ id: entry.playerId, name: entry.name });
                      }}
                      className={`w-full text-left px-4 py-3 rounded-2xl backdrop-blur-2xl border flex items-center justify-between gap-3 transition cursor-pointer group shadow-sm ${
                        mine
                          ? 'bg-white/70 hover:bg-white/85 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 border-sky-400/70 dark:border-sky-400/45'
                          : 'bg-white/50 hover:bg-white/75 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border-white/75 dark:border-white/15'
                      }`}
                    >
                      <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                        <div className="w-9 text-center font-mono font-black text-sm text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                          #{rank}
                        </div>

                        <DancingAvatar
                          avatar={entry.avatar}
                          size={42}
                          rank={rank}
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate group-hover:text-indigo-700 dark:group-hover:text-sky-300 transition">
                              {entry.name}
                            </span>
                            {isOfficialCubioUser(entry.name, entry.playerId) && (
                              <OfficialTag size="xs" />
                            )}
                            {isBtUser(entry.name, entry.playerId) && (
                              <BtTag size="xs" />
                            )}
                            {mine && (
                              <span className="text-[11px] font-bold text-indigo-700 dark:text-sky-300 shrink-0">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                            {getSecondarySummary(entry)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div className="text-sm sm:text-base font-mono font-black text-slate-900 dark:text-white tabular-nums">
                            {formatScoreLabel(score)}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white transition" />
                      </div>
                    </button>
                  );
                })}
              </section>
            ) : null}
          </div>
        )}
      </div>

      {selectedProfile && (
        <ProfileModal
          targetProfileId={selectedProfile.id}
          targetAuthorName={selectedProfile.name}
          currentAvatar={avatar}
          onUpdateAvatar={onUpdateAvatar}
          onPlayMap={(m) => {
            setSelectedProfile(null);
            onPlayMap(m);
          }}
          onPlayWorld={
            onPlayWorld
              ? (w) => {
                  setSelectedProfile(null);
                  onPlayWorld(w);
                }
              : undefined
          }
          onClose={() => setSelectedProfile(null)}
        />
      )}
    </FullScreenGlassShell>
  );
};
