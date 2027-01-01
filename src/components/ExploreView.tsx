import React, { useState, useEffect, useRef } from 'react';
import { GameMap, GameWorld, AvatarConfig, MapGameMode } from '../types';
import {
  fetchAllExploreMaps,
  likeMap,
  hasLikedMap,
  exportMapToCagFile,
  getMyCreatorId,
  isMapOwnedByMe,
  deleteMapFromEverywhere,
  getLastMapsCloudError,
  formatRecordTimeMs,
  formatMapAuthors,
  getMapAuthorList,
} from '../services/mapStorage';
import {
  fetchAllExploreWorlds,
  likeWorld,
  hasLikedWorld,
  deleteWorldFromEverywhere,
  getLocalWorlds,
  fetchWorldById,
} from '../services/worldStorage';
import { sounds } from '../services/sound';
import {
  Compass,
  Search,
  Play,
  Heart,
  Share2,
  Download,
  RotateCw,
  ArrowLeft,
  Sparkles,
  Check,
  CheckCircle2,
  User,
  Bot,
  Clock,
  Layers,
  Trash2,
  Lock,
  Timer,
  Flame,
  Orbit,
  Map as MapIcon,
  Pencil,
  Flag,
  Plus,
  GitFork,
  AlertCircle,
  Trophy,
  Pin,
  Menu,
  Calendar,
  Infinity as InfinityIcon,
  Target,
  Rocket,
  Star,
  Award,
  Bookmark,
  UserPlus,
  UserCheck,
  EyeOff,
  Cpu,
} from 'lucide-react';
import {
  fetchTodayDailyMap,
  fetchDailyMapHistory,
  verifyTodayDailyMapWithAi,
  type TodayDailyMapResponse,
  type DailyMapHistoryEntry,
} from '../services/dailyMapService';
import { togglePinnedHomescreen, usePinnedHomescreen } from '../services/pinService';
import { ProfileModal } from './ProfileModal';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import {
  GlobalSeasonalBackdrop,
  getThemeBackgroundClass,
  getThemeHeaderClass,
  useAppTheme,
} from '../services/appTheme';
import { MapThumbnail } from './MapThumbnail';
import { RemixTreeModal } from './RemixTreeModal';
import { BtTag, OfficialTag } from './OfficialTag';
import { DancingAvatar } from './DancingAvatar';
import {
  CUBIO_DEFAULT_AVATAR,
  CUBIO_DESCRIPTION,
  fetchCubioAvatar,
  isBtUser,
  isOfficialCubioUser,
} from '../services/cubioService';
import {
  FEED_CATEGORIES,
  FEED_UPDATED_EVENT,
  FeedCategory,
  isFeedFavoriteMap,
  isFollowingCreator,
  rankMapsByFeedCategory,
  recordFeedMapLiked,
  setMyFeedHidden,
  toggleFeedFavoriteMap,
  toggleFollowCreator,
  useMyFeedHidden,
} from '../services/myFeedService';
import { isMapKidSafe, useParentalControl } from '../services/parentalService';
import { Shield } from 'lucide-react';

interface ExploreViewProps {
  avatar: AvatarConfig;
  initialSection?: 'maps' | 'worlds';
  onUpdateAvatar?: (updated: AvatarConfig) => void;
  onPlayMap: (map: GameMap) => void;
  onPlayWorld?: (world: GameWorld) => void;
  onEditWorld?: (world: GameWorld) => void;
  onCreateWorld?: () => void;
  onOpenCubio?: () => void;
  onStartEndless?: (loadedMaps?: GameMap[]) => void;
  onBack: () => void;
  onEditMap?: (map: GameMap) => void;
  onRemixMap?: (map: GameMap) => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  avatar,
  initialSection = 'maps',
  onUpdateAvatar,
  onPlayMap,
  onPlayWorld,
  onEditWorld,
  onCreateWorld,
  onOpenCubio,
  onStartEndless,
  onBack,
  onEditMap,
  onRemixMap,
}) => {
  const [exploreSection, setExploreSection] = useState<'maps' | 'worlds'>(initialSection);
  const [cubioAvatar, setCubioAvatar] = useState<AvatarConfig>(CUBIO_DEFAULT_AVATAR);
  const [maps, setMaps] = useState<GameMap[]>([]);
  const [worlds, setWorlds] = useState<GameWorld[]>([]);
  const [loading, setLoading] = useState(true);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [directId, setDirectId] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'mine'>('all');
  const [originFilter, setOriginFilter] = useState<'all' | 'human' | 'ai'>('all');
  const [timeFilter, setTimeFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('All');
  const [themeFilter, setThemeFilter] = useState<string>('All');
  const [gameModeFilter, setGameModeFilter] = useState<'All' | MapGameMode>('All');
  const [sortBy, setSortBy] = useState<
    'newest' | 'oldest' | 'plays' | 'likes' | 'ai_first' | 'human_first' | 'theme'
  >('newest');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [mapToDelete, setMapToDelete] = useState<GameMap | null>(null);
  const [worldToDelete, setWorldToDelete] = useState<GameWorld | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<{ id: string; name?: string } | null>(null);
  const [remixTreeTarget, setRemixTreeTarget] = useState<GameMap | null>(null);
  const [openCardMenu, setOpenCardMenu] = useState<
    | { type: 'map'; item: GameMap; x: number; y: number }
    | { type: 'world'; item: GameWorld; x: number; y: number }
    | null
  >(null);
  const cardMenuRef = useRef<HTMLDivElement | null>(null);
  const [todayDaily, setTodayDaily] = useState<TodayDailyMapResponse | null>(null);
  const [dailyHistory, setDailyHistory] = useState<DailyMapHistoryEntry[]>([]);
  const [dailyLoading, setDailyLoading] = useState(true);
  const [showDailyArchive, setShowDailyArchive] = useState(false);
  const [dailyVerifying, setDailyVerifying] = useState(false);
  const [dailyVerifyError, setDailyVerifyError] = useState('');
  const [feedCategory, setFeedCategory] = useState<FeedCategory>('my_feed');
  const [feedTick, setFeedTick] = useState(0);
  const hideMyFeed = useMyFeedHidden();
  const parental = useParentalControl();

  const myCreatorId = getMyCreatorId();

  useEffect(() => {
    fetchCubioAvatar()
      .then((a) => setCubioAvatar(a))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const syncFeed = () => setFeedTick((t) => t + 1);
    window.addEventListener(FEED_UPDATED_EVENT, syncFeed);
    return () => window.removeEventListener(FEED_UPDATED_EVENT, syncFeed);
  }, []);

  useEffect(() => {
    setExploreSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (!openCardMenu) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (cardMenuRef.current?.contains(target)) return;
      if (target?.closest?.('[data-explore-menu-trigger="true"]')) return;
      setOpenCardMenu(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenCardMenu(null);
    };
    const handleScroll = () => setOpenCardMenu(null);
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [openCardMenu]);

  const handleOpenCardMenuFromButton = (
    e: React.MouseEvent<HTMLButtonElement>,
    target: { type: 'map'; item: GameMap } | { type: 'world'; item: GameWorld }
  ) => {
    e.stopPropagation();
    sounds.playClick();
    if (
      openCardMenu &&
      openCardMenu.type === target.type &&
      openCardMenu.item.id === target.item.id
    ) {
      setOpenCardMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 216;
    const approxHeight = target.type === 'map' ? 236 : 168;
    const x = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));
    const openAbove =
      rect.bottom + approxHeight + 12 > window.innerHeight && rect.top > approxHeight + 16;
    const y = openAbove
      ? Math.max(12, rect.top - approxHeight - 8)
      : Math.min(window.innerHeight - approxHeight - 12, rect.bottom + 8);
    setOpenCardMenu(
      target.type === 'map'
        ? { type: 'map', item: target.item, x, y }
        : { type: 'world', item: target.item, x, y }
    );
  };

  const handleOpenCardMenuFromContext = (
    e: React.MouseEvent,
    target: { type: 'map'; item: GameMap } | { type: 'world'; item: GameWorld }
  ) => {
    e.preventDefault();
    e.stopPropagation();
    sounds.playClick();
    const menuWidth = 216;
    const approxHeight = target.type === 'map' ? 236 : 168;
    const x = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, e.clientX));
    const y = Math.max(12, Math.min(window.innerHeight - approxHeight - 12, e.clientY));
    setOpenCardMenu(
      target.type === 'map'
        ? { type: 'map', item: target.item, x, y }
        : { type: 'world', item: target.item, x, y }
    );
  };

  const handleDeleteMap = (e: React.MouseEvent, mapItem: GameMap) => {
    e.stopPropagation();
    sounds.playClick();
    setMapToDelete(mapItem);
  };

  const confirmDelete = async () => {
    if (!mapToDelete) return;
    setIsDeleting(true);
    sounds.playErase();
    await deleteMapFromEverywhere(mapToDelete.id);
    setMaps((prev) => prev.filter((m) => m.id !== mapToDelete.id));
    setIsDeleting(false);
    setMapToDelete(null);
  };

  const handleDeleteWorld = (e: React.MouseEvent, worldItem: GameWorld) => {
    e.stopPropagation();
    sounds.playClick();
    setWorldToDelete(worldItem);
  };

  const confirmDeleteWorld = async () => {
    if (!worldToDelete) return;
    setIsDeleting(true);
    sounds.playErase();
    await deleteWorldFromEverywhere(worldToDelete.id);
    setWorlds((prev) => prev.filter((w) => w.id !== worldToDelete.id));
    setIsDeleting(false);
    setWorldToDelete(null);
  };

  const loadDailyData = async (forceRefresh = false) => {
    setDailyLoading(true);
    try {
      const [todayRes, historyRes] = await Promise.all([
        fetchTodayDailyMap(forceRefresh).catch(() => null),
        fetchDailyMapHistory(10).catch(() => []),
      ]);
      if (todayRes) setTodayDaily(todayRes);
      setDailyHistory(historyRes);
    } finally {
      setDailyLoading(false);
    }
  };

  const loadMaps = async (forceRefresh = false) => {
    setLoading(true);
    try {
      const [mapResults, worldResults] = await Promise.all([
        fetchAllExploreMaps(forceRefresh),
        fetchAllExploreWorlds(forceRefresh),
      ]);
      setMaps(mapResults);
      setWorlds(worldResults);
      setCloudError(getLastMapsCloudError());
    } catch {
      setCloudError(getLastMapsCloudError());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMaps(false);
    loadDailyData(false);
  }, []);

  const handleLike = async (e: React.MouseEvent, mapId: string) => {
    e.stopPropagation();
    sounds.playCoin();
    const targetMap = maps.find((m) => m.id === mapId);
    if (targetMap) {
      recordFeedMapLiked(targetMap);
    }
    const success = await likeMap(mapId);
    if (success) {
      setMaps((prev) =>
        prev.map((m) => (m.id === mapId ? { ...m, likesCount: (m.likesCount || 0) + 1 } : m))
      );
    }
  };

  const handleLikeWorld = async (e: React.MouseEvent, worldId: string) => {
    e.stopPropagation();
    sounds.playCoin();
    const success = await likeWorld(worldId);
    if (success) {
      setWorlds((prev) =>
        prev.map((w) => (w.id === worldId ? { ...w, likesCount: (w.likesCount || 0) + 1 } : w))
      );
    }
  };

  const handleCopyLink = (e: React.MouseEvent, mapId: string) => {
    e.stopPropagation();
    sounds.playClick();
    const url = `${window.location.origin}${window.location.pathname}#/play/${mapId}`;
    navigator.clipboard.writeText(url);
    setCopiedId(mapId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCopyWorldLink = (e: React.MouseEvent, worldId: string) => {
    e.stopPropagation();
    sounds.playClick();
    const url = `${window.location.origin}${window.location.pathname}#/world/${worldId}`;
    navigator.clipboard.writeText(url);
    setCopiedId(worldId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenRemixTree = (e: React.MouseEvent, mapItem: GameMap) => {
    e.stopPropagation();
    sounds.playClick();
    setRemixTreeTarget(mapItem);
  };

  const handleDirectJump = async () => {
    if (!directId.trim()) return;
    sounds.playClick();
    const cleanId = directId.trim();
    if (cleanId.toUpperCase().startsWith('WLD-')) {
      const matchedWorld =
        worlds.find((w) => w.id.toLowerCase() === cleanId.toLowerCase()) ||
        (await fetchWorldById(cleanId));
      if (matchedWorld && onPlayWorld) {
        onPlayWorld(matchedWorld);
      } else {
        window.location.hash = `/world/${cleanId}`;
      }
      return;
    }
    const matched = maps.find((m) => m.id.toLowerCase() === cleanId.toLowerCase());
    if (matched) {
      onPlayMap(matched);
    } else {
      window.location.hash = `/play/${cleanId}`;
    }
  };

  const localWorldIds = new Set(getLocalWorlds().map((w) => w.id));

  const isUserMap = (mapItem: GameMap) => isMapOwnedByMe(mapItem);

  const isUserWorld = (worldItem: GameWorld) => {
    if (worldItem.authorId && worldItem.authorId !== 'unknown' && worldItem.authorId !== 'imported') {
      return worldItem.authorId === myCreatorId;
    }
    return localWorldIds.has(worldItem.id);
  };

  const visibleMaps = maps.filter(
    (m) => (m.verified || isUserMap(m)) && (!parental.isKidSafeMapsActive || isMapKidSafe(m).safe)
  );

  const descendantCountByMapId = React.useMemo(() => {
    const counts = new Map<string, Set<string>>();
    const registerDescendant = (ancestorId: string | undefined, childId: string) => {
      if (!ancestorId || ancestorId === childId) return;
      let set = counts.get(ancestorId);
      if (!set) {
        set = new Set<string>();
        counts.set(ancestorId, set);
      }
      set.add(childId);
    };

    maps.forEach((m) => {
      if (m.remixedFrom?.id) {
        registerDescendant(m.remixedFrom.id, m.id);
      }
      if (m.remixRootId) {
        registerDescendant(m.remixRootId, m.id);
      }
    });

    const totals = new Map<string, number>();
    counts.forEach((set, id) => totals.set(id, set.size));
    return totals;
  }, [maps]);

  const formatMapDate = (isoDate?: string) => {
    if (!isoDate) return 'Unknown date';
    const ts = new Date(isoDate).getTime();
    if (!Number.isFinite(ts)) return 'Unknown date';
    const diffMs = Date.now() - ts;
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  };

  const THEMES_LIST = [
    { name: 'Grassland', dot: '#22c55e' },
    { name: 'Thanksgiving', dot: '#b45309' },
    { name: 'Volcano', dot: '#ef4444' },
    { name: 'Cyber', dot: '#06b6d4' },
    { name: 'Underground', dot: '#64748b' },
    { name: 'Halloween', dot: '#f97316' },
    { name: 'Christmas', dot: '#38bdf8' },
    { name: 'Cosmic', dot: '#a855f7' },
    { name: 'New World', dot: '#ec4899' },
    { name: 'Paper', dot: '#cbd5e1' },
    { name: 'Moon Light Hills', dot: '#1e3a8a' },
  ];

  const isCustomMapTheme = (m: GameMap) =>
    Boolean(m.customTheme) || !THEMES_LIST.some((t) => t.name === m.theme);

  const filteredMaps = visibleMaps
    .filter((m) => {
      if (scopeFilter === 'mine' && !isUserMap(m)) {
        return false;
      }

      const isAi = Boolean(m.isAiGenerated);
      if (originFilter === 'ai' && !isAi) return false;
      if (originFilter === 'human' && isAi) return false;

      if (timeFilter !== 'all') {
        const createdMs = new Date(m.createdAt).getTime();
        if (!Number.isFinite(createdMs)) return false;
        const ageMs = Date.now() - createdMs;
        if (timeFilter === 'today' && ageMs > 24 * 60 * 60 * 1000) return false;
        if (timeFilter === 'week' && ageMs > 7 * 24 * 60 * 60 * 1000) return false;
        if (timeFilter === 'month' && ageMs > 30 * 24 * 60 * 60 * 1000) return false;
      }

      const q = searchQuery.toLowerCase();
      const matchesSearch =
        m.title.toLowerCase().includes(q) ||
        (m.authorName && m.authorName.toLowerCase().includes(q)) ||
        m.id.toLowerCase().includes(q);
      const matchesDiff = difficultyFilter === 'All' || m.difficulty === difficultyFilter;
      const matchesTheme =
        themeFilter === 'All' ||
        (themeFilter === 'Custom' ? isCustomMapTheme(m) : m.theme === themeFilter);
      const effectiveMode: MapGameMode =
        m.gameMode ||
        (m.elements?.some((el) => el.type === 'coinvault') ? 'coin_hunt' : 'classic');
      const matchesMode =
        gameModeFilter === 'All' || effectiveMode === gameModeFilter;
      return matchesSearch && matchesDiff && matchesTheme && matchesMode;
    })
    .sort((a, b) => {
      const aTime = new Date(a.createdAt).getTime() || 0;
      const bTime = new Date(b.createdAt).getTime() || 0;
      if (sortBy === 'plays') {
        const diff = (b.playCount || 0) - (a.playCount || 0);
        return diff !== 0 ? diff : bTime - aTime;
      }
      if (sortBy === 'likes') {
        const diff = (b.likesCount || 0) - (a.likesCount || 0);
        return diff !== 0 ? diff : bTime - aTime;
      }
      if (sortBy === 'oldest') {
        return aTime - bTime;
      }
      if (sortBy === 'ai_first') {
        const aVal = a.isAiGenerated ? 1 : 0;
        const bVal = b.isAiGenerated ? 1 : 0;
        return bVal !== aVal ? bVal - aVal : bTime - aTime;
      }
      if (sortBy === 'human_first') {
        const aVal = a.isAiGenerated ? 0 : 1;
        const bVal = b.isAiGenerated ? 0 : 1;
        return bVal !== aVal ? bVal - aVal : bTime - aTime;
      }
      if (sortBy === 'theme') {
        const cmp = (a.theme || '').localeCompare(b.theme || '');
        return cmp !== 0 ? cmp : bTime - aTime;
      }
      return bTime - aTime;
    });

  const myMapsCount = visibleMaps.filter(isUserMap).length;
  const scopedMaps = scopeFilter === 'mine' ? visibleMaps.filter(isUserMap) : visibleMaps;
  const aiMapsCount = scopedMaps.filter((m) => Boolean(m.isAiGenerated)).length;
  const humanMapsCount = scopedMaps.length - aiMapsCount;

  const visibleWorlds = worlds.filter((w) => w.published || isUserWorld(w));
  const filteredWorlds = visibleWorlds
    .filter((w) => {
      if (scopeFilter === 'mine' && !isUserWorld(w)) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        w.title.toLowerCase().includes(q) ||
        (w.authorName && w.authorName.toLowerCase().includes(q)) ||
        w.id.toLowerCase().includes(q) ||
        w.levels.some((l) => l.title.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      if (sortBy === 'plays') return (b.playCount || 0) - (a.playCount || 0);
      if (sortBy === 'likes') return (b.likesCount || 0) - (a.likesCount || 0);
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  const myWorldsCount = visibleWorlds.filter(isUserWorld).length;
  const appTheme = useAppTheme();
  const pinnedHome = usePinnedHomescreen();
  const activeExplorePinId = exploreSection === 'worlds' ? 'explore-worlds' : 'explore';
  const isExplorePinned = pinnedHome === activeExplorePinId;

  return (
    <div
      className={`relative w-full h-full min-h-screen overflow-y-auto ${getThemeBackgroundClass(
        appTheme.active
      )} text-slate-900 dark:text-slate-100 flex flex-col pb-24`}
    >
      <GlobalSeasonalBackdrop withParticles={true} fixed={true} />

      {/* Top Sticky Frosted Bar */}
      <header
        className={`${getThemeHeaderClass(
          appTheme.active
        )} px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30 shadow-sm`}
      >
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => {
              sounds.playClick();
              onBack();
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white dark:border-white/20 text-slate-800 hover:text-slate-950 dark:text-white text-xs font-bold shadow-sm transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-2xl bg-white/75 dark:bg-white/10 border border-white dark:border-white/20 shadow-sm">
              {exploreSection === 'worlds' ? (
                <MapIcon className="w-5 h-5 text-amber-600 dark:text-amber-300" />
              ) : (
                <Compass className="w-5 h-5 text-indigo-600 dark:text-indigo-300" />
              )}
            </div>
            <h1 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white">
              {exploreSection === 'worlds' ? 'Explore Community Worlds' : 'Explore Community Maps'}
            </h1>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white dark:border-white/20 shadow-sm">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setExploreSection('maps');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                exploreSection === 'maps'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Maps</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setExploreSection('worlds');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                exploreSection === 'worlds'
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Worlds ({visibleWorlds.length})</span>
            </button>
            {onStartEndless && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onStartEndless(maps);
                }}
                className="px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 backdrop-blur-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-300/45 text-emerald-950 dark:text-emerald-100 shadow-sm transition cursor-pointer"
              >
                <InfinityIcon className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                <span>Project Stitch</span>
              </button>
            )}
          </div>
        </div>

        {/* Jump Straight In Input */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={directId}
            onChange={(e) => setDirectId(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleDirectJump()}
            placeholder="Enter Map ID (e.g. CAG-XXXXX)..."
            className="bg-white/85 dark:bg-slate-900/60 border border-white dark:border-white/20 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 w-44 sm:w-56 font-mono focus:outline-none focus:border-indigo-500 shadow-sm"
          />
          <button
            onClick={handleDirectJump}
            disabled={!directId.trim()}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-sm"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>Jump In</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              togglePinnedHomescreen(activeExplorePinId);
            }}
            className={`px-3 py-2 rounded-xl backdrop-blur-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-sm ${
              isExplorePinned
                ? 'bg-indigo-600/85 hover:bg-indigo-600 border-indigo-300/70 text-white'
                : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white dark:border-white/20 text-slate-800 dark:text-slate-100'
            }`}
            title={
              isExplorePinned
                ? 'Pinned as Homescreen (click to unpin)'
                : `Pin ${exploreSection === 'worlds' ? 'Community Worlds' : 'Community Maps'} as Homescreen`
            }
          >
            <Pin className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{isExplorePinned ? 'Pinned Home' : 'Pin Home'}</span>
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              loadMaps(true);
              loadDailyData(true);
            }}
            title="Refresh map list"
            className="p-2 rounded-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white dark:border-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition cursor-pointer shadow-sm"
          >
            <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex flex-col gap-4">
        {parental.isKidSafeMapsActive && (
          <div className="px-4 py-3 rounded-2xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 shadow-sm flex items-center gap-2.5 text-xs font-bold text-slate-900 dark:text-white">
            <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
            <span>
              CubioParental Kid-Safe Maps is active: showing only safe maps with no add-ons, no plugins, and no extensions.
            </span>
          </div>
        )}
        {exploreSection === 'worlds' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/70 dark:border-white/15">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    sounds.playClick();
                    setScopeFilter('all');
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer ${
                    scopeFilter === 'all'
                      ? 'bg-amber-500 text-white shadow-md'
                      : 'bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 border border-white dark:border-white/20'
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>All Published Worlds ({visibleWorlds.length})</span>
                </button>
                <button
                  onClick={() => {
                    sounds.playClick();
                    setScopeFilter('mine');
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer ${
                    scopeFilter === 'mine'
                      ? 'bg-amber-500 text-white shadow-md'
                      : 'bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 border border-white dark:border-white/20'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>My Worlds ({myWorldsCount})</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search worlds, stages, or ID..."
                    className="bg-white/75 dark:bg-slate-900/60 border border-white dark:border-white/20 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-amber-500 shadow-sm w-48 sm:w-64"
                  />
                </div>
                {onCreateWorld && (
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      onCreateWorld();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create World</span>
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <div className="py-24 text-center text-slate-600 dark:text-slate-300 text-sm">
                <RotateCw className="w-8 h-8 mx-auto animate-spin mb-3 text-amber-500" />
                Loading community worlds from cloud...
              </div>
            ) : filteredWorlds.length === 0 ? (
              <div className="py-20 text-center text-slate-600 dark:text-slate-300 text-sm backdrop-blur-2xl bg-white/60 dark:bg-white/[0.08] rounded-3xl border border-white dark:border-white/20 flex flex-col items-center gap-3 shadow-xl">
                <MapIcon className="w-10 h-10 text-amber-500" />
                <div>
                  {scopeFilter === 'mine'
                    ? 'You have not created or published any Worlds yet.'
                    : 'No Worlds published yet. Be the first to link your maps into a World timeline!'}
                </div>
                {onCreateWorld && (
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      onCreateWorld();
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-white text-xs font-black transition cursor-pointer shadow-sm"
                  >
                    Create New World
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredWorlds.map((worldItem) => {
                  const isMine = isUserWorld(worldItem);
                  const isMenuOpen =
                    openCardMenu?.type === 'world' && openCardMenu.item.id === worldItem.id;
                  return (
                    <div
                      key={worldItem.id}
                      onClick={() => {
                        sounds.playClick();
                        onPlayWorld?.(worldItem);
                      }}
                      onContextMenu={(e) =>
                        handleOpenCardMenuFromContext(e, { type: 'world', item: worldItem })
                      }
                      className={`backdrop-blur-2xl border rounded-3xl p-5 flex flex-col justify-between transition group hover:shadow-2xl cursor-pointer relative overflow-hidden ${
                        isMine
                          ? 'border-amber-400/75 bg-white/75 dark:bg-white/[0.12] shadow-lg'
                          : 'border-white/85 dark:border-white/20 bg-white/60 hover:bg-white/85 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] shadow-md'
                      }`}
                    >
                      <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500" />
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <h3 className="font-black text-base text-slate-900 dark:text-white group-hover:text-amber-700 dark:group-hover:text-amber-300 transition truncate">
                            {worldItem.title}
                          </h3>
                          <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-400/40 shrink-0">
                            {worldItem.id}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mb-3">
                          {worldItem.description || 'A multi-stage adventure timeline created in CubioWorkshop.'}
                        </p>

                        {/* Mini Mario-style Stage Timeline Preview */}
                        <div className="p-3 rounded-2xl bg-white/70 dark:bg-slate-950/45 border border-white dark:border-white/15 mb-4 overflow-x-auto">
                          <div className="inline-flex items-center gap-1 min-w-full">
                            {worldItem.levels.map((lvl, idx) => (
                              <React.Fragment key={lvl.id || `${lvl.mapId}-${idx}`}>
                                <div className="px-2.5 py-1 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 text-[10px] font-bold text-slate-800 dark:text-slate-100 shrink-0 flex items-center gap-1.5">
                                  <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center">
                                    {idx + 1}
                                  </span>
                                  <span className="max-w-[90px] truncate">{lvl.title}</span>
                                </div>
                                <div className="w-4 border-t-2 border-dotted border-amber-500/80 shrink-0" />
                              </React.Fragment>
                            ))}
                            <div className="px-2 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-700 dark:text-emerald-200 text-[10px] font-black flex items-center gap-1 shrink-0">
                              <Flag className="w-3 h-3" />
                              <span>Goal</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 pt-3 border-t border-slate-200/70 dark:border-white/15 mb-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              sounds.playClick();
                              setSelectedProfile({
                                id: isMine ? myCreatorId : worldItem.authorId || '',
                                name: isMine ? avatar.name : worldItem.authorName,
                              });
                            }}
                            className="flex items-center gap-1 hover:text-slate-950 dark:hover:text-white font-semibold transition cursor-pointer"
                            title={`View ${worldItem.authorName || 'creator'}'s profile`}
                          >
                            <User className="w-3 h-3" />
                            <span>
                              {isMine
                                ? `Created by You (${avatar.name})`
                                : `By ${worldItem.authorName || 'Creator'}`}
                            </span>
                            {isOfficialCubioUser(
                              isMine ? avatar.name : worldItem.authorName,
                              isMine ? myCreatorId : worldItem.authorId
                            ) && <OfficialTag size="xs" />}
                            {isBtUser(
                              isMine ? avatar.name : worldItem.authorName,
                              isMine ? myCreatorId : worldItem.authorId
                            ) && <BtTag size="xs" />}
                          </button>
                          <div className="flex items-center gap-3 tabular-nums">
                            <span>{worldItem.levels.length} Stages</span>
                            <span>Plays: {worldItem.playCount || 0}</span>
                            <span>Clears: {worldItem.clearCount || 0}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              sounds.playClick();
                              onPlayWorld?.(worldItem);
                            }}
                            className="flex-1 py-2.5 px-4 rounded-xl backdrop-blur-xl bg-amber-500/85 hover:bg-amber-400/95 border border-amber-300/50 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition duration-150 shadow-sm cursor-pointer whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Open World Timeline</span>
                          </button>

                          {isMine && onEditWorld && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                sounds.playClick();
                                onEditWorld(worldItem);
                              }}
                              className="py-2.5 px-3.5 rounded-xl backdrop-blur-xl bg-white/70 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-amber-300 border border-white/85 dark:border-white/20 text-xs font-bold flex items-center gap-1.5 transition duration-150 shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                          )}

                          <button
                            type="button"
                            data-explore-menu-trigger="true"
                            aria-label="More world options"
                            aria-haspopup="menu"
                            aria-expanded={isMenuOpen}
                            onClick={(e) =>
                              handleOpenCardMenuFromButton(e, { type: 'world', item: worldItem })
                            }
                            title="More options (or right-click card)"
                            className={`p-2.5 rounded-xl backdrop-blur-xl border transition duration-150 shadow-sm cursor-pointer shrink-0 ${
                              isMenuOpen
                                ? 'bg-amber-500/85 border-amber-300/60 text-white'
                                : 'bg-white/70 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 border-white/85 dark:border-white/20'
                            }`}
                          >
                            <Menu className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
        {/* Dedicated My Feed Section at the Top of Explore (max 3 maps per category) */}
        {!hideMyFeed && (() => {
          const displayedFeedItems = rankMapsByFeedCategory(visibleMaps, feedCategory).slice(0, 3);
          const renderCategoryIcon = (catId: FeedCategory) => {
            switch (catId) {
              case 'my_feed':
                return <Target className="w-3.5 h-3.5" />;
              case 'trending':
                return <Flame className="w-3.5 h-3.5" />;
              case 'cubio_ai':
                return <Bot className="w-3.5 h-3.5" />;
              case 'hidden_gems':
                return <Rocket className="w-3.5 h-3.5" />;
              case 'similar':
                return <Star className="w-3.5 h-3.5" />;
              case 'top_creators':
                return <Award className="w-3.5 h-3.5" />;
              case 'newly_published':
                return <Sparkles className="w-3.5 h-3.5" />;
            }
          };

          return (
            <section className="rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 p-4 sm:p-6 shadow-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-indigo-500/20 border border-indigo-300/45 text-indigo-700 dark:text-indigo-300 shrink-0">
                    <Target className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                      My Feed
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {FEED_CATEGORIES.find((c) => c.id === feedCategory)?.subtitle}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    {displayedFeedItems.length} {displayedFeedItems.length === 1 ? 'pick' : 'picks'}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setMyFeedHidden(true);
                    }}
                    title="Hide My Feed from pages (re-enable in Settings)"
                    className="px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-white/40 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/20 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Hide</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {FEED_CATEGORIES.map((cat) => {
                  const active = feedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setFeedCategory(cat.id);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                        active
                          ? 'bg-indigo-600/90 border-indigo-400/60 text-white shadow-md'
                          : 'backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border-white/65 dark:border-white/20 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {renderCategoryIcon(cat.id)}
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              {displayedFeedItems.length > 0 ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {displayedFeedItems.map((entry) => {
                      const m = entry.map;
                      const isFav = isFeedFavoriteMap(m.id);
                      const isLiked = hasLikedMap(m.id);
                      return (
                        <div
                          key={`feed-${feedCategory}-${m.id}`}
                          onClick={() => {
                            sounds.playClick();
                            onPlayMap(m);
                          }}
                          className="group rounded-3xl backdrop-blur-2xl bg-white/45 hover:bg-white/70 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/70 dark:border-white/20 p-4 flex flex-col justify-between gap-3 shadow-md hover:shadow-xl transition cursor-pointer"
                        >
                          <div className="space-y-2.5">
                            <div className="relative rounded-2xl overflow-hidden border border-white/65 dark:border-white/20">
                              <MapThumbnail
                                map={m}
                                className="w-full h-36 object-cover group-hover:scale-[1.02] transition"
                              />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  sounds.playCoin();
                                  toggleFeedFavoriteMap(m);
                                }}
                                title={isFav ? 'Unfavorite' : 'Favorite map'}
                                className={`absolute top-2.5 right-2.5 p-2 rounded-xl backdrop-blur-xl border transition cursor-pointer ${
                                  isFav
                                    ? 'bg-amber-500/85 border-amber-200/75 text-white'
                                    : 'bg-slate-950/35 hover:bg-slate-950/55 border-white/35 text-white'
                                }`}
                              >
                                <Bookmark className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                              </button>
                            </div>

                            <div className="space-y-1">
                              <h3 className="font-black text-base text-slate-900 dark:text-white group-hover:text-indigo-700 dark:group-hover:text-indigo-300 transition truncate">
                                {m.title}
                              </h3>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                                <span>{m.theme || 'Grassland'}</span>
                                <span aria-hidden="true">·</span>
                                <span>{m.difficulty || 'Normal'}</span>
                                <span aria-hidden="true">·</span>
                                <span>{entry.primaryTag}</span>
                              </div>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                                {entry.reason}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pt-2 border-t border-white/50 dark:border-white/15">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                sounds.playClick();
                                onPlayMap(m);
                              }}
                              className="flex-1 py-2 px-3.5 rounded-xl backdrop-blur-xl bg-indigo-600/85 hover:bg-indigo-500/95 border border-indigo-400/40 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Quick Play</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleLike(e, m.id)}
                              title={isLiked ? 'Liked' : 'Like map'}
                              className={`p-2 rounded-xl backdrop-blur-xl border transition cursor-pointer ${
                                isLiked
                                  ? 'bg-rose-500/20 border-rose-400/50 text-rose-600 dark:text-rose-300'
                                  : 'bg-white/60 hover:bg-white/85 dark:bg-white/10 dark:hover:bg-white/20 border-white/75 dark:border-white/20 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-600 dark:text-slate-300">
                  {visibleMaps.length > 0
                    ? 'You have played all available maps in your feed right now.'
                    : 'Play or like a few maps to unlock personalized picks here.'}
                </div>
              )}
            </section>
          );
        })()}

        {/* Top Daily AI-Generated Cloud Map Spotlight */}
        {(todayDaily || dailyLoading) && (
          <section className="rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 p-4 sm:p-5 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl backdrop-blur-xl bg-amber-500/20 border border-amber-300/45 text-amber-700 dark:text-amber-300">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    Daily Cloud Map
                  </div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight">
                    {todayDaily ? todayDaily.title : 'Loading Today Daily Level...'}
                  </h2>
                </div>
              </div>

              {dailyHistory.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setShowDailyArchive((v) => !v);
                  }}
                  className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/40 hover:bg-white/60 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/20 text-xs font-bold text-slate-800 dark:text-slate-100 transition cursor-pointer"
                >
                  {showDailyArchive ? 'Hide Past Daily Maps' : `Past Daily Maps (${dailyHistory.length - 1})`}
                </button>
              )}
            </div>

            {todayDaily ? (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div
                  onClick={() => {
                    sounds.playClick();
                    onPlayMap(todayDaily.map);
                  }}
                  className="md:col-span-4 cursor-pointer group"
                >
                  <MapThumbnail
                    map={todayDaily.map}
                    className="w-full h-36 rounded-2xl border border-white/60 dark:border-white/20 shadow-md group-hover:scale-[1.01] transition"
                  />
                </div>
                <div className="md:col-span-8 flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full backdrop-blur-md bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/20 text-[11px] font-bold text-slate-800 dark:text-white">
                      Date: {todayDaily.dayKey}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full backdrop-blur-md bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/20 text-[11px] font-bold text-slate-800 dark:text-white">
                      Theme: {todayDaily.map.theme}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full backdrop-blur-md bg-amber-500/20 border border-amber-300/45 text-[11px] font-black text-amber-800 dark:text-amber-200">
                      {todayDaily.map.difficulty}
                    </span>
                    {todayDaily.meta.mechanicName && (
                      <span className="px-2.5 py-0.5 rounded-full backdrop-blur-md bg-indigo-500/15 border border-indigo-300/45 text-[11px] font-bold text-indigo-800 dark:text-indigo-200">
                        Mechanic: {todayDaily.meta.mechanicName}
                      </span>
                    )}
                  </div>

                  {todayDaily.meta.twist && (
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Twist: {todayDaily.meta.twist}
                    </div>
                  )}

                  {todayDaily.meta.aiVerification && (
                    <div className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-[#c85a00] bg-[#ffe0b8] dark:bg-[#3d1804] px-3 py-2 text-[11px] font-bold text-[#291002] dark:text-[#ffe6cc]">
                      {todayDaily.meta.aiVerification.beatable ? (
                        <CheckCircle2 className="w-4 h-4 text-[#b44c00] dark:text-[#ff9429] shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-[#b44c00] dark:text-[#ff9429] shrink-0" />
                      )}
                      <span className="font-black">
                        {todayDaily.meta.aiVerification.beatable
                          ? `Cubio.AI Verified (${todayDaily.meta.aiVerification.cubioCount} Cubios)`
                          : `Cubio.AI Tested (${todayDaily.meta.aiVerification.cubioCount} Cubios)`}
                      </span>
                      <span className="opacity-90">
                        {todayDaily.meta.aiVerification.beatable
                          ? `${todayDaily.meta.aiVerification.winnersCount}/${todayDaily.meta.aiVerification.cubioCount} cleared on Gen ${todayDaily.meta.aiVerification.generationsRun}${
                              todayDaily.meta.aiVerification.fastestClearMs
                                ? ` (${(todayDaily.meta.aiVerification.fastestClearMs / 1000).toFixed(1)}s)`
                                : ''
                            }`
                          : `Best ${todayDaily.meta.aiVerification.bestProgressPct}% after ${todayDaily.meta.aiVerification.generationsRun} gens`}
                      </span>
                    </div>
                  )}

                  {dailyVerifyError && (
                    <div className="text-[11px] font-bold text-[#b44c00] dark:text-[#ffb36b]">
                      {dailyVerifyError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onPlayMap(todayDaily.map);
                      }}
                      className="px-5 py-2.5 rounded-2xl bg-[#ff851b] hover:bg-[#ff9429] border-2 border-[#291002] dark:border-[#ffd2a3] outline outline-2 outline-offset-2 outline-[#ff851b] text-[#291002] font-black text-xs flex items-center gap-2 shadow-sm transition cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Play {todayDaily.title}</span>
                    </button>

                    <button
                      type="button"
                      disabled={dailyVerifying}
                      onClick={async () => {
                        sounds.playClick();
                        setDailyVerifying(true);
                        setDailyVerifyError('');
                        try {
                          const res = await verifyTodayDailyMapWithAi();
                          setTodayDaily((prev) =>
                            prev && prev.dayKey === res.dayKey
                              ? {
                                  ...prev,
                                  meta: { ...prev.meta, aiVerification: res.aiVerification },
                                }
                              : prev
                          );
                          setDailyHistory((prev) =>
                            prev.map((entry) =>
                              entry.dayKey === res.dayKey
                                ? {
                                    ...entry,
                                    meta: { ...entry.meta, aiVerification: res.aiVerification },
                                  }
                                : entry
                            )
                          );
                        } catch {
                          setDailyVerifyError('Could not run 20-Cubio test right now.');
                        } finally {
                          setDailyVerifying(false);
                        }
                      }}
                      className="px-4 py-2.5 rounded-2xl bg-[#ff9b3d] hover:bg-[#ffad5c] dark:bg-[#a84400] dark:hover:bg-[#c85200] border-2 border-[#291002] dark:border-[#ffd2a3] outline outline-2 outline-offset-1 outline-[#c85a00] dark:outline-[#ff851b] text-[#291002] dark:text-[#fff3e6] font-black text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                    >
                      {dailyVerifying ? (
                        <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Cpu className="w-3.5 h-3.5" />
                      )}
                      <span>{dailyVerifying ? 'Testing 20 Cubios...' : 'Re-test (20 Cubios)'}</span>
                    </button>

                    <span className="px-3 py-2 rounded-xl backdrop-blur-md bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/15 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      Plays: {todayDaily.map.playCount || 0} / Clears: {todayDaily.map.clearCount || 0}
                    </span>

                    {todayDaily.map.worldRecordTimeMs && todayDaily.map.worldRecordTimeMs > 0 && (
                      <span className="px-3 py-2 rounded-xl backdrop-blur-md bg-amber-500/15 border border-amber-400/45 text-[11px] font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5" />
                        WR: {formatRecordTimeMs(todayDaily.map.worldRecordTimeMs)} ({todayDaily.map.worldRecordHolderName || 'Player'})
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-6 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <RotateCw className="w-4 h-4 animate-spin" />
                <span>Preparing and testing today&apos;s cloud daily map with 20 Cubio.AI bots...</span>
              </div>
            )}

            {showDailyArchive && dailyHistory.length > 1 && (
              <div className="mt-4 pt-3 border-t border-white/50 dark:border-white/15 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {dailyHistory
                  .filter((entry) => entry.dayKey !== todayDaily?.dayKey)
                  .map((entry) => (
                    <button
                      key={entry.dayKey}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onPlayMap(entry.map);
                      }}
                      className="text-left p-3 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/10 dark:hover:bg-white/15 border border-white/60 dark:border-white/20 transition cursor-pointer flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {entry.meta.title}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full backdrop-blur-md bg-white/45 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                          {entry.meta.theme}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        {entry.meta.mechanicName}
                      </span>
                      {entry.meta.aiVerification && (
                        <span className="text-[10px] font-black text-[#a84400] dark:text-[#ffa954] flex items-center gap-1 pt-0.5">
                          <Cpu className="w-3 h-3 shrink-0" />
                          <span>
                            {entry.meta.aiVerification.beatable
                              ? `AI Beatable (${entry.meta.aiVerification.winnersCount}/${entry.meta.aiVerification.cubioCount})`
                              : `AI Best ${entry.meta.aiVerification.bestProgressPct}% (${entry.meta.aiVerification.cubioCount} Cubios)`}
                          </span>
                        </span>
                      )}
                    </button>
                  ))}
              </div>
            )}
          </section>
        )}

        {/* Scope Tabs + Human/AI Creator Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/70 dark:border-white/15">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                sounds.playClick();
                setScopeFilter('all');
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer ${
                scopeFilter === 'all'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 border border-white dark:border-white/20'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>All Published Maps ({visibleMaps.length})</span>
            </button>

            <button
              onClick={() => {
                sounds.playClick();
                setScopeFilter('mine');
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer ${
                scopeFilter === 'mine'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 border border-white dark:border-white/20'
              }`}
            >
              <User className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300" />
              <span>My Created Maps ({myMapsCount})</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 backdrop-blur-xl bg-white/60 dark:bg-white/10 border border-white dark:border-white/20 rounded-2xl p-1 shadow-sm">
            <button
              onClick={() => {
                sounds.playClick();
                setOriginFilter('all');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                originFilter === 'all'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All ({scopedMaps.length})
            </button>
            <button
              onClick={() => {
                sounds.playClick();
                setOriginFilter('human');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                originFilter === 'human'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Human Made ({humanMapsCount})</span>
            </button>
            <button
              onClick={() => {
                sounds.playClick();
                setOriginFilter('ai');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                originFilter === 'ai'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>AI Made ({aiMapsCount})</span>
            </button>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
          <div className="sm:col-span-2 lg:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by map name, creator, or ID..."
              className="w-full bg-white/75 dark:bg-slate-900/60 border border-white dark:border-white/20 rounded-xl pl-9 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition shadow-sm"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              value={themeFilter}
              onChange={(e) => setThemeFilter(e.target.value)}
              className="w-full bg-white/75 dark:bg-slate-900/75 border border-white dark:border-white/20 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
            >
              <option value="All">All Themes</option>
              {THEMES_LIST.map((t) => (
                <option key={t.name} value={t.name}>
                  Theme: {t.name}
                </option>
              ))}
              <option value="Custom">Theme: Custom Themes</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={gameModeFilter}
              onChange={(e) => setGameModeFilter(e.target.value as 'All' | MapGameMode)}
              className="w-full bg-white/75 dark:bg-slate-900/75 border border-white dark:border-white/20 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
            >
              <option value="All">All Game Modes</option>
              <option value="classic">Mode: Classic Flag</option>
              <option value="coin_hunt">Mode: Find All Coins</option>
              <option value="speed_trial">Mode: Speed Trial</option>
              <option value="hardcore">Mode: One-Life Hardcore</option>
              <option value="low_gravity">Mode: Low Gravity</option>
            </select>
          </div>

          <div className="lg:col-span-1">
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="w-full bg-white/75 dark:bg-slate-900/75 border border-white dark:border-white/20 rounded-xl px-2.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
            >
              <option value="All">All Diff.</option>
              <option value="Easy">Easy</option>
              <option value="Normal">Normal</option>
              <option value="Hard">Hard</option>
              <option value="Insane">Insane</option>
            </select>
          </div>

          <div className="lg:col-span-1">
            <select
              value={timeFilter}
              onChange={(e) =>
                setTimeFilter(e.target.value as 'all' | 'today' | 'week' | 'month')
              }
              className="w-full bg-white/75 dark:bg-slate-900/75 border border-white dark:border-white/20 rounded-xl px-2.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
            >
              <option value="all">Any Time</option>
              <option value="today">Today (24h)</option>
              <option value="week">Past 7d</option>
              <option value="month">Past 30d</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as
                    | 'newest'
                    | 'oldest'
                    | 'plays'
                    | 'likes'
                    | 'ai_first'
                    | 'human_first'
                    | 'theme'
                )
              }
              className="w-full bg-white/75 dark:bg-slate-900/75 border border-white dark:border-white/20 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="oldest">Sort: Oldest First</option>
              <option value="plays">Sort: Most Played</option>
              <option value="likes">Sort: Most Liked</option>
              <option value="ai_first">Sort: AI Made First</option>
              <option value="human_first">Sort: Human Made First</option>
              <option value="theme">Sort: By Theme (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Quick Theme Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              sounds.playClick();
              setThemeFilter('All');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              themeFilter === 'All'
                ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-slate-900 shadow-sm'
                : 'bg-white/65 dark:bg-white/10 border-white dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/20'
            }`}
          >
            All Themes ({scopedMaps.length})
          </button>
          {THEMES_LIST.map((t) => {
            const count = scopedMaps.filter((m) => m.theme === t.name).length;
            const active = themeFilter === t.name;
            return (
              <button
                key={t.name}
                onClick={() => {
                  sounds.playClick();
                  setThemeFilter(t.name);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-white/20 border-indigo-400 text-slate-900 dark:text-white shadow-sm'
                    : 'bg-white/65 dark:bg-white/10 border-white dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/20'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: t.dot }}
                />
                <span>{t.name}</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">({count})</span>
              </button>
            );
          })}
          <button
            onClick={() => {
              sounds.playClick();
              setThemeFilter('Custom');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
              themeFilter === 'Custom'
                ? 'bg-violet-600 border-violet-600 text-white shadow-sm'
                : 'bg-white/65 dark:bg-white/10 border-white dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/20'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-gradient-to-tr from-violet-500 to-cyan-400" />
            <span>Custom Themes</span>
            <span className="text-[10px] opacity-80">
              ({scopedMaps.filter(isCustomMapTheme).length})
            </span>
          </button>
        </div>

        {/* Cloud / Quota Notice */}
        {cloudError && (
          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-amber-500/15 border border-amber-400/50 text-amber-900 dark:text-amber-200 text-xs font-semibold flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
              <span>{cloudError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                loadMaps(true);
              }}
              className="px-3 py-1 rounded-xl backdrop-blur-md bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/20 text-slate-800 dark:text-white font-bold transition cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Results Counter */}
        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-white/70 dark:border-white/15">
          <span>
            Showing <strong className="text-slate-900 dark:text-white">{filteredMaps.length}</strong> maps
            {scopeFilter === 'mine' ? ' created by you' : ''}
          </span>
          <span className="text-slate-500 dark:text-slate-400">Live plays and clears</span>
        </div>

        {/* Maps Grid */}
        {loading ? (
          <div className="py-24 text-center text-slate-600 dark:text-slate-300 text-sm">
            <RotateCw className="w-8 h-8 mx-auto animate-spin mb-3 text-indigo-600 dark:text-indigo-300" />
            Loading community maps from cloud...
          </div>
        ) : filteredMaps.length === 0 ? (
          <div className="py-20 text-center text-slate-600 dark:text-slate-300 text-sm backdrop-blur-2xl bg-white/60 dark:bg-white/[0.08] rounded-3xl border border-white dark:border-white/20 flex flex-col items-center gap-3 shadow-xl">
            <div className="w-12 h-12 rounded-full bg-indigo-500/15 flex items-center justify-center text-indigo-600 dark:text-indigo-300 text-xl font-bold">
              ?
            </div>
            <div>
              {scopeFilter === 'mine'
                ? "You haven't created or published any maps yet. Open the Map Editor to build and beat your first course!"
                : 'No maps found matching your filters.'}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMaps.map((mapItem) => {
              const isMine = isUserMap(mapItem);
              const isMenuOpen =
                openCardMenu?.type === 'map' && openCardMenu.item.id === mapItem.id;
              const clearPercent =
                mapItem.playCount && mapItem.playCount > 0
                  ? Math.round(((mapItem.clearCount || 0) / mapItem.playCount) * 100)
                  : 0;

              return (
                <div
                  key={mapItem.id}
                  onClick={() => {
                    sounds.playClick();
                    onPlayMap(mapItem);
                  }}
                  onContextMenu={(e) =>
                    handleOpenCardMenuFromContext(e, { type: 'map', item: mapItem })
                  }
                  className={`backdrop-blur-2xl border rounded-3xl p-5 flex flex-col justify-between transition group hover:shadow-2xl cursor-pointer relative overflow-hidden ${
                    isMine
                      ? 'border-indigo-400/70 bg-white/75 dark:bg-white/[0.12] shadow-lg'
                      : 'border-white/85 dark:border-white/20 bg-white/60 hover:bg-white/85 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] shadow-md'
                  }`}
                >
                  <div>
                    <MapThumbnail
                      map={mapItem}
                      className="w-full h-36 rounded-2xl mb-3.5"
                    />
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h3 className="font-black text-base text-slate-900 dark:text-white group-hover:text-indigo-700 dark:group-hover:text-indigo-300 transition line-clamp-1">
                            {mapItem.title}
                          </h3>
                          {mapItem.isAiGenerated && (
                            <span className="px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-400/40 text-violet-700 dark:text-violet-300 text-[10px] font-black tracking-wider uppercase shrink-0 flex items-center gap-1">
                              <Sparkles className="w-2.5 h-2.5" />
                              AI
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-400/35 shrink-0">
                        {mapItem.id}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mb-4">
                      {mapItem.description || 'A platformer challenge crafted in CubioWorkshop.'}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 mb-4">
                      {isMine && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-400/50 text-[11px] font-extrabold flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-300" />
                          YOUR MAP
                        </span>
                      )}
                      {(Boolean(mapItem.remixedFrom) || (descendantCountByMapId.get(mapItem.id) || 0) > 0) && (() => {
                        const branchCount = descendantCountByMapId.get(mapItem.id) || 0;
                        return (
                          <button
                            type="button"
                            onClick={(e) => handleOpenRemixTree(e, mapItem)}
                            title={
                              mapItem.remixedFrom
                                ? `Remixed from ${mapItem.remixedFrom.title} — click to open full Remix Tree`
                                : 'Click to view Remix Tree branches from this map'
                            }
                            className="flex items-center gap-1 px-2.5 py-0.5 rounded-full backdrop-blur-md bg-amber-500/20 hover:bg-amber-500/35 text-amber-800 dark:text-amber-200 border border-amber-400/50 text-[11px] font-black transition cursor-pointer"
                          >
                            <GitFork className="w-3 h-3" />
                            <span>
                              Remix Tree{branchCount > 0 ? ` (${branchCount})` : ''}
                            </span>
                          </button>
                        );
                      })()}
                      <span className="px-2 py-0.5 rounded-full bg-white/85 dark:bg-white/10 border border-slate-200 dark:border-white/15 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        {mapItem.difficulty}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/85 dark:bg-white/10 border border-slate-200 dark:border-white/15 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        {mapItem.customTheme && (
                          <span
                            className="w-2 h-2 rounded-full inline-block shrink-0"
                            style={{ backgroundColor: mapItem.customTheme.accentColor }}
                          />
                        )}
                        <span>
                          {mapItem.theme}
                          {(mapItem.themeZones?.length || 0) > 0
                            ? ` + ${mapItem.themeZones!.length}`
                            : ''}
                        </span>
                      </span>
                      {(mapItem.gameMode === 'coin_hunt' ||
                        (!mapItem.gameMode && mapItem.elements?.some((el) => el.type === 'coinvault'))) && (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-400/40 text-[11px] font-bold">
                          <Lock className="w-3 h-3" />
                          Coin Vault
                        </span>
                      )}
                      {mapItem.gameMode === 'speed_trial' && (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-400/40 text-[11px] font-bold">
                          <Timer className="w-3 h-3" />
                          Speed Trial ({mapItem.timeLimitSec || 45}s)
                        </span>
                      )}
                      {mapItem.gameMode === 'hardcore' && (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-400/40 text-[11px] font-bold">
                          <Flame className="w-3 h-3" />
                          One-Life
                        </span>
                      )}
                      {mapItem.gameMode === 'low_gravity' && (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-800 dark:text-violet-200 border border-violet-400/40 text-[11px] font-bold">
                          <Orbit className="w-3 h-3" />
                          Low Gravity
                        </span>
                      )}
                      <span
                        className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/85 dark:bg-white/10 border border-slate-200 dark:border-white/15 text-[11px] font-medium text-slate-600 dark:text-slate-300"
                        title={mapItem.createdAt ? new Date(mapItem.createdAt).toLocaleString() : undefined}
                      >
                        <Clock className="w-3 h-3" />
                        {formatMapDate(mapItem.createdAt)}
                      </span>
                      {mapItem.verified ? (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-400/40 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          Verified
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-400/40 text-[11px] font-semibold">
                          Draft / Unverified
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    {mapItem.verified && (
                      <div className="mb-3 space-y-1.5">
                        {mapItem.worldRecordTimeMs && mapItem.worldRecordTimeMs > 0 ? (
                          <div className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-amber-500/15 border border-amber-400/45 flex items-center justify-between gap-2 text-[11px]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Trophy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                              <span className="font-bold text-amber-900 dark:text-amber-200 shrink-0">
                                WR
                              </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    sounds.playClick();
                                    setSelectedProfile({
                                      id: mapItem.worldRecordHolderId || '',
                                      name: mapItem.worldRecordHolderName || 'Player',
                                    });
                                  }}
                                  className="truncate font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white underline decoration-dotted cursor-pointer"
                                  title={`View ${mapItem.worldRecordHolderName || 'Player'}'s profile`}
                                >
                                  {mapItem.worldRecordHolderName || 'Player'}
                                </button>
                                {isOfficialCubioUser(
                                  mapItem.worldRecordHolderName,
                                  mapItem.worldRecordHolderId
                                ) && <OfficialTag size="xs" />}
                                {isBtUser(
                                  mapItem.worldRecordHolderName,
                                  mapItem.worldRecordHolderId
                                ) && <BtTag size="xs" />}
                              </div>
                            <span className="font-mono font-black text-amber-800 dark:text-amber-200 tabular-nums shrink-0">
                              {formatRecordTimeMs(mapItem.worldRecordTimeMs)}
                            </span>
                          </div>
                        ) : (
                          <div className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/45 dark:bg-white/[0.05] border border-white/75 dark:border-white/15 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="flex items-center gap-1.5 font-semibold">
                              <Trophy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>World Record</span>
                            </span>
                            <span className="font-bold">Unclaimed</span>
                          </div>
                        )}
                        {mapItem.petWorldRecordTimeMs && mapItem.petWorldRecordTimeMs > 0 && (
                          <div className="px-3 py-1 rounded-xl backdrop-blur-md bg-pink-500/15 border border-pink-400/40 flex items-center justify-between gap-2 text-[11px]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Sparkles className="w-3 h-3 text-pink-600 dark:text-pink-300 shrink-0" />
                              <span className="font-bold text-pink-900 dark:text-pink-200 shrink-0">
                                Pet WR
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  sounds.playClick();
                                  setSelectedProfile({
                                    id: mapItem.petWorldRecordHolderId || '',
                                    name: mapItem.petWorldRecordHolderName || 'Player',
                                  });
                                }}
                                className="truncate font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white underline decoration-dotted cursor-pointer"
                                title={
                                  mapItem.petWorldRecordPetsLabel
                                    ? `${mapItem.petWorldRecordHolderName || 'Player'} with ${mapItem.petWorldRecordPetsLabel}`
                                    : `View ${mapItem.petWorldRecordHolderName || 'Player'}'s profile`
                                }
                              >
                                {mapItem.petWorldRecordHolderName || 'Player'}
                              </button>
                              {isBtUser(
                                mapItem.petWorldRecordHolderName,
                                mapItem.petWorldRecordHolderId
                              ) && <BtTag size="xs" />}
                            </div>
                            <span className="font-mono font-black text-pink-800 dark:text-pink-200 tabular-nums shrink-0">
                              {formatRecordTimeMs(mapItem.petWorldRecordTimeMs)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 pt-3 border-t border-slate-200/70 dark:border-white/15 mb-3">
                      <div className="min-w-0 pr-2">
                        {(() => {
                          const authorList = getMapAuthorList(mapItem);
                          const hasCoAuthors = authorList.length > 1;
                          const hasOfficialCubio = authorList.some((a) =>
                            isOfficialCubioUser(a.name, a.id)
                          );
                          const hasBtUser = authorList.some((a) => isBtUser(a.name, a.id));
                          if (hasCoAuthors) {
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  sounds.playClick();
                                  setSelectedProfile({
                                    id: mapItem.authorId || '',
                                    name: mapItem.authorName,
                                  });
                                }}
                                className={`font-semibold flex items-center gap-1 cursor-pointer transition text-left ${
                                  isMine
                                    ? 'text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-indigo-200'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                }`}
                                title={`Made by ${formatMapAuthors(mapItem)}`}
                              >
                                <User className="w-3 h-3 shrink-0" />
                                <span className="truncate">Made by {formatMapAuthors(mapItem)}</span>
                                {hasOfficialCubio && <OfficialTag size="xs" />}
                                {hasBtUser && <BtTag size="xs" />}
                              </button>
                            );
                          }
                          return isMine ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                sounds.playClick();
                                setSelectedProfile({ id: myCreatorId, name: avatar.name });
                              }}
                              className="text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-indigo-200 font-semibold flex items-center gap-1 cursor-pointer transition"
                              title="View your profile"
                            >
                              <User className="w-3 h-3" />
                              <span>Created by You ({avatar.name})</span>
                              {isOfficialCubioUser(avatar.name, myCreatorId) && (
                                <OfficialTag size="xs" />
                              )}
                              {isBtUser(avatar.name, myCreatorId) && (
                                <BtTag size="xs" />
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                sounds.playClick();
                                setSelectedProfile({
                                  id: mapItem.authorId || '',
                                  name: mapItem.authorName,
                                });
                              }}
                              className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 cursor-pointer transition"
                              title={`View ${mapItem.authorName || 'creator'}'s public profile`}
                            >
                              <User className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                              <span>By {mapItem.authorName || 'Community Creator'}</span>
                              {isOfficialCubioUser(mapItem.authorName, mapItem.authorId) && (
                                <OfficialTag size="xs" />
                              )}
                              {isBtUser(mapItem.authorName, mapItem.authorId) && (
                                <BtTag size="xs" />
                              )}
                            </button>
                          );
                        })()}
                      </div>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span title="Actual plays">Plays: {mapItem.playCount || 0}</span>
                        <span title="Actual clears">
                          Clears: {mapItem.clearCount || 0}
                          {mapItem.playCount && mapItem.playCount > 0 ? ` (${clearPercent}%)` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          sounds.playClick();
                          onPlayMap(mapItem);
                        }}
                        className="flex-1 py-2.5 px-4 rounded-xl backdrop-blur-xl bg-indigo-600/85 hover:bg-indigo-500/95 border border-indigo-400/40 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition duration-150 shadow-sm cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Play Challenge</span>
                      </button>

                      {isMine && onEditMap && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            sounds.playClick();
                            onEditMap(mapItem);
                          }}
                          title="Open in Map Editor"
                          className="py-2.5 px-3.5 rounded-xl backdrop-blur-xl bg-white/70 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-amber-300 border border-white/85 dark:border-white/20 text-xs font-bold flex items-center gap-1.5 transition duration-150 shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      )}

                      <button
                        type="button"
                        data-explore-menu-trigger="true"
                        aria-label="More map options"
                        aria-haspopup="menu"
                        aria-expanded={isMenuOpen}
                        onClick={(e) =>
                          handleOpenCardMenuFromButton(e, { type: 'map', item: mapItem })
                        }
                        title="More options (or right-click card)"
                        className={`p-2.5 rounded-xl backdrop-blur-xl border transition duration-150 shadow-sm cursor-pointer shrink-0 ${
                          isMenuOpen
                            ? 'bg-indigo-600/85 border-indigo-300/60 text-white'
                            : 'bg-white/70 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 border-white/85 dark:border-white/20'
                        }`}
                      >
                        <Menu className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
          </>
        )}

        {/* Bottom Mascot Spotlight: Cubio */}
        <section
          aria-label="Cubio Official Mascot"
          className="mt-8 p-6 rounded-3xl backdrop-blur-2xl bg-white/50 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-5"
        >
          <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left min-w-0">
            <div className="p-3.5 rounded-3xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/85 dark:border-white/20 shadow-sm shrink-0">
              <DancingAvatar
                avatar={cubioAvatar}
                size={54}
                rank={1}
                showMusicNotes={true}
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Cubio
                </h2>
                <OfficialTag size="sm" />
                <span className="px-2.5 py-0.5 rounded-full backdrop-blur-md bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/15 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  Built off of the CubioWorkshop Platform
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed max-w-2xl">
                {CUBIO_DESCRIPTION}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              if (onOpenCubio) {
                onOpenCubio();
              } else {
                window.history.pushState(null, '', '/cubio');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }
            }}
            className="px-5 py-3 rounded-2xl backdrop-blur-xl bg-sky-600/85 hover:bg-sky-500 border border-sky-300/60 text-white text-xs font-black flex items-center gap-2 shadow-md transition cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Compass className="w-4 h-4" />
            <span>Visit /cubio</span>
          </button>
        </section>
      </div>

      {/* Full-Screen Delete Map Confirmation Menu */}
      {mapToDelete && (
        <FullScreenGlassShell
          title="Delete Map"
          subtitle="Permanent removal confirmation"
          icon={<Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-300" />}
          onBack={() => setMapToDelete(null)}
          backLabel="Cancel"
          maxWidthClass="max-w-lg"
        >
          <div className="p-8 rounded-3xl backdrop-blur-2xl bg-white/65 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 shadow-2xl text-center flex flex-col items-center space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center border border-rose-300 dark:border-rose-400/40">
              <Trash2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white">Delete This Map?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete <strong className="text-slate-900 dark:text-white">"{mapToDelete.title}"</strong>? This will remove it from Explore and delete it from cloud storage.
            </p>
            <div className="flex gap-3 w-full pt-2">
              <button
                onClick={() => setMapToDelete(null)}
                className="flex-1 py-3 rounded-2xl bg-white/85 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-slate-200 dark:border-white/20 text-slate-700 dark:text-white font-bold text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={isDeleting}
                className="flex-1 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs transition shadow-md cursor-pointer"
              >
                {isDeleting ? 'Deleting...' : 'Delete Map'}
              </button>
            </div>
          </div>
        </FullScreenGlassShell>
      )}

      {/* Full-Screen Delete World Confirmation Menu */}
      {worldToDelete && (
        <FullScreenGlassShell
          title="Delete World"
          subtitle="Permanent removal confirmation"
          icon={<Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-300" />}
          onBack={() => setWorldToDelete(null)}
          backLabel="Cancel"
          maxWidthClass="max-w-lg"
        >
          <div className="p-8 rounded-3xl backdrop-blur-2xl bg-white/65 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 shadow-2xl text-center flex flex-col items-center space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center border border-rose-300 dark:border-rose-400/40">
              <Trash2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white">Delete This World?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete <strong className="text-slate-900 dark:text-white">"{worldToDelete.title}"</strong>? This will remove it from Explore Worlds.
            </p>
            <div className="flex gap-3 w-full pt-2">
              <button
                onClick={() => setWorldToDelete(null)}
                className="flex-1 py-3 rounded-2xl bg-white/85 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-slate-200 dark:border-white/20 text-slate-700 dark:text-white font-bold text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteWorld}
                disabled={isDeleting}
                className="flex-1 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs transition shadow-md cursor-pointer"
              >
                {isDeleting ? 'Deleting...' : 'Delete World'}
              </button>
            </div>
          </div>
        </FullScreenGlassShell>
      )}

      {/* Full-Screen Player Profile */}
      {selectedProfile && (
        <ProfileModal
          targetProfileId={selectedProfile.id}
          targetAuthorName={selectedProfile.name}
          currentAvatar={avatar}
          onUpdateAvatar={onUpdateAvatar}
          onClose={() => setSelectedProfile(null)}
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
        />
      )}

      {/* Full-Screen Blurred Glass Remix Tree Modal */}
      {remixTreeTarget && (
        <RemixTreeModal
          targetMap={remixTreeTarget}
          allMaps={maps}
          onPlayMap={onPlayMap}
          onRemixMap={onRemixMap}
          onClose={() => setRemixTreeTarget(null)}
        />
      )}

      {/* Floating Blurred Glass 3-Line / Right-Click Card Menu */}
      {openCardMenu && (() => {
        const isMapMenu = openCardMenu.type === 'map';
        const isMineItem = isMapMenu
          ? isUserMap(openCardMenu.item)
          : isUserWorld(openCardMenu.item);
        const isLikedItem = isMapMenu
          ? hasLikedMap(openCardMenu.item.id)
          : hasLikedWorld(openCardMenu.item.id);
        const liveLikesCount = isMapMenu
          ? (maps.find((m) => m.id === openCardMenu.item.id)?.likesCount ??
            openCardMenu.item.likesCount ??
            0)
          : (worlds.find((w) => w.id === openCardMenu.item.id)?.likesCount ??
            openCardMenu.item.likesCount ??
            0);
        const isCopiedItem = copiedId === openCardMenu.item.id;

        return (
          <div
            ref={cardMenuRef}
            role="menu"
            style={{ left: openCardMenu.x, top: openCardMenu.y }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className="fixed z-[60] w-[216px] p-1.5 rounded-2xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/75 border border-white/85 dark:border-white/20 shadow-2xl text-slate-800 dark:text-slate-100 select-none"
          >
            <div className="px-2.5 py-1.5 mb-1 border-b border-slate-300/40 dark:border-white/10 text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              {openCardMenu.item.title}
            </div>

            <button
              type="button"
              role="menuitem"
              onClick={(e) => {
                if (isMapMenu) {
                  handleLike(e, openCardMenu.item.id);
                } else {
                  handleLikeWorld(e, openCardMenu.item.id);
                }
                setOpenCardMenu(null);
              }}
              className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 hover:bg-white/75 dark:hover:bg-white/15 transition duration-150 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Heart
                  className={`w-3.5 h-3.5 ${
                    isLikedItem ? 'text-rose-500 fill-current' : 'text-slate-600 dark:text-slate-300'
                  }`}
                />
                <span>{isLikedItem ? 'Liked' : 'Like'}</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {liveLikesCount}
              </span>
            </button>

            {isMapMenu && (() => {
              const fav = isFeedFavoriteMap(openCardMenu.item.id);
              const followed = isFollowingCreator(openCardMenu.item.authorId, openCardMenu.item.authorName);
              return (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={(e) => {
                      e.stopPropagation();
                      sounds.playCoin();
                      toggleFeedFavoriteMap(openCardMenu.item);
                      setOpenCardMenu(null);
                    }}
                    className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 hover:bg-white/75 dark:hover:bg-white/15 transition duration-150 cursor-pointer"
                  >
                    <Bookmark
                      className={`w-3.5 h-3.5 ${
                        fav ? 'text-amber-500 fill-current' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    />
                    <span>{fav ? 'Favorited' : 'Favorite Map'}</span>
                  </button>
                  {!isMineItem && openCardMenu.item.authorName && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={(e) => {
                        e.stopPropagation();
                        sounds.playClick();
                        toggleFollowCreator(openCardMenu.item.authorId, openCardMenu.item.authorName);
                        setOpenCardMenu(null);
                      }}
                      className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 hover:bg-white/75 dark:hover:bg-white/15 transition duration-150 cursor-pointer"
                    >
                      {followed ? (
                        <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <UserPlus className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                      )}
                      <span>
                        {followed ? `Following ${openCardMenu.item.authorName}` : `Follow ${openCardMenu.item.authorName}`}
                      </span>
                    </button>
                  )}
                </>
              );
            })()}

            {isMapMenu && onRemixMap && (
              <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation();
                  sounds.playClick();
                  const target = openCardMenu.item;
                  setOpenCardMenu(null);
                  onRemixMap(target);
                }}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 hover:bg-white/75 dark:hover:bg-white/15 transition duration-150 cursor-pointer"
              >
                <GitFork className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                <span>Remix</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={(e) => {
                if (isMapMenu) {
                  handleCopyLink(e, openCardMenu.item.id);
                } else {
                  handleCopyWorldLink(e, openCardMenu.item.id);
                }
                setOpenCardMenu(null);
              }}
              className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 hover:bg-white/75 dark:hover:bg-white/15 transition duration-150 cursor-pointer"
            >
              {isCopiedItem ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
              ) : (
                <Share2 className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
              )}
              <span>{isCopiedItem ? 'Link Copied' : 'Share Link'}</span>
            </button>

            {isMapMenu && isMineItem && (
              <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation();
                  sounds.playCoin();
                  const target = openCardMenu.item;
                  setOpenCardMenu(null);
                  exportMapToCagFile(target);
                }}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 hover:bg-white/75 dark:hover:bg-white/15 transition duration-150 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                <span>Download .cag</span>
              </button>
            )}

            {isMineItem && (
              <div className="mt-1 pt-1 border-t border-slate-300/40 dark:border-white/10">
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    if (isMapMenu) {
                      handleDeleteMap(e, openCardMenu.item);
                    } else {
                      handleDeleteWorld(e, openCardMenu.item);
                    }
                    setOpenCardMenu(null);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-300 flex items-center gap-2 hover:bg-rose-500/15 transition duration-150 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isMapMenu ? 'Delete Map' : 'Delete World'}</span>
                </button>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
};
