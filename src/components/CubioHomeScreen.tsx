import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { SquareSoccerBallIcon } from './SquareSoccerBallIcon';
import {
  Play,
  Compass,
  PawPrint,
  Settings,
  User,
  Users,
  Gift,
  Coins,
  Pickaxe,
  Sparkles,
  Trophy,
  Flag,
  X,
  ArrowRight,
  Snowflake,
  Music,
  Plus,
  Layers,
  Shuffle,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  Pin,
  PinOff,
  MessageSquare,
  Store,
  Wifi,
  WifiOff,
  Cloud,
  Swords,
  Download,
  HelpCircle,
  ArrowLeft,
  Check,
  Rocket,
  Film,
  Gamepad2,
  Star,
  Calendar,
  Bot,
  FlaskConical,
  Sliders,
  Package,
  Blocks,
  BookOpen,
  Palette,
  Infinity as InfinityIcon,
  Target,
  Flame,
  Award,
  Bookmark,
  ExternalLink,
  Globe,
  Puzzle,
  Server,
  Eye,
  EyeOff,
  Shield,
  Lock,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  MoreHorizontal,
  RotateCcw,
} from 'lucide-react';
import { AvatarConfig, GameMap, GameWorld } from '../types';
import {
  GlobalSeasonalBackdrop,
  getThemeHeaderClass,
  useAppTheme,
} from '../services/appTheme';
import { DancingAvatar } from './DancingAvatar';
import { AvatarRenderer } from './AvatarRenderer';
import { AvatarCustomizer } from './AvatarCustomizer';
import { BtTag, OfficialTag } from './OfficialTag';
import { MapThumbnail } from './MapThumbnail';
import { SettingsModal } from './SettingsModal';
import { ProfileModal } from './ProfileModal';
import { AuthModal } from './AuthModal';
import { TutorialModal } from './TutorialModal';
import { markAchievementFlag } from '../services/achievementsService';
import { VersionLogModal } from './VersionLogModal';
import { PartyPickerModal } from './PartyPickerModal';
import { AddonHubModal } from './AddonHubModal';
import { CreatePickerModal } from './CreatePickerModal';
import { MapEditorChoiceModal } from './MapEditorChoiceModal';
import {
  fetchTodayDailyMap,
  fetchDailyMapHistory,
  type TodayDailyMapResponse,
  type DailyMapHistoryEntry,
} from '../services/dailyMapService';
import { PartyScope } from '../services/partyService';
import { useAdvancedPluginsEnabled } from '../services/pluginService';
import {
  formatDurationCompact,
  isMapKidSafe,
  useParentalControl,
} from '../services/parentalService';
import {
  applyHomeShortcutPreferences,
  moveHomeShortcutInOrder,
  resetHomeShortcutsPreferences,
  saveHomeShortcutsPreferences,
  toggleHomeShortcutPinned,
  toggleHomeShortcutVisibility,
  useHomeShortcutsPreferences,
} from '../services/homeShortcutsService';
import { isNativeApk, useIsMobileOrNative } from '../services/nativeApp';
import {
  CUBIO_DEFAULT_AVATAR,
  CUBIO_DESCRIPTION,
  ZUBIO_DEFAULT_AVATAR,
  fetchCubioAvatar,
  fetchCubioShowcase,
  fetchZubioAvatar,
  isBtUser,
  isOfficialCubioUser,
} from '../services/cubioService';
import {
  deleteMapFromEverywhere,
  fetchAllExploreMaps,
  fetchUserMaps,
  formatMapAuthors,
  formatRecordTimeMs,
  getCurrentUsername,
  getLocalMaps,
  getMapAuthorList,
  getMyCreatorId,
  getPendingPublishMapIds,
  isOnlineNow,
} from '../services/mapStorage';
import { DEFAULT_MAPS } from '../services/defaultMaps';
import {
  PAPERWHITE_TOTAL_LEVELS,
  getPaperWhiteLevels,
  getPaperWhiteProgress,
} from '../services/paperWhiteCampaign';
import {
  NEWWORLD_CHAPTERS,
  NEWWORLD_TOTAL_LEVELS,
  getNewWorldLevels,
  getNewWorldProgress,
} from '../services/newWorldCampaign';
import {
  RETRO_TOTAL_LEVELS,
  RETRO_WORLDS,
  getRetroLevels,
  getRetroProgress,
  getRetroStageCode,
} from '../services/retroCampaign';
import {
  ZUBIO_TOTAL_STAGES,
  getZubioProgress,
} from '../services/zubioCampaign';
import { CampaignCutsceneModal, CampaignCutsceneMode } from './CampaignCutsceneModal';
import { getPetWallet, subscribePetWallet } from '../services/petService';
import {
  PINNED_HOME_OPTIONS,
  setPinnedHomescreen,
  usePinnedHomescreen,
} from '../services/pinService';
import { subscribeChatUnreadState } from '../services/chatNotificationService';
import { hasCompletedCubiomas2026 } from '../services/cubiomasService';
import {
  getCubiofestStatus,
  syncCubiofestClaimsFromCloud,
} from '../services/cubiofestService';
import { CubiofestModal } from './CubiofestModal';
import { sounds } from '../services/sound';
import {
  FEED_CATEGORIES,
  FEED_UPDATED_EVENT,
  FeedCategory,
  isFeedFavoriteMap,
  rankMapsByFeedCategory,
  setMyFeedHidden,
  toggleFeedFavoriteMap,
  useMyFeedHidden,
} from '../services/myFeedService';
import { isInputCaptureActive } from '../services/controlsService';

interface CubioHomeScreenProps {
  avatar: AvatarConfig;
  onUpdateAvatar: (updated: AvatarConfig) => void;
  onStartEditor?: (mapToOpen?: GameMap | null) => void;
  onOpenWorkshop?: () => void;
  onOpenSurvive: () => void;
  onOpenExplore: () => void;
  onExploreWorlds?: () => void;
  onCreateWorld?: () => void;
  onPlayRandom?: () => void;
  onOpenLeaderboards?: () => void;
  onOpenPets: (tab?: 'storage' | 'eggs' | 'shop' | 'gifts') => void;
  onOpenMarket?: () => void;
  onOpenCubioProfile: () => void;
  onPlayMap: (map: GameMap) => void;
  onPlayWorld?: (world: GameWorld) => void;
  onOpenAddon?: (studio?: boolean) => void;
  onOpenPlugins?: (studio?: boolean) => void;
  onOpenWifiParty?: (scope?: PartyScope) => void;
  onOpenSplitScreen?: () => void;
  onOpenSoundEditor?: () => void;
  onOpenChat?: () => void;
  onOpenMashups?: () => void;
  onOpenCubiomas?: () => void;
  onOpenFeedback?: () => void;
  onOpenForums?: () => void;
  onOpenClubs?: () => void;
  onOpenSchedule?: () => void;
  onOpenAi?: () => void;
  onOpenAiLab?: () => void;
  onOpenServers?: () => void;
  onOpenZubio?: () => void;
  onOpenMiniGames?: () => void;
  onOpenAchievements?: () => void;
  onStartEditorTour?: () => void;
  onOpenExtensions?: () => void;
  onOpenWiki?: () => void;
  onStartProjectStitch?: () => void;
  activePartyCode?: string | null;
  forceRetroOpen?: boolean;
  onEnterRetroRoute?: () => void;
  onExitRetroRoute?: () => void;
}

export const CubioHomeScreen: React.FC<CubioHomeScreenProps> = ({
  avatar,
  onUpdateAvatar,
  onStartEditor,
  onOpenWorkshop,
  onOpenSurvive,
  onOpenExplore,
  onExploreWorlds,
  onCreateWorld,
  onPlayRandom,
  onOpenLeaderboards,
  onOpenPets,
  onOpenMarket,
  onOpenCubioProfile,
  onPlayMap,
  onPlayWorld,
  onOpenAddon,
  onOpenPlugins,
  onOpenWifiParty,
  onOpenSplitScreen,
  onOpenSoundEditor,
  onOpenChat,
  onOpenMashups,
  onOpenCubiomas,
  onOpenFeedback,
  onOpenForums,
  onOpenClubs,
  onOpenSchedule,
  onOpenAi,
  onOpenAiLab,
  onOpenServers,
  onOpenZubio,
  onOpenMiniGames,
  onOpenAchievements,
  onStartEditorTour,
  onOpenExtensions,
  onOpenWiki,
  onStartProjectStitch,
  activePartyCode,
  forceRetroOpen = false,
  onEnterRetroRoute,
  onExitRetroRoute,
}) => {
  const theme = useAppTheme();
  const advancedPluginsEnabled = useAdvancedPluginsEnabled();
  const pinnedHome = usePinnedHomescreen();
  const hideMyFeed = useMyFeedHidden();
  const myMapsSectionRef = useRef<HTMLElement | null>(null);
  const homeSearchContainerRef = useRef<HTMLDivElement | null>(null);
  const [homeSearchQuery, setHomeSearchQuery] = useState('');
  const [homeSearchFocused, setHomeSearchFocused] = useState(false);

  const [cubioAvatar, setCubioAvatar] = useState<AvatarConfig>(CUBIO_DEFAULT_AVATAR);
  const [zubioAvatar, setZubioAvatar] = useState<AvatarConfig>(ZUBIO_DEFAULT_AVATAR);
  const [cubioMaps, setCubioMaps] = useState<GameMap[]>(DEFAULT_MAPS);
  const [wallet, setWallet] = useState(() => getPetWallet());
  const [isMuted, setIsMuted] = useState(() => sounds.getMuted());

  const [userMaps, setUserMaps] = useState<GameMap[]>(() => getLocalMaps());
  const [loadingUserMaps, setLoadingUserMaps] = useState(false);
  const [mapQuery, setMapQuery] = useState('');
  const [explorePool, setExplorePool] = useState<GameMap[]>(() => DEFAULT_MAPS);
  const [randomFiveMaps, setRandomFiveMaps] = useState<GameMap[]>(() => DEFAULT_MAPS.slice(0, 5));
  const [loadingRandomMaps, setLoadingRandomMaps] = useState(false);
  const [feedCategory, setFeedCategory] = useState<FeedCategory>('my_feed');
  const [feedTick, setFeedTick] = useState(0);
  const [todayDaily, setTodayDaily] = useState<TodayDailyMapResponse | null>(null);
  const [dailyHistory, setDailyHistory] = useState<DailyMapHistoryEntry[]>([]);
  const [dailyLoading, setDailyLoading] = useState(true);
  const [showDailyHistoryModal, setShowDailyHistoryModal] = useState(false);

  const [showLevelPicker, setShowLevelPicker] = useState(() => forceRetroOpen);
  const [levelPickerView, setLevelPickerView] = useState<
    'choice' | 'cubio' | 'paperwhite' | 'newworld' | 'retro'
  >(() => (forceRetroOpen ? 'retro' : 'choice'));
  const [pwRange, setPwRange] = useState<'all' | '1-20' | '21-40' | '41-60' | '61-80' | '81-100' | 'bosses'>('all');
  const [pwSearch, setPwSearch] = useState('');
  const [pwProgress, setPwProgress] = useState(() => getPaperWhiteProgress());
  const [nwRange, setNwRange] = useState<'all' | 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'bosses'>('all');
  const [nwSearch, setNwSearch] = useState('');
  const [nwProgress, setNwProgress] = useState(() => getNewWorldProgress());
  const [retroRange, setRetroRange] = useState<'all' | 'w1' | 'w2' | 'w3' | 'w4' | 'w5' | 'bosses'>('all');
  const [retroSearch, setRetroSearch] = useState('');
  const [retroProgress, setRetroProgress] = useState(() => getRetroProgress());
  const [zubioSoloProgress, setZubioSoloProgress] = useState(() => getZubioProgress('solo'));
  const [zubioTwinProgress, setZubioTwinProgress] = useState(() => getZubioProgress('twin'));
  const [activeCutscene, setActiveCutscene] = useState<CampaignCutsceneMode | null>(null);
  const [showCreatePicker, setShowCreatePicker] = useState(false);
  const [showEditorChoice, setShowEditorChoice] = useState(false);
  const [editorInitialView, setEditorInitialView] = useState<'choice' | 'open' | 'gameai' | 'ai-options'>('choice');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'general' | 'gameai' | 'parental'>('general');
  const parental = useParentalControl();
  const isMobileOrNative = useIsMobileOrNative();
  const shortcutPrefs = useHomeShortcutsPreferences();
  const [customizingShortcuts, setCustomizingShortcuts] = useState(false);
  const [showMoreApps, setShowMoreApps] = useState(false);
  const [draggingShortcutId, setDraggingShortcutId] = useState<string | null>(null);
  const [dragOverShortcutId, setDragOverShortcutId] = useState<string | null>(null);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showTutorialModal, setShowTutorialModal] = useState(false);
  const [showVersionLog, setShowVersionLog] = useState(false);
  const [showPartyPicker, setShowPartyPicker] = useState(false);
  const [showAddonHub, setShowAddonHub] = useState(false);
  const [showPinPicker, setShowPinPicker] = useState(false);
  const [showCubiofest, setShowCubiofest] = useState(false);
  const [cubiofestStatus, setCubiofestStatus] = useState(() => getCubiofestStatus());
  const [chatUnreadCount, setChatUnreadCount] = useState(0);
  const [isOnline, setIsOnline] = useState<boolean>(() => isOnlineNow());
  const [pendingPublishIds, setPendingPublishIds] = useState<string[]>(() =>
    getPendingPublishMapIds()
  );
  const [isZoomingOutToCubiomas, setIsZoomingOutToCubiomas] = useState(false);
  const [cubiomasCompleted, setCubiomasCompleted] = useState<boolean>(() =>
    hasCompletedCubiomas2026()
  );

  useEffect(() => {
    const syncEvent = () => setCubiomasCompleted(hasCompletedCubiomas2026());
    const syncFest = () => setCubiofestStatus(getCubiofestStatus());
    const syncPw = () => setPwProgress(getPaperWhiteProgress());
    const syncNw = () => setNwProgress(getNewWorldProgress());
    const syncRetro = () => setRetroProgress(getRetroProgress());
    const syncZubio = () => {
      setZubioSoloProgress(getZubioProgress('solo'));
      setZubioTwinProgress(getZubioProgress('twin'));
    };
    const syncFeed = () => setFeedTick((t) => t + 1);
    window.addEventListener('cag_cubiomas_update', syncEvent);
    window.addEventListener('cag_cubiofest_update', syncFest);
    window.addEventListener('cag_paperwhite_progress_updated', syncPw);
    window.addEventListener('cag_newworld_progress_updated', syncNw);
    window.addEventListener('cag_retro_progress_updated', syncRetro);
    window.addEventListener('cag_zubio_progress_updated', syncZubio);
    window.addEventListener(FEED_UPDATED_EVENT, syncFeed);
    void syncCubiofestClaimsFromCloud().then(() => {
      setCubiofestStatus(getCubiofestStatus());
    });
    return () => {
      window.removeEventListener('cag_cubiomas_update', syncEvent);
      window.removeEventListener('cag_cubiofest_update', syncFest);
      window.removeEventListener('cag_paperwhite_progress_updated', syncPw);
      window.removeEventListener('cag_newworld_progress_updated', syncNw);
      window.removeEventListener('cag_retro_progress_updated', syncRetro);
      window.removeEventListener('cag_zubio_progress_updated', syncZubio);
      window.removeEventListener(FEED_UPDATED_EVENT, syncFeed);
    };
  }, []);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || isInputCaptureActive()) {
        return;
      }
      if (activeCutscene) {
        e.preventDefault();
        e.stopPropagation();
        setActiveCutscene(null);
      } else if (showDailyHistoryModal) {
        e.preventDefault();
        e.stopPropagation();
        setShowDailyHistoryModal(false);
      } else if (showSettingsModal) {
        e.preventDefault();
        e.stopPropagation();
        setShowSettingsModal(false);
        setSettingsInitialTab('general');
      } else if (showProfileModal) {
        e.preventDefault();
        e.stopPropagation();
        setShowProfileModal(false);
      } else if (showVersionLog) {
        e.preventDefault();
        e.stopPropagation();
        setShowVersionLog(false);
      } else if (showCustomizer) {
        e.preventDefault();
        e.stopPropagation();
        setShowCustomizer(false);
      } else if (showAuthModal) {
        e.preventDefault();
        e.stopPropagation();
        setShowAuthModal(false);
      } else if (showTutorialModal) {
        e.preventDefault();
        e.stopPropagation();
        setShowTutorialModal(false);
      } else if (showPartyPicker) {
        e.preventDefault();
        e.stopPropagation();
        setShowPartyPicker(false);
      } else if (showAddonHub) {
        e.preventDefault();
        e.stopPropagation();
        setShowAddonHub(false);
      } else if (showPinPicker) {
        e.preventDefault();
        e.stopPropagation();
        setShowPinPicker(false);
      } else if (showCubiofest) {
        e.preventDefault();
        e.stopPropagation();
        setShowCubiofest(false);
      } else if (showCreatePicker) {
        e.preventDefault();
        e.stopPropagation();
        setShowCreatePicker(false);
      } else if (showEditorChoice) {
        e.preventDefault();
        e.stopPropagation();
        setShowEditorChoice(false);
        loadUserMaps();
      } else if (showLevelPicker) {
        e.preventDefault();
        e.stopPropagation();
        setShowLevelPicker(false);
        if (forceRetroOpen) onExitRetroRoute?.();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [
    activeCutscene,
    showDailyHistoryModal,
    showSettingsModal,
    showProfileModal,
    showVersionLog,
    showCustomizer,
    showAuthModal,
    showTutorialModal,
    showPartyPicker,
    showAddonHub,
    showPinPicker,
    showCubiofest,
    showCreatePicker,
    showEditorChoice,
    showLevelPicker,
    forceRetroOpen,
    onExitRetroRoute,
  ]);

  const safeExplorePool = useMemo(
    () =>
      parental.isKidSafeMapsActive
        ? explorePool.filter((m) => isMapKidSafe(m).safe)
        : explorePool,
    [explorePool, parental.isKidSafeMapsActive]
  );

  const visibleRandomFiveMaps = useMemo(
    () =>
      parental.isKidSafeMapsActive
        ? randomFiveMaps.filter((m) => isMapKidSafe(m).safe)
        : randomFiveMaps,
    [randomFiveMaps, parental.isKidSafeMapsActive]
  );

  const myFeedRecommendations = useMemo(
    () => rankMapsByFeedCategory(safeExplorePool, feedCategory).slice(0, 3),
    [safeExplorePool, feedCategory, feedTick]
  );

  const renderFeedCategoryIcon = (id: FeedCategory) => {
    switch (id) {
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

  useEffect(() => {
    if (forceRetroOpen) {
      setShowLevelPicker(true);
      setLevelPickerView('retro');
      setRetroProgress(getRetroProgress());
    }
  }, [forceRetroOpen]);

  const handleTriggerCubiomasEvent = useCallback(() => {
    if (isZoomingOutToCubiomas) return;
    sounds.playClick();
    setIsZoomingOutToCubiomas(true);
    window.setTimeout(() => {
      setIsZoomingOutToCubiomas(false);
      onOpenCubiomas?.();
    }, 240);
  }, [isZoomingOutToCubiomas, onOpenCubiomas]);

  useEffect(() => {
    return subscribePetWallet((next) => setWallet(next));
  }, []);

  useEffect(() => {
    return subscribeChatUnreadState((state) => setChatUnreadCount(state.totalUnread));
  }, []);

  useEffect(() => {
    const syncOnline = () => setIsOnline(isOnlineNow());
    const syncQueue = () => setPendingPublishIds(getPendingPublishMapIds());
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    window.addEventListener('cag_publish_queue_updated', syncQueue);
    window.addEventListener('cag_maps_updated', syncQueue);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
      window.removeEventListener('cag_publish_queue_updated', syncQueue);
      window.removeEventListener('cag_maps_updated', syncQueue);
    };
  }, []);

  const pickFiveRandomMaps = useCallback((pool: GameMap[]): GameMap[] => {
    const source = pool.length > 0 ? pool : DEFAULT_MAPS;
    const copy = [...source];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, 5);
  }, []);

  const loadUserMaps = useCallback(async () => {
    setLoadingUserMaps(true);
    try {
      const maps = await fetchUserMaps(getCurrentUsername(), getMyCreatorId());
      setUserMaps(maps);
    } catch {
      setUserMaps(getLocalMaps());
    } finally {
      setLoadingUserMaps(false);
    }
  }, []);

  const loadCubioAndExploreMaps = useCallback(async () => {
    setLoadingRandomMaps(true);
    try {
      const [cAv, zAv, showcase, exploreMaps] = await Promise.all([
        fetchCubioAvatar(),
        fetchZubioAvatar(),
        fetchCubioShowcase(),
        fetchAllExploreMaps(false),
      ]);
      setCubioAvatar(cAv);
      setZubioAvatar(zAv);

      const mapById = new Map<string, GameMap>();
      DEFAULT_MAPS.forEach((m) => mapById.set(m.id, m));
      exploreMaps.forEach((m) => mapById.set(m.id, m));

      const ordered: GameMap[] = [];
      const seen = new Set<string>();

      for (const id of showcase.featuredMapIds) {
        const m = mapById.get(id);
        if (m && !seen.has(m.id)) {
          seen.add(m.id);
          ordered.push(m);
        }
      }

      for (const m of exploreMaps) {
        if (!seen.has(m.id) && isOfficialCubioUser(m.authorName, m.authorId)) {
          seen.add(m.id);
          ordered.push(m);
        }
      }

      for (const m of DEFAULT_MAPS) {
        if (!seen.has(m.id)) {
          seen.add(m.id);
          ordered.push(m);
        }
      }

      if (ordered.length > 0) {
        setCubioMaps(ordered);
      }

      const verifiedOrDefault = exploreMaps.filter((m) => m.verified);
      const pool = verifiedOrDefault.length >= 5 ? verifiedOrDefault : [...verifiedOrDefault, ...DEFAULT_MAPS];
      const deduped = Array.from(new Map(pool.map((m) => [m.id, m])).values());
      setExplorePool(deduped);
      setRandomFiveMaps(pickFiveRandomMaps(deduped));
    } catch {
      setExplorePool(DEFAULT_MAPS);
      setRandomFiveMaps(pickFiveRandomMaps(DEFAULT_MAPS));
    } finally {
      setLoadingRandomMaps(false);
    }
  }, [pickFiveRandomMaps]);

  const loadDailyData = useCallback(async (forceRefresh = false) => {
    setDailyLoading(true);
    try {
      const [todayRes, historyRes] = await Promise.all([
        fetchTodayDailyMap(forceRefresh).catch(() => null),
        fetchDailyMapHistory(14).catch(() => []),
      ]);
      if (todayRes) setTodayDaily(todayRes);
      setDailyHistory(historyRes);
    } finally {
      setDailyLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUserMaps();
    loadCubioAndExploreMaps();
    loadDailyData(false);
  }, [loadUserMaps, loadCubioAndExploreMaps, loadDailyData]);

  useEffect(() => {
    const handleRefreshMaps = () => {
      loadUserMaps();
    };
    window.addEventListener('cag_maps_updated', handleRefreshMaps);
    window.addEventListener('cag_auth_changed', handleRefreshMaps);
    window.addEventListener('cag_profile_update', handleRefreshMaps);
    window.addEventListener('cag_auth_update', handleRefreshMaps);
    window.addEventListener('storage', handleRefreshMaps);
    return () => {
      window.removeEventListener('cag_maps_updated', handleRefreshMaps);
      window.removeEventListener('cag_auth_changed', handleRefreshMaps);
      window.removeEventListener('cag_profile_update', handleRefreshMaps);
      window.removeEventListener('cag_auth_update', handleRefreshMaps);
      window.removeEventListener('storage', handleRefreshMaps);
    };
  }, [loadUserMaps]);

  const handleShuffleFive = () => {
    sounds.playClick();
    if (safeExplorePool.length > 0) {
      setRandomFiveMaps(pickFiveRandomMaps(safeExplorePool));
    } else {
      loadCubioAndExploreMaps();
    }
  };

  const handleDeleteMap = async (e: React.MouseEvent, mapId: string) => {
    e.stopPropagation();
    sounds.playErase();
    await deleteMapFromEverywhere(mapId);
    setUserMaps((prev) => prev.filter((m) => m.id !== mapId));
  };

  const filteredUserMaps = useMemo(() => {
    const base = parental.isKidSafeMapsActive
      ? userMaps.filter((m) => isMapKidSafe(m).safe)
      : userMaps;
    const q = mapQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (m) =>
        (m.title || '').toLowerCase().includes(q) ||
        (m.theme || '').toLowerCase().includes(q) ||
        (m.difficulty || '').toLowerCase().includes(q) ||
        (m.id || '').toLowerCase().includes(q)
    );
  }, [userMaps, mapQuery, parental.isKidSafeMapsActive]);

  const paperWhiteLevels = useMemo(() => getPaperWhiteLevels(), []);
  const paperWhiteClearedCount = useMemo(
    () => Object.keys(pwProgress.clearedLevels).length,
    [pwProgress]
  );
  const nextPaperWhiteLevel = useMemo(() => {
    for (let i = 1; i <= PAPERWHITE_TOTAL_LEVELS; i++) {
      if (!pwProgress.clearedLevels[i]) return paperWhiteLevels[i - 1];
    }
    return paperWhiteLevels[0];
  }, [pwProgress, paperWhiteLevels]);

  const filteredPaperWhiteLevels = useMemo(() => {
    const q = pwSearch.trim().toLowerCase();
    return paperWhiteLevels.filter((m, idx) => {
      const lvlNum = idx + 1;
      if (pwRange === 'bosses' && lvlNum % 10 !== 0) return false;
      if (pwRange === '1-20' && (lvlNum < 1 || lvlNum > 20)) return false;
      if (pwRange === '21-40' && (lvlNum < 21 || lvlNum > 40)) return false;
      if (pwRange === '41-60' && (lvlNum < 41 || lvlNum > 60)) return false;
      if (pwRange === '61-80' && (lvlNum < 61 || lvlNum > 80)) return false;
      if (pwRange === '81-100' && (lvlNum < 81 || lvlNum > 100)) return false;
      if (!q) return true;
      return (
        String(lvlNum).includes(q) ||
        (m.title || '').toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q)
      );
    });
  }, [paperWhiteLevels, pwRange, pwSearch]);

  const newWorldLevels = useMemo(() => getNewWorldLevels(), []);
  const newWorldClearedCount = useMemo(
    () => Object.keys(nwProgress.clearedLevels).length,
    [nwProgress]
  );
  const nextNewWorldLevel = useMemo(() => {
    for (let i = 1; i <= NEWWORLD_TOTAL_LEVELS; i++) {
      if (!nwProgress.clearedLevels[i]) return newWorldLevels[i - 1];
    }
    return newWorldLevels[0];
  }, [nwProgress, newWorldLevels]);

  const filteredNewWorldLevels = useMemo(() => {
    const q = nwSearch.trim().toLowerCase();
    return newWorldLevels.filter((m, idx) => {
      const lvlNum = idx + 1;
      if (nwRange === 'bosses' && lvlNum % 10 !== 0) return false;
      if (nwRange === 'ch1' && (lvlNum < 1 || lvlNum > 10)) return false;
      if (nwRange === 'ch2' && (lvlNum < 11 || lvlNum > 20)) return false;
      if (nwRange === 'ch3' && (lvlNum < 21 || lvlNum > 30)) return false;
      if (nwRange === 'ch4' && (lvlNum < 31 || lvlNum > 40)) return false;
      if (nwRange === 'ch5' && (lvlNum < 41 || lvlNum > 50)) return false;
      if (!q) return true;
      return (
        String(lvlNum).includes(q) ||
        (m.title || '').toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q)
      );
    });
  }, [newWorldLevels, nwRange, nwSearch]);

  const retroLevels = useMemo(() => getRetroLevels(), []);
  const retroClearedCount = useMemo(
    () => Object.keys(retroProgress.clearedLevels).length,
    [retroProgress]
  );
  const zubioSoloClearedCount = useMemo(
    () => Object.keys(zubioSoloProgress.clearedStages).length,
    [zubioSoloProgress]
  );
  const zubioTwinClearedCount = useMemo(
    () => Object.keys(zubioTwinProgress.clearedStages).length,
    [zubioTwinProgress]
  );
  const nextRetroLevel = useMemo(() => {
    for (let i = 1; i <= RETRO_TOTAL_LEVELS; i++) {
      if (!retroProgress.clearedLevels[i]) return retroLevels[i - 1];
    }
    return retroLevels[0];
  }, [retroProgress, retroLevels]);

  const filteredRetroLevels = useMemo(() => {
    const q = retroSearch.trim().toLowerCase();
    return retroLevels.filter((m, idx) => {
      const lvlNum = idx + 1;
      const worldNum = Math.floor((lvlNum - 1) / 5) + 1;
      const stageCode = getRetroStageCode(lvlNum);
      if (retroRange === 'bosses' && lvlNum % 5 !== 0) return false;
      if (retroRange === 'w1' && worldNum !== 1) return false;
      if (retroRange === 'w2' && worldNum !== 2) return false;
      if (retroRange === 'w3' && worldNum !== 3) return false;
      if (retroRange === 'w4' && worldNum !== 4) return false;
      if (retroRange === 'w5' && worldNum !== 5) return false;
      if (!q) return true;
      const worldInfo = RETRO_WORLDS[worldNum - 1];
      return (
        stageCode.includes(q) ||
        String(lvlNum).includes(q) ||
        (m.title || '').toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q) ||
        (worldInfo?.title || '').toLowerCase().includes(q) ||
        (lvlNum % 5 === 0 && (worldInfo?.bossName || '').toLowerCase().includes(q))
      );
    });
  }, [retroLevels, retroRange, retroSearch]);

  const currentPinLabel = useMemo(
    () => PINNED_HOME_OPTIONS.find((opt) => opt.id === pinnedHome)?.label || 'Home',
    [pinnedHome]
  );

  const softTileTint =
    'bg-white/30 hover:bg-white/45 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border-white/55 dark:border-white/20';
  const softIconTone = 'text-[#b34d00] dark:text-[#ffae52]';
  const primaryActionBtn =
    'backdrop-blur-xl bg-[#ff9429]/85 hover:bg-[#ffa64d]/95 dark:bg-[#cc5c00]/80 dark:hover:bg-[#e06600]/90 border border-white/45 dark:border-[#ffae52]/40 text-[#291002] dark:text-[#fff4e6]';

  const appGridItems = [
    {
      id: 'create',
      title: 'Create',
      subtitle: 'Build maps, worlds & add-ons',
      icon: Plus,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        setShowCreatePicker(true);
      },
    },
    {
      id: 'my-maps',
      title: 'My Maps',
      subtitle: `${userMaps.length} saved level${userMaps.length === 1 ? '' : 's'}`,
      icon: Layers,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        setEditorInitialView('open');
        setShowEditorChoice(true);
      },
    },
    {
      id: 'minigames',
      title: 'Cubio Mini Games',
      subtitle: 'Square Soccer Keeper',
      icon: SquareSoccerBallIcon,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenMiniGames?.();
      },
    },
    {
      id: 'play',
      title: 'Play',
      subtitle: 'Pick a campaign or level',
      icon: Play,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        setLevelPickerView('choice');
        setShowLevelPicker(true);
      },
    },
    {
      id: 'explore',
      title: 'Community Maps',
      subtitle: 'Play & remix levels',
      icon: Compass,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenExplore();
      },
    },
    ...(onStartProjectStitch
      ? [
          {
            id: 'project-stitch',
            title: 'Project Stitch',
            subtitle: 'Endless math-stitched run',
            icon: InfinityIcon,
            tint: softTileTint,
            iconColor: softIconTone,
            onClick: () => {
              sounds.playClick();
              onStartProjectStitch();
            },
          },
        ]
      : []),
    {
      id: 'daily-maps',
      title: 'Daily Generated Maps',
      subtitle: todayDaily ? todayDaily.title : 'Cloud daily AI levels',
      icon: Calendar,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        setShowDailyHistoryModal(true);
      },
    },
    {
      id: 'event-schedule',
      title: 'Event Schedule',
      subtitle: 'Seasonal dates, themes & props',
      icon: Calendar,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        if (onOpenSchedule) {
          onOpenSchedule();
        } else {
          window.dispatchEvent(new CustomEvent('cag_open_schedule'));
        }
      },
    },
    {
      id: 'cubio-ai',
      title: 'Cubio.ai',
      subtitle: 'AI map & prop architect',
      icon: Bot,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        if (onOpenAi) {
          onOpenAi();
        } else {
          setEditorInitialView('gameai');
          setShowEditorChoice(true);
        }
      },
    },
    {
      id: 'cubio-ai-lab',
      title: 'Cubio AI Lab',
      subtitle: 'Train AI & race 1v1',
      icon: FlaskConical,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        if (onOpenAiLab) {
          onOpenAiLab();
        } else {
          window.history.pushState({}, '', '/ai/lab');
          window.dispatchEvent(new PopStateEvent('popstate'));
        }
      },
    },
    {
      id: 'cubio-ai-settings',
      title: 'Cubio.ai Settings',
      subtitle: 'Providers & AI training',
      icon: Sliders,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        setSettingsInitialTab('gameai');
        setShowSettingsModal(true);
      },
    },
    {
      id: 'play-random',
      title: 'Play Random',
      subtitle: 'Surprise community course',
      icon: Shuffle,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        if (onPlayRandom) onPlayRandom();
        else if (visibleRandomFiveMaps[0]) onPlayMap(visibleRandomFiveMaps[0]);
        else if (safeExplorePool[0]) onPlayMap(safeExplorePool[0]);
      },
    },
    {
      id: 'addon',
      title: 'Add-on',
      subtitle: parental.isAddonsPluginsBlocked
        ? 'Blocked by CubioParental'
        : 'Blocks, hats & custom themes',
      icon: parental.isAddonsPluginsBlocked ? Lock : Package,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        if (onOpenAddon) onOpenAddon(false);
        else if (!parental.isAddonsPluginsBlocked) setShowAddonHub(true);
      },
    },
    ...(onOpenExtensions
      ? [
          {
            id: 'extensions',
            title: 'Extensions',
            subtitle: parental.isAddonsPluginsBlocked
              ? 'Blocked by CubioParental'
              : 'Official NPC, Car & Expansion packs',
            icon: parental.isAddonsPluginsBlocked ? Lock : Puzzle,
            tint: softTileTint,
            iconColor: softIconTone,
            onClick: () => {
              sounds.playClick();
              onOpenExtensions();
            },
          },
        ]
      : []),
    ...(advancedPluginsEnabled && onOpenPlugins
      ? [
          {
            id: 'plugins',
            title: 'Plugins',
            subtitle: parental.isAddonsPluginsBlocked
              ? 'Blocked by CubioParental'
              : 'Coded custom block scripts',
            icon: parental.isAddonsPluginsBlocked ? Lock : Blocks,
            tint: softTileTint,
            iconColor: softIconTone,
            onClick: () => {
              sounds.playClick();
              onOpenPlugins(false);
            },
          },
        ]
      : []),
    {
      id: 'avatar',
      title: 'Avatar',
      subtitle: 'Colors, eyes, hats & skins',
      icon: Palette,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        setShowCustomizer(true);
      },
    },
    {
      id: 'chat',
      title: 'Chat',
      subtitle: parental.isChatBlocked
        ? 'Blocked by CubioParental'
        : chatUnreadCount > 0
        ? `${chatUnreadCount} unread ${chatUnreadCount === 1 ? 'message' : 'messages'}`
        : '0 messages · Groups',
      badgeCount: parental.isChatBlocked ? 0 : chatUnreadCount,
      icon: parental.isChatBlocked ? Lock : MessageSquare,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenChat?.();
      },
    },
    {
      id: 'survive',
      title: 'Survive',
      subtitle: '2D cloud biomes',
      icon: Pickaxe,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenSurvive();
      },
    },
    {
      id: 'pets',
      title: 'Pets',
      subtitle: 'Eggs, shop & bag',
      icon: PawPrint,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenPets('storage');
      },
    },
    {
      id: 'market',
      title: 'Pet Market',
      subtitle: '2D stands & 75% sell',
      icon: Store,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenMarket?.();
      },
    },
    {
      id: 'sound-editor',
      title: 'Sound Editor',
      subtitle: 'Compose music & voices',
      icon: Music,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenSoundEditor?.();
      },
    },
    {
      id: 'friends',
      title: 'Friends & Rooms',
      subtitle: parental.isPartiesBlocked
        ? 'Blocked by CubioParental'
        : activePartyCode
        ? `Room ${activePartyCode}`
        : 'Wi-Fi TV rooms & co-op',
      icon: parental.isPartiesBlocked ? Lock : Users,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        if (parental.isPartiesBlocked) {
          onOpenWifiParty?.();
        } else if (activePartyCode) {
          onOpenWifiParty?.();
        } else {
          setShowPartyPicker(true);
        }
      },
    },
    {
      id: 'mashups',
      title: 'Mini Mashups',
      subtitle: parental.isPartiesBlocked ? 'Blocked by CubioParental' : 'Random 1v1 race',
      icon: parental.isPartiesBlocked ? Lock : Swords,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenMashups?.();
      },
    },
    {
      id: 'gifts',
      title: 'Gifts',
      subtitle: 'Send coins & pets',
      icon: Gift,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenPets('gifts');
      },
    },
    {
      id: 'leaderboards',
      title: 'Leaderboards',
      subtitle: 'Standard & Pet WRs',
      icon: Trophy,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenLeaderboards?.();
      },
    },
    {
      id: 'cubio-showcase',
      title: 'Cubio',
      subtitle: 'Official orange mascot & worlds',
      icon: Sparkles,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenCubioProfile();
      },
    },
    {
      id: 'zubio-world',
      title: 'Zubio',
      subtitle: "Cubio's purple twin & path",
      icon: Sparkles,
      tint: softTileTint,
      iconColor: 'text-[#9333ea] dark:text-[#c084fc]',
      onClick: () => {
        sounds.playClick();
        onOpenZubio?.();
      },
    },
    {
      id: 'cubiomas-2026',
      title: 'Cubiofest 2026',
      subtitle: cubiomasCompleted ? 'Cubiofest village completed' : 'Cubiofest village event',
      icon: Snowflake,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: handleTriggerCubiomasEvent,
    },
    {
      id: 'cubiofest',
      title: '12 Days of Cubiofest',
      subtitle:
        cubiofestStatus.unclaimedUnlockedCount > 0
          ? `${cubiofestStatus.unclaimedUnlockedCount} mystery ${cubiofestStatus.unclaimedUnlockedCount === 1 ? 'gift' : 'gifts'} ready`
          : 'Mystery gifts (Oct 13 - 25)',
      icon: Gift,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        markAchievementFlag('played_cubiofest', true);
        setShowCubiofest(true);
      },
    },
    {
      id: 'achievements',
      title: 'Achievements',
      subtitle: 'Badges & unlocked stats',
      icon: Trophy,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        if (onOpenAchievements) {
          onOpenAchievements();
        } else {
          window.history.pushState({}, '', '/achievements');
          window.dispatchEvent(new PopStateEvent('popstate'));
        }
      },
    },
    {
      id: 'tutorial',
      title: 'Tutorial',
      subtitle: 'Controls & editor tour',
      icon: BookOpen,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        setShowTutorialModal(true);
      },
    },
    {
      id: 'account',
      title: 'Account',
      subtitle: avatar.name || 'Profile & sign in',
      icon: User,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        setShowProfileModal(true);
      },
    },
    {
      id: 'settings',
      title: 'Settings',
      subtitle: 'Audio & platform',
      icon: Settings,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        setSettingsInitialTab('general');
        setShowSettingsModal(true);
      },
    },
    {
      id: 'forums',
      title: 'Forums',
      subtitle: parental.isChatBlocked ? 'Blocked by CubioParental' : 'Ask & answer questions',
      icon: parental.isChatBlocked ? Lock : HelpCircle,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenForums?.();
      },
    },
    {
      id: 'clubs',
      title: 'Clubs',
      subtitle: 'Private levels & weekly scores',
      icon: Users,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenClubs?.();
      },
    },
    {
      id: 'cubio-servers',
      title: 'Cubio Servers',
      subtitle: parental.isPartiesBlocked
        ? 'Blocked by CubioParental'
        : 'Host & join local Wi-Fi servers',
      icon: parental.isPartiesBlocked ? Lock : Server,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenServers?.();
      },
    },
    ...(!isMobileOrNative
      ? [
          {
            id: 'download',
            title: 'Download',
            subtitle: 'Get Cubio for Windows',
            icon: Download,
            tint: softTileTint,
            iconColor: softIconTone,
            onClick: () => {
              sounds.playClick();
              window.location.href = '/download';
            },
          },
        ]
      : []),
    ...(onOpenWiki
      ? [
          {
            id: 'wiki',
            title: 'Cubio Wiki',
            subtitle: 'Wikipedia, blocks & modes',
            icon: BookOpen,
            tint: softTileTint,
            iconColor: softIconTone,
            onClick: () => {
              sounds.playClick();
              onOpenWiki();
            },
          },
        ]
      : []),
    {
      id: 'feedback',
      title: 'Feedback',
      subtitle: 'Send ideas & reports',
      icon: MessageSquare,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenFeedback?.();
      },
    },
  ];

  const {
    orderedItems: orderedAppGridItems,
    visibleItems: visibleAppGridItems,
    hiddenItems: hiddenAppGridItems,
    pinnedItems: primaryAppGridItems,
    otherItems: secondaryAppGridItems,
    effectivePinnedIds,
  } = applyHomeShortcutPreferences(appGridItems, shortcutPrefs);
  const secondaryBadgeTotal = secondaryAppGridItems.reduce(
    (sum, it) => sum + ('badgeCount' in it ? it.badgeCount || 0 : 0),
    0
  );
  const currentOrderedShortcutIds = orderedAppGridItems.map((it) => it.id);

  const commitShortcutOrder = (nextOrderIds: string[]) => {
    saveHomeShortcutsPreferences({
      order: nextOrderIds,
      hiddenIds: shortcutPrefs.hiddenIds,
      pinnedIds: effectivePinnedIds,
    });
  };

  const commitToggleShortcutHidden = (id: string) => {
    saveHomeShortcutsPreferences({
      order: currentOrderedShortcutIds,
      hiddenIds: toggleHomeShortcutVisibility(shortcutPrefs.hiddenIds, id),
      pinnedIds: effectivePinnedIds,
    });
  };

  const commitToggleShortcutPinned = (id: string) => {
    saveHomeShortcutsPreferences({
      order: currentOrderedShortcutIds,
      hiddenIds: shortcutPrefs.hiddenIds,
      pinnedIds: toggleHomeShortcutPinned(effectivePinnedIds, id),
    });
  };

  const trimmedHomeSearch = homeSearchQuery.trim().toLowerCase();
  const homeSearchResults = useMemo(() => {
    if (!trimmedHomeSearch) {
      return {
        apps: [] as typeof appGridItems,
        campaigns: [] as Array<{ id: string; title: string; subtitle: string; onClick: () => void }>,
        yourMaps: [] as GameMap[],
        communityMaps: [] as GameMap[],
      };
    }

    const apps = appGridItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(trimmedHomeSearch) ||
          item.subtitle.toLowerCase().includes(trimmedHomeSearch) ||
          item.id.toLowerCase().includes(trimmedHomeSearch)
      )
      .slice(0, 6);

    const campaignCatalog = [
      {
        id: 'paperwhite',
        title: 'PaperWhite Campaign',
        subtitle: `Minimal ink gauntlet · ${paperWhiteClearedCount}/${PAPERWHITE_TOTAL_LEVELS} cleared`,
        keywords: 'paperwhite ink campaign',
        onClick: () => {
          sounds.playClick();
          setLevelPickerView('paperwhite');
          setShowLevelPicker(true);
        },
      },
      {
        id: 'newworld',
        title: 'New World Campaign',
        subtitle: `5 chapters · ${newWorldClearedCount}/${NEWWORLD_TOTAL_LEVELS} cleared`,
        keywords: 'new world chapter campaign',
        onClick: () => {
          sounds.playClick();
          setLevelPickerView('newworld');
          setShowLevelPicker(true);
        },
      },
      {
        id: 'retro',
        title: 'Retro Campaign',
        subtitle: `Classic pixel worlds · ${retroClearedCount}/${RETRO_TOTAL_LEVELS} cleared`,
        keywords: 'retro pixel worlds campaign',
        onClick: () => {
          sounds.playClick();
          setLevelPickerView('retro');
          setShowLevelPicker(true);
        },
      },
      ...(onOpenZubio
        ? [
            {
              id: 'zubio',
              title: 'Zubio Campaign',
              subtitle: `Co-op & solo story · ${zubioSoloClearedCount}/${ZUBIO_TOTAL_STAGES} cleared`,
              keywords: 'zubio twin story campaign',
              onClick: () => {
                sounds.playClick();
                onOpenZubio();
              },
            },
          ]
        : []),
    ];

    const campaigns = campaignCatalog.filter(
      (c) =>
        c.title.toLowerCase().includes(trimmedHomeSearch) ||
        c.subtitle.toLowerCase().includes(trimmedHomeSearch) ||
        c.keywords.includes(trimmedHomeSearch)
    );

    const yourMaps = (parental.isKidSafeMapsActive
      ? userMaps.filter((m) => isMapKidSafe(m).safe)
      : userMaps
    )
      .filter(
        (m) =>
          (m.title || '').toLowerCase().includes(trimmedHomeSearch) ||
          (m.theme || '').toLowerCase().includes(trimmedHomeSearch) ||
          (m.difficulty || '').toLowerCase().includes(trimmedHomeSearch) ||
          (m.id || '').toLowerCase().includes(trimmedHomeSearch)
      )
      .slice(0, 6);

    const userIdSet = new Set(userMaps.map((m) => m.id));
    const communityPool = Array.from(
      new Map(
        [
          ...(todayDaily?.map ? [todayDaily.map] : []),
          ...cubioMaps,
          ...safeExplorePool,
        ].map((m) => [m.id, m])
      ).values()
    ).filter((m) => !userIdSet.has(m.id) && (!parental.isKidSafeMapsActive || isMapKidSafe(m).safe));

    const communityMaps = communityPool
      .filter(
        (m) =>
          (m.title || '').toLowerCase().includes(trimmedHomeSearch) ||
          (m.theme || '').toLowerCase().includes(trimmedHomeSearch) ||
          (m.difficulty || '').toLowerCase().includes(trimmedHomeSearch) ||
          (m.authorName || '').toLowerCase().includes(trimmedHomeSearch)
      )
      .slice(0, 6);

    return { apps, campaigns, yourMaps, communityMaps };
  }, [
    trimmedHomeSearch,
    userMaps,
    cubioMaps,
    safeExplorePool,
    todayDaily?.map,
    parental.isKidSafeMapsActive,
    paperWhiteClearedCount,
    newWorldClearedCount,
    retroClearedCount,
    zubioSoloClearedCount,
    onOpenZubio,
  ]);

  const totalHomeSearchMatches =
    homeSearchResults.apps.length +
    homeSearchResults.campaigns.length +
    homeSearchResults.yourMaps.length +
    homeSearchResults.communityMaps.length;

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        homeSearchContainerRef.current &&
        !homeSearchContainerRef.current.contains(event.target as Node)
      ) {
        setHomeSearchFocused(false);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  return (
    <div
      className={`relative h-[100dvh] w-full flex flex-col overflow-hidden bg-[#ffc285] dark:bg-[#291002] text-[#291002] dark:text-[#fff4e6] transition-all duration-250 ease-in-out ${
        isZoomingOutToCubiomas ? 'scale-90 opacity-0' : 'opacity-100'
      }`}
    >
      <GlobalSeasonalBackdrop withParticles={false} />

      <header
        className={`relative z-20 shrink-0 px-4 sm:px-6 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] flex flex-wrap items-center justify-between gap-3 ${getThemeHeaderClass(
          theme.active
        )}`}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-2xl backdrop-blur-2xl bg-white/30 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 px-3.5 py-2 shadow-sm">
            <div className="w-9 h-9 rounded-xl backdrop-blur-xl bg-white/40 dark:bg-white/10 border border-white/60 dark:border-white/20 flex items-center justify-center pt-1.5 shrink-0">
              <AvatarRenderer avatar={cubioAvatar} size={22} />
            </div>
            <div className="text-left">
              <div className="text-base font-bold tracking-tight leading-tight">
                Cubio
              </div>
              <p className="text-[11px] font-medium opacity-70 hidden sm:block">
                Play, Create &amp; Daily Cloud Maps
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              if (onOpenSchedule) {
                onOpenSchedule();
              } else {
                window.dispatchEvent(new CustomEvent('cag_open_schedule'));
              }
            }}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-2xl backdrop-blur-xl bg-[#ffa64d]/30 hover:bg-[#ffa64d]/45 border border-[#ff9429]/50 text-xs font-semibold text-[#291002] dark:text-[#fff4e6] transition cursor-pointer"
            title="View Event Schedule (/Schedule)"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Event Schedule</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isOnline && (
            <span
              className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-[#ffa64d]/40 border border-[#ff9429]/55 text-xs font-semibold text-[#291002] dark:text-[#fff4e6] flex items-center gap-1.5 shadow-sm"
              title="Offline mode: play and build your local maps; publishing waits for internet"
            >
              <WifiOff className="w-3.5 h-3.5" />
              <span>Offline</span>
            </span>
          )}
          {parental.isActive && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setSettingsInitialTab('parental');
                setShowSettingsModal(true);
              }}
              className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-sky-500/25 hover:bg-sky-500/40 border border-sky-300/60 text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              title="Open CubioParental Service in Settings (4-digit parent PIN required)"
            >
              <Shield className="w-3.5 h-3.5 text-sky-700 dark:text-sky-200" />
              <span className="tabular-nums">
                {parental.limitSecondsToday > 0
                  ? `${formatDurationCompact(parental.remainingSecondsToday)} left`
                  : `${formatDurationCompact(parental.usedSecondsToday)} today`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onOpenChat?.();
            }}
            className={`px-3 py-1.5 rounded-2xl backdrop-blur-xl border text-xs font-semibold flex items-center gap-1.5 shadow-sm transition cursor-pointer ${
              chatUnreadCount > 0
                ? 'bg-[#ff9429]/40 hover:bg-[#ff9429]/55 border-[#ff9429]/65 text-[#291002] dark:text-[#fff4e6]'
                : 'bg-white/45 hover:bg-white/60 dark:bg-[#3b1803]/65 dark:hover:bg-[#4d2004]/80 border-white/65 dark:border-[#9e4708]/50'
            }`}
            title="Open Chat"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#b34d00] dark:text-[#ffae52]" />
            <span className="tabular-nums">
              {chatUnreadCount} {chatUnreadCount === 1 ? 'message' : 'messages'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowPinPicker(true);
            }}
            className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/60 dark:bg-[#3b1803]/65 dark:hover:bg-[#4d2004]/80 border border-white/65 dark:border-[#9e4708]/50 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            title="Choose which screen opens as your Homescreen"
          >
            <Pin className="w-3.5 h-3.5 text-[#b34d00] dark:text-[#ffae52]" />
            <span className="hidden sm:inline">Pinned: {currentPinLabel}</span>
            <span className="sm:hidden">Pin</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPets('storage')}
            className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-[#ffa64d]/35 hover:bg-[#ffa64d]/50 border border-[#ff9429]/55 dark:border-[#9e4708]/50 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Coins className="w-3.5 h-3.5 text-[#b34d00] dark:text-[#ffae52]" />
            <span>{wallet.coins}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/60 dark:bg-[#3b1803]/65 dark:hover:bg-[#4d2004]/80 border border-white/65 dark:border-[#9e4708]/50 text-xs font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer"
          >
            <AvatarRenderer avatar={avatar} size={22} />
            <span className="max-w-[96px] truncate">{avatar.name || 'Account'}</span>
            {isBtUser(avatar.name || getCurrentUsername()) && <BtTag size="xs" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setSettingsInitialTab('general');
              setShowSettingsModal(true);
            }}
            title="Settings"
            className="p-2 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/55 dark:border-white/20 shadow-sm transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 min-h-0 w-full overflow-y-auto overscroll-y-contain">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6 pb-16">
        {/* Top Main Menu Search Bar above My Feed (matches warm orange glass theme) */}
        <div ref={homeSearchContainerRef} className="relative z-20">
          <div className="rounded-3xl backdrop-blur-2xl bg-[#ffd9b3]/45 dark:bg-[#3b1803]/55 border border-white/65 dark:border-[#9e4708]/55 px-4 py-3 shadow-xl flex items-center gap-3 focus-within:border-[#ff9429]/80 transition">
            <Search className="w-4 h-4 text-[#b34d00] dark:text-[#ffae52] shrink-0" />
            <input
              type="text"
              value={homeSearchQuery}
              onFocus={() => setHomeSearchFocused(true)}
              onChange={(e) => {
                setHomeSearchQuery(e.target.value);
                setHomeSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setHomeSearchQuery('');
                  setHomeSearchFocused(false);
                  (e.currentTarget as HTMLInputElement).blur();
                }
              }}
              placeholder="Search apps, campaigns, your maps & community levels..."
              className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-[#291002] dark:text-[#fff4e6] placeholder:text-[#7c2d03]/65 dark:placeholder:text-[#ffcf99]/60 focus:outline-none"
            />
            {trimmedHomeSearch && (
              <>
                <span className="px-2.5 py-0.5 rounded-xl backdrop-blur-xl bg-[#ff9429]/25 border border-[#ff9429]/45 text-[11px] font-black text-[#291002] dark:text-[#fff4e6] tabular-nums shrink-0">
                  {totalHomeSearchMatches}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setHomeSearchQuery('');
                  }}
                  className="p-1.5 rounded-xl backdrop-blur-xl bg-white/40 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/55 dark:border-white/20 text-[#291002] dark:text-[#fff4e6] transition cursor-pointer shrink-0"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>

          {homeSearchFocused && trimmedHomeSearch && (
            <div className="mt-2 rounded-3xl backdrop-blur-3xl bg-[#ffd9b3]/80 dark:bg-[#3b1803]/85 border border-white/70 dark:border-[#9e4708]/65 shadow-2xl p-4 space-y-4 max-h-[65vh] overflow-y-auto">
              {totalHomeSearchMatches === 0 ? (
                <div className="py-5 text-center text-xs font-semibold opacity-75">
                  No apps, campaigns, or maps matched &ldquo;{homeSearchQuery.trim()}&rdquo;.
                </div>
              ) : (
                <>
                  {homeSearchResults.apps.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[10px] font-black uppercase tracking-wider opacity-70 px-1">
                        Apps &amp; Tools
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {homeSearchResults.apps.map((item) => {
                          const IconComp = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setHomeSearchFocused(false);
                                item.onClick();
                              }}
                              className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/40 hover:bg-white/60 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border border-white/60 dark:border-white/20 flex items-center gap-2.5 text-left transition cursor-pointer"
                            >
                              <IconComp className={`w-4 h-4 shrink-0 ${item.iconColor}`} />
                              <div className="min-w-0">
                                <div className="text-xs font-black truncate">{item.title}</div>
                                <div className="text-[10px] opacity-75 truncate">{item.subtitle}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {homeSearchResults.campaigns.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[10px] font-black uppercase tracking-wider opacity-70 px-1">
                        Campaigns
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {homeSearchResults.campaigns.map((camp) => (
                          <button
                            key={camp.id}
                            type="button"
                            onClick={() => {
                              setHomeSearchFocused(false);
                              camp.onClick();
                            }}
                            className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/40 hover:bg-white/60 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border border-white/60 dark:border-white/20 flex items-center justify-between gap-2 text-left transition cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-black truncate">{camp.title}</div>
                              <div className="text-[10px] opacity-75 truncate">{camp.subtitle}</div>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 opacity-70 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {homeSearchResults.yourMaps.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[10px] font-black uppercase tracking-wider opacity-70 px-1">
                        Your Maps
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {homeSearchResults.yourMaps.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              setHomeSearchFocused(false);
                              onPlayMap(m);
                            }}
                            className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/40 hover:bg-white/60 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border border-white/60 dark:border-white/20 flex items-center justify-between gap-2.5 text-left transition cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-black truncate">{m.title}</div>
                              <div className="text-[10px] opacity-75 truncate">
                                {m.theme} · {m.difficulty}
                              </div>
                            </div>
                            <span className={`px-2.5 py-1 rounded-xl ${primaryActionBtn} text-[10px] font-black inline-flex items-center gap-1 shrink-0`}>
                              <Play className="w-3 h-3 fill-current" />
                              <span>Play</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {homeSearchResults.communityMaps.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[10px] font-black uppercase tracking-wider opacity-70 px-1">
                        Community &amp; Official Maps
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {homeSearchResults.communityMaps.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              setHomeSearchFocused(false);
                              onPlayMap(m);
                            }}
                            className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/40 hover:bg-white/60 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border border-white/60 dark:border-white/20 flex items-center justify-between gap-2.5 text-left transition cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-black truncate">{m.title}</div>
                              <div className="text-[10px] opacity-75 truncate">
                                By {formatMapAuthors(m)} · {m.theme}
                              </div>
                            </div>
                            <span className={`px-2.5 py-1 rounded-xl ${primaryActionBtn} text-[10px] font-black inline-flex items-center gap-1 shrink-0`}>
                              <Play className="w-3 h-3 fill-current" />
                              <span>Play</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* My Feed: Personalized Recommendations at the Top of Home */}
        {!hideMyFeed && (
        <section className="rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/10 border border-white/60 dark:border-white/20 text-[#b34d00] dark:text-[#ffae52] shrink-0">
                <Target className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-black tracking-tight truncate">My Feed</h2>
                <p className="text-xs opacity-75 truncate">
                  {FEED_CATEGORIES.find((c) => c.id === feedCategory)?.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setMyFeedHidden(true);
                }}
                className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/30 hover:bg-white/50 dark:bg-white/10 dark:hover:bg-white/20 border border-white/55 dark:border-white/20 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                title="Hide My Feed from pages (re-enable in Settings)"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Hide</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onOpenExplore();
                }}
                className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/10 dark:hover:bg-white/20 border border-white/55 dark:border-white/20 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <span>Open Full Feed</span>
                <ArrowRight className="w-3.5 h-3.5" />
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
                      ? primaryActionBtn
                      : 'backdrop-blur-xl bg-white/30 hover:bg-white/50 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border-white/55 dark:border-white/20'
                  }`}
                >
                  {renderFeedCategoryIcon(cat.id)}
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {myFeedRecommendations.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {myFeedRecommendations.map((item) => {
                const m = item.map;
                const isFav = isFeedFavoriteMap(m.id);
                return (
                  <div
                    key={m.id}
                    onClick={() => {
                      sounds.playClick();
                      onPlayMap(m);
                    }}
                    className="group rounded-3xl backdrop-blur-2xl bg-white/30 hover:bg-white/48 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/60 dark:border-white/20 p-4 flex flex-col justify-between gap-3.5 shadow-md hover:shadow-xl transition cursor-pointer"
                  >
                    <div className="space-y-3">
                      <div className="relative rounded-2xl overflow-hidden border border-white/55 dark:border-white/20">
                        <MapThumbnail map={m} className="w-full h-36 object-cover group-hover:scale-[1.02] transition" />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            sounds.playCoin();
                            toggleFeedFavoriteMap(m);
                          }}
                          title={isFav ? 'Remove from favorites' : 'Favorite map for My Feed'}
                          className={`absolute top-2.5 right-2.5 p-2 rounded-xl backdrop-blur-xl border transition cursor-pointer ${
                            isFav
                              ? 'bg-amber-500/80 border-amber-200/70 text-white'
                              : 'bg-slate-950/35 hover:bg-slate-950/55 border-white/35 text-white'
                          }`}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-base font-black tracking-tight truncate group-hover:text-[#b34d00] dark:group-hover:text-[#ffae52] transition">
                          {m.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] opacity-80">
                          <span>{m.theme || 'Grassland'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{m.difficulty || 'Normal'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.primaryTag}</span>
                        </div>
                        <p className="text-[11px] opacity-75 truncate">{item.reason}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/40 dark:border-white/15">
                      <span className="text-[11px] opacity-75 truncate">
                        By {formatMapAuthors(m)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          sounds.playClick();
                          onPlayMap(m);
                        }}
                        className={`px-4 py-2 rounded-xl ${primaryActionBtn} text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer shrink-0`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Quick Play</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-8 text-center text-xs opacity-75">
              You have played all available maps in your feed right now. Check Explore for more levels as they are published.
            </div>
          )}
        </section>
        )}

        <section className="rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 p-5 sm:p-7 shadow-xl space-y-6">
          {/* Primary Home Actions: Play, Create, Community Maps, Daily Generated Maps */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setLevelPickerView('choice');
                setShowLevelPicker(true);
              }}
              className="group p-4 rounded-2xl backdrop-blur-2xl bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 border border-white/55 dark:border-[#ffae52]/40 text-left shadow-md hover:-translate-y-0.5 transition cursor-pointer flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl backdrop-blur-xl bg-white/35 border border-white/50 flex items-center justify-center shrink-0">
                  <Play className="w-5 h-5 fill-current" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-black tracking-tight">Play</div>
                  <div className="text-xs opacity-80 truncate">Pick a level or world</div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 opacity-70 group-hover:translate-x-0.5 transition shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowCreatePicker(true);
              }}
              className="group p-4 rounded-2xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 text-left shadow-sm hover:-translate-y-0.5 transition cursor-pointer flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl backdrop-blur-xl bg-white/40 dark:bg-white/10 border border-white/55 dark:border-white/20 flex items-center justify-center text-[#b34d00] dark:text-[#ffae52] shrink-0">
                  <Plus className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-black tracking-tight">Create</div>
                  <div className="text-xs opacity-75 truncate">Build maps &amp; add-ons</div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 opacity-50 group-hover:translate-x-0.5 transition shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onOpenExplore();
              }}
              className="group p-4 rounded-2xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 text-left shadow-sm hover:-translate-y-0.5 transition cursor-pointer flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl backdrop-blur-xl bg-white/40 dark:bg-white/10 border border-white/55 dark:border-white/20 flex items-center justify-center text-[#b34d00] dark:text-[#ffae52] shrink-0">
                  <Compass className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-black tracking-tight">Community Maps</div>
                  <div className="text-xs opacity-75 truncate">Browse player levels</div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 opacity-50 group-hover:translate-x-0.5 transition shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                if (todayDaily?.map) {
                  onPlayMap(todayDaily.map);
                } else {
                  setShowDailyHistoryModal(true);
                }
              }}
              className="group p-4 rounded-2xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 text-left shadow-sm hover:-translate-y-0.5 transition cursor-pointer flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl backdrop-blur-xl bg-amber-500/20 border border-amber-300/50 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-black tracking-tight truncate">
                    Daily Generated Maps
                  </div>
                  <div className="text-xs opacity-75 truncate">
                    {todayDaily ? todayDaily.title : 'Cloud daily map'}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 opacity-50 group-hover:translate-x-0.5 transition shrink-0" />
            </button>
          </div>

          {/* Cubio Mini Games Button */}
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onOpenMiniGames?.();
            }}
            className="group w-full p-4 rounded-2xl bg-[#ffa64d] hover:bg-[#ff9429] dark:bg-[#a64800] dark:hover:bg-[#cc5c00] border-2 border-[#b34d00] dark:border-[#ff9429] outline-2 outline-offset-2 outline-[#ff9429] dark:outline-[#5e2700] text-[#291002] dark:text-[#fff4e6] text-left shadow-sm hover:-translate-y-0.5 transition cursor-pointer flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#ffc285] dark:bg-[#291002] border-2 border-[#291002] dark:border-[#ffae52] flex items-center justify-center shrink-0">
                <SquareSoccerBallIcon className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-black tracking-tight truncate">
                  Cubio Mini Games
                </div>
                <div className="text-xs font-bold opacity-80 truncate">
                  Square Soccer Keeper
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 opacity-80 group-hover:translate-x-0.5 transition shrink-0" />
          </button>

          {/* Featured Daily Generated Cloud Map Showcase */}
          <div className="rounded-3xl backdrop-blur-2xl bg-white/25 dark:bg-white/[0.06] border border-white/55 dark:border-white/20 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl backdrop-blur-xl bg-amber-500/20 border border-amber-300/45 text-amber-800 dark:text-amber-300">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] font-black uppercase tracking-wider opacity-75">
                    Today&apos;s Daily Generated Map
                  </div>
                  <h2 className="text-lg sm:text-xl font-black tracking-tight">
                    {todayDaily ? todayDaily.title : 'Preparing Today Daily Level...'}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowDailyHistoryModal(true);
                }}
                className="px-3.5 py-2 rounded-xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/20 text-xs font-bold transition cursor-pointer"
              >
                All Daily Maps{dailyHistory.length > 0 ? ` (${dailyHistory.length})` : ''}
              </button>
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
                    <span className="px-2.5 py-0.5 rounded-full backdrop-blur-md bg-white/40 dark:bg-white/10 border border-white/55 dark:border-white/20 text-[11px] font-bold">
                      Theme: {todayDaily.map.theme}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full backdrop-blur-md bg-amber-500/20 border border-amber-400/45 text-[11px] font-black">
                      {todayDaily.map.difficulty}
                    </span>
                    {todayDaily.meta.mechanicName && (
                      <span className="px-2.5 py-0.5 rounded-full backdrop-blur-md bg-white/40 dark:bg-white/10 border border-white/55 dark:border-white/20 text-[11px] font-bold">
                        Mechanic: {todayDaily.meta.mechanicName}
                      </span>
                    )}
                  </div>

                  {todayDaily.meta.twist && (
                    <p className="text-xs font-semibold opacity-85">
                      Twist: {todayDaily.meta.twist}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onPlayMap(todayDaily.map);
                      }}
                      className={`px-5 py-2.5 rounded-2xl ${primaryActionBtn} text-xs font-black flex items-center gap-2 shadow-md transition cursor-pointer`}
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Play {todayDaily.title}</span>
                    </button>
                    <span className="px-3 py-2 rounded-xl backdrop-blur-md bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20 text-[11px] font-bold">
                      Plays: {todayDaily.map.playCount || 0} / Clears: {todayDaily.map.clearCount || 0}
                    </span>
                    {todayDaily.map.worldRecordTimeMs && todayDaily.map.worldRecordTimeMs > 0 && (
                      <span className="px-3 py-2 rounded-xl backdrop-blur-md bg-amber-500/15 border border-amber-400/45 text-[11px] font-bold flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5" />
                        WR: {formatRecordTimeMs(todayDaily.map.worldRecordTimeMs)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-5 text-xs font-semibold opacity-75 flex items-center gap-2">
                <RefreshCw className={`w-4 h-4 ${dailyLoading ? 'animate-spin' : ''}`} />
                <span>
                  {dailyLoading
                    ? 'Generating or loading today cloud daily level...'
                    : 'Daily level ready soon.'}
                </span>
              </div>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider opacity-65">
                Apps &amp; Tools
              </h2>
              {customizingShortcuts && (
                <span className="text-[11px] font-semibold opacity-75">
                  Drag to reorder, pin apps to the grid, or move extras to Other Apps
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!customizingShortcuts && secondaryAppGridItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setShowMoreApps(true);
                  }}
                  className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/30 hover:bg-white/50 dark:bg-white/10 dark:hover:bg-white/20 border border-white/55 dark:border-white/20 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add App</span>
                </button>
              )}
              {customizingShortcuts &&
                (shortcutPrefs.order.length > 0 ||
                  shortcutPrefs.hiddenIds.length > 0 ||
                  shortcutPrefs.pinnedIds !== undefined) && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    resetHomeShortcutsPreferences();
                  }}
                  className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/30 hover:bg-white/50 dark:bg-white/10 dark:hover:bg-white/20 border border-white/55 dark:border-white/20 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Default</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setCustomizingShortcuts((prev) => !prev);
                  setDraggingShortcutId(null);
                  setDragOverShortcutId(null);
                }}
                className={`px-2.5 py-1 rounded-xl backdrop-blur-xl border text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                  customizingShortcuts
                    ? `${primaryActionBtn}`
                    : 'bg-white/30 hover:bg-white/50 dark:bg-white/10 dark:hover:bg-white/20 border-white/55 dark:border-white/20'
                }`}
              >
                {customizingShortcuts ? <Check className="w-3 h-3" /> : <Sliders className="w-3 h-3" />}
                <span>{customizingShortcuts ? 'Done Customizing' : 'Customize Grid'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  myMapsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="text-xs font-semibold opacity-70 hover:opacity-100 underline-offset-2 hover:underline cursor-pointer"
              >
                Jump to Your Maps ({userMaps.length})
              </button>
            </div>
          </div>

          {customizingShortcuts ? (
            <div className="space-y-3">
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider opacity-70 px-0.5">
                  Pinned on Grid ({primaryAppGridItems.length})
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
                  {primaryAppGridItems.map((item, idx) => {
                    const IconComp = item.icon;
                    const canModify = item.id !== 'settings';
                    const isDragging = draggingShortcutId === item.id;
                    const isDropTarget = dragOverShortcutId === item.id && draggingShortcutId !== item.id;
                    return (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggingShortcutId(item.id);
                          try {
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', item.id);
                          } catch {}
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragOverShortcutId !== item.id) setDragOverShortcutId(item.id);
                        }}
                        onDragLeave={() => {
                          if (dragOverShortcutId === item.id) setDragOverShortcutId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const srcId = draggingShortcutId || e.dataTransfer?.getData('text/plain') || '';
                          setDraggingShortcutId(null);
                          setDragOverShortcutId(null);
                          if (srcId && srcId !== item.id) {
                            sounds.playClick();
                            commitShortcutOrder(
                              moveHomeShortcutInOrder(currentOrderedShortcutIds, srcId, item.id)
                            );
                          }
                        }}
                        onDragEnd={() => {
                          setDraggingShortcutId(null);
                          setDragOverShortcutId(null);
                        }}
                        className={`rounded-2xl backdrop-blur-xl bg-white/32 dark:bg-white/[0.1] border px-3 py-2.5 shadow-sm transition flex flex-col justify-between gap-2 min-w-0 cursor-grab active:cursor-grabbing ${
                          isDragging
                            ? 'opacity-50 border-[#ff9429]'
                            : isDropTarget
                            ? 'border-[#ff9429] ring-2 ring-[#ff9429]/50 bg-white/50 dark:bg-white/15'
                            : 'border-white/60 dark:border-white/20'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <IconComp className={`w-4 h-4 shrink-0 ${item.iconColor}`} />
                          <span className="text-xs font-bold tracking-tight truncate">
                            {item.title}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                sounds.playClick();
                                commitShortcutOrder(
                                  moveHomeShortcutInOrder(currentOrderedShortcutIds, item.id, 'prev')
                                );
                              }}
                              aria-label={`Move ${item.title} earlier`}
                              title="Move earlier"
                              className="p-1 rounded-lg backdrop-blur-xl bg-white/35 hover:bg-white/60 dark:bg-white/10 dark:hover:bg-white/20 border border-white/50 dark:border-white/15 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ChevronLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === primaryAppGridItems.length - 1}
                              onClick={() => {
                                sounds.playClick();
                                commitShortcutOrder(
                                  moveHomeShortcutInOrder(currentOrderedShortcutIds, item.id, 'next')
                                );
                              }}
                              aria-label={`Move ${item.title} later`}
                              title="Move later"
                              className="p-1 rounded-lg backdrop-blur-xl bg-white/35 hover:bg-white/60 dark:bg-white/10 dark:hover:bg-white/20 border border-white/50 dark:border-white/15 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                          {canModify ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  commitToggleShortcutPinned(item.id);
                                }}
                                aria-label={`Move ${item.title} to Other Apps`}
                                title="Move to Other Apps"
                                className="px-1.5 py-1 rounded-lg backdrop-blur-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <PinOff className="w-3 h-3" />
                                <span className="hidden sm:inline">Unpin</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  commitToggleShortcutHidden(item.id);
                                }}
                                aria-label={`Hide ${item.title}`}
                                title="Hide app"
                                className="p-1 rounded-lg backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/45 text-rose-900 dark:text-rose-200 cursor-pointer"
                              >
                                <EyeOff className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[10px] font-bold opacity-60 pr-0.5">Always pinned</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 sm:p-4 rounded-2xl backdrop-blur-2xl bg-white/24 dark:bg-white/[0.06] border border-white/55 dark:border-white/20 space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider opacity-70 px-0.5">
                  Other Apps ({secondaryAppGridItems.length}) — Add to Grid
                </div>
                {secondaryAppGridItems.length === 0 ? (
                  <p className="text-xs opacity-65 px-0.5">
                    Every app is pinned to your grid right now. Unpin any tile above to move it here.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                    {secondaryAppGridItems.map((item) => {
                      const IconComp = item.icon;
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl backdrop-blur-xl bg-white/28 dark:bg-white/[0.07] border border-white/55 dark:border-white/15 px-2.5 py-2 flex items-center justify-between gap-1.5 min-w-0"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <IconComp className={`w-3.5 h-3.5 shrink-0 ${item.iconColor}`} />
                            <span className="text-[11px] font-bold tracking-tight truncate">
                              {item.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                commitToggleShortcutPinned(item.id);
                              }}
                              aria-label={`Add ${item.title} to grid`}
                              title="Add to grid"
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer ${primaryActionBtn}`}
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                commitToggleShortcutHidden(item.id);
                              }}
                              aria-label={`Hide ${item.title}`}
                              title="Hide app"
                              className="p-1 rounded-lg backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/45 text-rose-900 dark:text-rose-200 cursor-pointer"
                            >
                              <EyeOff className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {primaryAppGridItems.map((item) => {
                  const IconComp = item.icon;
                  const badgeCount = 'badgeCount' in item ? item.badgeCount || 0 : 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      title={item.subtitle}
                      className="group rounded-2xl backdrop-blur-xl bg-white/28 hover:bg-white/48 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border border-white/55 dark:border-white/20 px-3.5 py-3 text-left shadow-sm transition cursor-pointer flex items-center justify-between gap-2 min-w-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-1.5 rounded-xl bg-white/40 dark:bg-white/10 border border-white/50 dark:border-white/15 shrink-0">
                          <IconComp className={`w-4 h-4 ${item.iconColor}`} />
                        </div>
                        <span className="text-xs font-bold tracking-tight truncate">
                          {item.title}
                        </span>
                      </div>
                      {badgeCount > 0 && (
                        <span className={`px-1.5 py-0.5 rounded-lg ${primaryActionBtn} text-[10px] font-bold tabular-nums shrink-0`}>
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
                {secondaryAppGridItems.length > 0 && (
                  <button
                    type="button"
                    aria-expanded={showMoreApps}
                    onClick={() => {
                      sounds.playClick();
                      setShowMoreApps((prev) => !prev);
                    }}
                    title={
                      showMoreApps
                        ? 'Hide Other Apps'
                        : `View ${secondaryAppGridItems.length} unpinned apps and add them to your grid`
                    }
                    className={`group rounded-2xl backdrop-blur-xl border px-3.5 py-3 text-left shadow-sm transition cursor-pointer flex items-center justify-between gap-2 min-w-0 ${
                      showMoreApps
                        ? `${primaryActionBtn}`
                        : 'bg-white/28 hover:bg-white/48 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border-white/55 dark:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`p-1.5 rounded-xl border shrink-0 ${
                          showMoreApps
                            ? 'bg-white/25 border-white/35'
                            : 'bg-white/40 dark:bg-white/10 border-white/50 dark:border-white/15'
                        }`}
                      >
                        <MoreHorizontal className={`w-4 h-4 ${showMoreApps ? '' : softIconTone}`} />
                      </div>
                      <span className="text-xs font-bold tracking-tight truncate">
                        {showMoreApps ? 'Other Apps' : `Other Apps (${secondaryAppGridItems.length})`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {!showMoreApps && secondaryBadgeTotal > 0 && (
                        <span className={`px-1.5 py-0.5 rounded-lg ${primaryActionBtn} text-[10px] font-bold tabular-nums`}>
                          {secondaryBadgeTotal}
                        </span>
                      )}
                      {showMoreApps ? (
                        <ChevronUp className="w-3.5 h-3.5 opacity-80" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                      )}
                    </div>
                  </button>
                )}
              </div>

              {showMoreApps && secondaryAppGridItems.length > 0 && (
                <div className="p-3 sm:p-4 rounded-2xl backdrop-blur-2xl bg-white/24 dark:bg-white/[0.06] border border-white/55 dark:border-white/20 shadow-md space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider opacity-65">
                        Other Apps ({secondaryAppGridItems.length})
                      </span>
                      <span className="text-[11px] opacity-60">
                        Unpinned apps. Tap Pin to add any app to your main grid.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setShowMoreApps(false);
                      }}
                      className="text-[11px] font-semibold opacity-65 hover:opacity-100 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                    {secondaryAppGridItems.map((item) => {
                      const IconComp = item.icon;
                      const badgeCount = 'badgeCount' in item ? item.badgeCount || 0 : 0;
                      return (
                        <div
                          key={item.id}
                          className="group rounded-xl backdrop-blur-xl bg-white/28 hover:bg-white/46 dark:bg-white/[0.07] dark:hover:bg-white/[0.14] border border-white/55 dark:border-white/15 px-2.5 py-2 shadow-sm transition flex items-center justify-between gap-1.5 min-w-0"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreApps(false);
                              item.onClick();
                            }}
                            title={item.subtitle}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <IconComp className={`w-3.5 h-3.5 shrink-0 ${item.iconColor}`} />
                            <span className="text-[11px] font-bold tracking-tight truncate">
                              {item.title}
                            </span>
                            {badgeCount > 0 && (
                              <span className={`px-1.5 py-0.5 rounded-lg ${primaryActionBtn} text-[9px] font-bold tabular-nums shrink-0 ml-auto`}>
                                {badgeCount}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              sounds.playClick();
                              commitToggleShortcutPinned(item.id);
                            }}
                            aria-label={`Pin ${item.title} to grid`}
                            title="Pin to grid"
                            className="p-1.5 rounded-lg backdrop-blur-xl bg-white/40 hover:bg-[#ff9429]/75 dark:bg-white/10 dark:hover:bg-[#cc5c00]/80 border border-white/55 dark:border-white/20 text-slate-800 dark:text-slate-100 transition cursor-pointer shrink-0"
                          >
                            <Pin className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {customizingShortcuts && hiddenAppGridItems.length > 0 && (
            <div className="p-3 rounded-2xl backdrop-blur-2xl bg-white/25 dark:bg-white/[0.06] border border-white/55 dark:border-white/20 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                Hidden Shortcuts ({hiddenAppGridItems.length}) — Click to Restore
              </div>
              <div className="flex flex-wrap gap-1.5">
                {hiddenAppGridItems.map((item) => {
                  const IconComp = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        commitToggleShortcutHidden(item.id);
                      }}
                      className="px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-white/35 hover:bg-white/60 dark:bg-white/10 dark:hover:bg-white/20 border border-white/55 dark:border-white/20 text-[11px] font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <IconComp className={`w-3.5 h-3.5 ${item.iconColor}`} />
                      <span>{item.title}</span>
                      <Eye className="w-3 h-3 opacity-75 ml-0.5" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section
          ref={myMapsSectionRef}
          id="my-maps-section"
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch"
        >
          <div className="lg:col-span-5 flex flex-col max-h-[460px] rounded-3xl backdrop-blur-2xl bg-white/25 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 shadow-lg overflow-hidden">
            <div className="p-4 border-b border-white/40 dark:border-white/15 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/20 text-[#b34d00] dark:text-[#ffae52] shrink-0">
                  <Compass className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold tracking-tight truncate">
                    Random 5 Maps
                  </h2>
                  <p className="text-[11px] opacity-70 truncate">
                    Jump right into 5 random levels
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleShuffleFive}
                disabled={loadingRandomMaps}
                className="px-3 py-2 rounded-xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/20 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                title="Pick 5 new random maps"
              >
                <Shuffle className={`w-3.5 h-3.5 ${loadingRandomMaps ? 'animate-spin' : ''}`} />
                <span>Shuffle</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {visibleRandomFiveMaps.map((m) => (
                <div
                  key={m.id}
                  onClick={() => {
                    sounds.playClick();
                    onPlayMap(m);
                  }}
                  className="p-3 rounded-2xl backdrop-blur-xl bg-white/30 hover:bg-white/50 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/55 dark:border-white/20 flex items-center justify-between gap-3 transition cursor-pointer group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold group-hover:text-[#b34d00] dark:group-hover:text-[#ffae52] transition truncate">
                      {m.title || 'Untitled Map'}
                    </div>
                    <div className="text-[11px] opacity-70 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span>{m.theme || 'Grassland'}</span>
                      <span>·</span>
                      <span>{m.difficulty || 'Normal'}</span>
                      <span>·</span>
                      <span className="truncate max-w-[140px]">
                        {getMapAuthorList(m).length > 1
                          ? `Made by ${formatMapAuthors(m)}`
                          : `By ${m.authorName || 'Creator'}`}
                      </span>
                      {getMapAuthorList(m).some((a) => isOfficialCubioUser(a.name, a.id)) && (
                        <OfficialTag size="xs" />
                      )}
                      {getMapAuthorList(m).some((a) => isBtUser(a.name, a.id)) && (
                        <BtTag size="xs" />
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      sounds.playClick();
                      onPlayMap(m);
                    }}
                    className={`px-3 py-1.5 rounded-xl ${primaryActionBtn} text-xs font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0`}
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Play</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col max-h-[460px] rounded-3xl backdrop-blur-2xl bg-white/25 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 shadow-lg overflow-hidden">
            <div className="p-4 border-b border-[#ffaa55]/50 dark:border-[#9e4708]/45 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#ffa64d]/35 dark:bg-[#5c2705]/70 border border-[#ff9429]/50 dark:border-[#9e4708]/50 text-[#b34d00] dark:text-[#ffae52]">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold tracking-tight">Your Maps</h2>
                    <span className="text-xs font-semibold text-[#b34d00] dark:text-[#ffae52] tabular-nums">
                      ({userMaps.length})
                    </span>
                  </div>
                  <p className="text-[11px] opacity-70">
                    All the maps you made
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    loadUserMaps();
                  }}
                  disabled={loadingUserMaps}
                  className="p-2 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/75 dark:bg-[#291002]/70 dark:hover:bg-[#4d2004]/80 border border-white/70 dark:border-[#9e4708]/50 transition cursor-pointer shrink-0"
                  title="Refresh maps"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingUserMaps ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setShowCreatePicker(true);
                  }}
                  className={`px-3 py-2 rounded-xl ${primaryActionBtn} text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0`}
                >
                  <Plus className="w-4 h-4" />
                  <span>Create</span>
                </button>
              </div>
            </div>

            <div className="px-4 py-2.5 border-b border-[#ffaa55]/45 dark:border-[#9e4708]/40 bg-[#ffc285]/45 dark:bg-[#291002]/55 shrink-0">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 opacity-50 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={mapQuery}
                  onChange={(e) => setMapQuery(e.target.value)}
                  placeholder="Search your maps by title, theme, or difficulty..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl backdrop-blur-xl bg-white/60 dark:bg-[#291002]/75 border border-white/70 dark:border-[#9e4708]/50 focus:border-[#ff9429] text-xs placeholder-[#291002]/45 dark:placeholder-[#fff4e6]/35 focus:outline-none transition"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {loadingUserMaps && userMaps.length === 0 ? (
                <div className="py-10 text-center text-xs opacity-70 flex flex-col items-center gap-2">
                  <RefreshCw className="w-5 h-5 text-[#b34d00] dark:text-[#ffae52] animate-spin" />
                  <span>Loading your maps...</span>
                </div>
              ) : filteredUserMaps.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-3">
                  <div className="text-sm font-semibold">
                    {mapQuery.trim()
                      ? 'No maps match that search.'
                      : 'You have not saved any maps yet.'}
                  </div>
                  <p className="text-xs opacity-70 max-w-sm mx-auto">
                    {mapQuery.trim()
                      ? 'Try clearing the search box to see all your saved maps.'
                      : 'Click Create to build your first level or import a .cag map.'}
                  </p>
                  {!mapQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setShowCreatePicker(true);
                      }}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl ${primaryActionBtn} text-xs font-semibold transition cursor-pointer`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create Map</span>
                    </button>
                  )}
                </div>
              ) : (
                filteredUserMaps.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => {
                      sounds.playClick();
                      if (onStartEditor) onStartEditor(m);
                      else onOpenWorkshop?.();
                    }}
                    className="p-3 rounded-2xl backdrop-blur-xl bg-white/30 hover:bg-white/50 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/55 dark:border-white/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition cursor-pointer group"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold group-hover:text-[#b34d00] dark:group-hover:text-[#ffae52] transition truncate">
                        {m.title || 'Untitled Map'}
                      </div>
                      <div className="text-[11px] opacity-70 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>{m.theme}</span>
                        <span>·</span>
                        <span>{m.difficulty}</span>
                        <span>·</span>
                        <span className="tabular-nums">{m.elements.length} elements</span>
                        <span>·</span>
                        <span
                          className={
                            m.verified
                              ? 'text-[#994200] dark:text-[#ffae52] font-medium'
                              : 'text-[#b34d00]/85 dark:text-[#ffa64d]/85 font-medium'
                          }
                        >
                          {m.verified ? 'Verified' : 'Draft'}
                        </span>
                        {pendingPublishIds.includes(m.id) && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg backdrop-blur-md bg-[#ffa64d]/30 dark:bg-[#5c2705]/70 border border-[#ff9429]/50 dark:border-[#9e4708]/50 text-[#291002] dark:text-[#ffe0bd] text-[10px] font-semibold">
                              <Cloud className="w-2.5 h-2.5" />
                              <span>Waiting for Internet to Publish</span>
                            </span>
                          </>
                        )}
                        {m.worldRecordTimeMs && m.worldRecordTimeMs > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-[#994200] dark:text-[#ffae52] font-mono font-medium">
                              WR {formatRecordTimeMs(m.worldRecordTimeMs)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          sounds.playClick();
                          onPlayMap(m);
                        }}
                        className={`px-3 py-1.5 rounded-xl ${primaryActionBtn} text-xs font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0`}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Play</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          sounds.playClick();
                          if (onStartEditor) onStartEditor(m);
                          else onOpenWorkshop?.();
                        }}
                        className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/20 text-xs font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteMap(e, m.id)}
                        className="p-1.5 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-[#ff9429]/30 dark:bg-[#291002]/70 dark:hover:bg-[#5c2705]/70 opacity-75 hover:opacity-100 border border-white/70 dark:border-[#9e4708]/50 transition cursor-pointer shrink-0"
                        title="Delete map"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {!isNativeApk() && !isMobileOrNative && (
          <section
            data-web-only="true"
            className="hidden md:flex rounded-2xl backdrop-blur-2xl bg-white/25 dark:bg-white/[0.07] border border-white/55 dark:border-white/15 px-4 py-3 flex-wrap items-center justify-between gap-2.5 shadow-sm"
          >
            <span className="text-[11px] font-black uppercase tracking-wider opacity-70 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              <span>Other Links</span>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: 'cubioplay.vercel.app', href: 'https://cubioplay.vercel.app' },
                { label: 'levelcraft.ai.studio', href: 'https://levelcraft.ai.studio' },
                { label: 'cubioplay.com', href: 'https://cubioplay.com' },
                { label: 'cubioplay.onrender.com', href: 'https://cubioplay.onrender.com/' },
                { label: 'cubioplay.netlify.app', href: 'https://cubioplay.netlify.app/' },
              ].map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/30 hover:bg-white/50 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border border-white/55 dark:border-white/20 text-[11px] font-semibold inline-flex items-center gap-1 transition"
                >
                  <span>{link.label}</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
              ))}
            </div>
          </section>
        )}
        </div>
      </main>

      {createPortal(
        <>
          {showPinPicker && (
            <div
              className="fixed inset-0 z-40 flex items-center justify-center p-4 backdrop-blur-xl bg-[#1a0901]/65"
              onClick={() => setShowPinPicker(false)}
            >
          <div
            className="w-full max-w-xl rounded-3xl backdrop-blur-3xl bg-[#ffd9b3]/95 dark:bg-[#291002]/95 border border-[#ffaa55]/70 dark:border-[#9e4708]/60 p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#ffa64d]/35 dark:bg-[#5c2705]/70 border border-[#ff9429]/50 dark:border-[#9e4708]/50 text-[#b34d00] dark:text-[#ffae52]">
                  <Pin className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-lg font-bold">Pin Your Homescreen</h2>
                  <p className="text-xs opacity-70">
                    Pick which view opens automatically when you visit the root homepage
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPinPicker(false)}
                className="p-2 rounded-2xl bg-white/50 dark:bg-[#3b1803]/70 hover:bg-white/70 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PINNED_HOME_OPTIONS.map((option) => {
                const isActive = pinnedHome === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setPinnedHomescreen(option.id);
                    }}
                    className={`p-3.5 rounded-2xl backdrop-blur-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                      isActive
                        ? `${primaryActionBtn} border-[#ff9429]/70 shadow-sm`
                        : 'bg-white/50 hover:bg-white/70 dark:bg-[#3b1803]/65 dark:hover:bg-[#4d2004]/80 border-white/65 dark:border-[#9e4708]/45'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{option.label}</div>
                      <div className={`text-[11px] truncate ${isActive ? 'opacity-85' : 'opacity-70'}`}>
                        {option.description}
                      </div>
                    </div>
                    {isActive && <Pin className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {showLevelPicker && (
        <div
          className={`fixed inset-0 z-40 w-screen h-screen overflow-y-auto backdrop-blur-2xl ${
            levelPickerView === 'paperwhite'
              ? 'bg-white/75 dark:bg-zinc-950/75 text-zinc-900 dark:text-zinc-100'
              : levelPickerView === 'newworld'
              ? 'bg-fuchsia-950/75 text-white'
              : levelPickerView === 'retro'
              ? 'bg-[#9bbc0f]/82 dark:bg-[#0f380f]/85 text-[#0f380f] dark:text-[#9bbc0f]'
              : 'bg-[#ffd9b3]/72 dark:bg-[#291002]/78'
          }`}
        >
          <div className="w-full max-w-7xl mx-auto min-h-full p-5 sm:p-8 space-y-6">
            {levelPickerView === 'choice' && (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <DancingAvatar avatar={cubioAvatar} size={38} />
                    <div>
                      <h2 className="text-lg font-bold">Play Cubio</h2>
                      <p className="text-xs opacity-75">
                        Choose Cubio, Cubio PaperWhite, Cubio New World, or Cubio Retro
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLevelPicker(false);
                      if (forceRetroOpen) onExitRetroRoute?.();
                    }}
                    className="p-2 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-[#3b1803]/70 hover:bg-white/70 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setLevelPickerView('cubio');
                    }}
                    className="group rounded-3xl backdrop-blur-2xl bg-white/50 hover:bg-white/75 dark:bg-[#3b1803]/65 dark:hover:bg-[#4d2004]/80 border border-white/70 dark:border-[#9e4708]/55 p-5 flex flex-col justify-between gap-4 text-left shadow-sm transition cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="p-3 rounded-2xl backdrop-blur-xl bg-[#ffc285]/70 dark:bg-[#291002]/75 border border-[#ffaa55]/60 dark:border-[#9e4708]/50">
                        <DancingAvatar avatar={cubioAvatar} size={46} />
                      </div>
                      <span className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-[#ffa64d]/30 dark:bg-[#5c2705]/70 border border-[#ff9429]/50 text-[11px] font-bold">
                        {cubioMaps.length} {cubioMaps.length === 1 ? 'Level' : 'Levels'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-xl font-black tracking-tight">Cubio</h3>
                      <p className="text-xs opacity-75 leading-relaxed">
                        Featured showcase levels across the classic Cubio World.
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#ffaa55]/35 dark:border-[#9e4708]/40">
                      <span className="text-xs font-bold opacity-80">Featured Collection</span>
                      <span className={`px-3 py-1.5 rounded-xl ${primaryActionBtn} text-xs font-bold flex items-center gap-1.5`}>
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      let seenPwIntro = false;
                      try {
                        seenPwIntro = localStorage.getItem('cag_paperwhite_intro_seen_v1') === '1';
                      } catch {}
                      if (!seenPwIntro) {
                        setActiveCutscene('paperwhite_intro');
                      } else {
                        setLevelPickerView('paperwhite');
                      }
                    }}
                    className="group rounded-3xl backdrop-blur-2xl bg-white/75 hover:bg-white/95 dark:bg-zinc-900/70 dark:hover:bg-zinc-800/85 border border-zinc-400/60 dark:border-zinc-600/60 text-zinc-900 dark:text-zinc-100 p-5 flex flex-col justify-between gap-4 text-left shadow-sm transition cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="p-3 rounded-2xl backdrop-blur-xl bg-zinc-100/85 dark:bg-zinc-800/85 border border-zinc-400/70 dark:border-zinc-600/70 flex items-center justify-center w-[70px] h-[70px]">
                        <svg viewBox="0 0 36 36" className="w-10 h-10">
                          <rect x="6" y="7" width="24" height="24" rx="4" fill="#ffffff" stroke="#111827" strokeWidth="2.4" />
                          <rect x="12" y="13" width="3.5" height="6.5" rx="1" fill="#111827" />
                          <rect x="20.5" y="13" width="3.5" height="6.5" rx="1" fill="#111827" />
                          <path d="M12.5 23.5 Q18 27 23.5 23.5" fill="none" stroke="#111827" strokeWidth="2.2" strokeLinecap="round" />
                        </svg>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-zinc-900/10 dark:bg-white/10 border border-zinc-500/40 text-[11px] font-bold">
                        {paperWhiteClearedCount} / {PAPERWHITE_TOTAL_LEVELS} Cleared
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-xl font-black tracking-tight">Cubio PaperWhite</h3>
                      <p className="text-xs opacity-75 leading-relaxed">
                        100 monochrome white, grey, and charcoal pencil levels with a setup intro and 10 bosses.
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-zinc-400/40 dark:border-zinc-600/40">
                      <span className="text-xs font-bold opacity-80">100 Levels · 10 Bosses</span>
                      <span className="px-3 py-1.5 rounded-xl bg-orange-600 text-white dark:bg-orange-500 dark:text-white text-xs font-bold flex items-center gap-1.5">
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      let seenNwIntro = false;
                      try {
                        seenNwIntro = localStorage.getItem('cag_newworld_intro_seen_v1') === '1';
                      } catch {}
                      if (!seenNwIntro) {
                        setActiveCutscene('newworld_intro');
                      } else {
                        setLevelPickerView('newworld');
                      }
                    }}
                    className="group rounded-3xl backdrop-blur-2xl bg-gradient-to-br from-fuchsia-950/80 via-purple-950/80 to-slate-950/85 hover:from-fuchsia-900/85 hover:to-purple-900/85 border border-pink-400/45 text-white p-5 flex flex-col justify-between gap-4 text-left shadow-sm transition cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-pink-500/20 border border-pink-300/45 flex items-center justify-center w-[70px] h-[70px]">
                        <svg viewBox="0 0 40 40" className="w-12 h-12">
                          <defs>
                            <linearGradient id="nwCardPlanet" x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor="#f472b6" />
                              <stop offset="100%" stopColor="#9333ea" />
                            </linearGradient>
                          </defs>
                          <circle cx="20" cy="20" r="10.5" fill="url(#nwCardPlanet)" />
                          <ellipse cx="20" cy="20" rx="18" ry="5" transform="rotate(-20 20 20)" fill="none" stroke="#f9a8d4" strokeWidth="2.4" />
                        </svg>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-pink-500/25 border border-pink-300/40 text-[11px] font-bold text-pink-100">
                        {newWorldClearedCount} / {NEWWORLD_TOTAL_LEVELS} Cleared
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-xl font-black tracking-tight text-pink-100">Cubio New World</h3>
                      <p className="text-xs text-pink-100/80 leading-relaxed">
                        Take off from Cubio World through deep space to reach the New Cubio World.
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-pink-400/30">
                      <span className="text-xs font-bold text-pink-200/90">50 Levels · 5 Bosses</span>
                      <span className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 text-white text-xs font-bold flex items-center gap-1.5">
                        <span>Launch</span>
                        <Rocket className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setLevelPickerView('retro');
                      onEnterRetroRoute?.();
                    }}
                    className="group rounded-3xl backdrop-blur-2xl bg-[#9bbc0f]/65 hover:bg-[#9bbc0f]/85 dark:bg-[#0f380f]/80 dark:hover:bg-[#1a4d1a]/85 border border-[#306230]/75 dark:border-[#8bac0f]/55 text-[#0f380f] dark:text-[#9bbc0f] p-5 flex flex-col justify-between gap-4 text-left shadow-sm transition cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-[#8bac0f]/60 dark:bg-[#306230]/70 border border-[#0f380f]/45 dark:border-[#9bbc0f]/40 flex items-center justify-center w-[70px] h-[70px]">
                        <svg viewBox="0 0 36 36" className="w-11 h-11" shapeRendering="crispEdges">
                          <rect x="4" y="4" width="28" height="28" fill="#8bac0f" stroke="#0f380f" strokeWidth="2.5" />
                          <rect x="8" y="8" width="20" height="14" fill="#9bbc0f" stroke="#0f380f" strokeWidth="1.5" />
                          <rect x="14" y="11" width="8" height="8" fill="#306230" />
                          <rect x="15" y="13" width="2" height="2" fill="#9bbc0f" />
                          <rect x="19" y="13" width="2" height="2" fill="#9bbc0f" />
                          <rect x="16" y="16" width="4" height="2" fill="#9bbc0f" />
                          <rect x="9" y="25" width="4" height="2" fill="#0f380f" />
                          <rect x="10" y="24" width="2" height="4" fill="#0f380f" />
                          <rect x="22" y="25" width="2.5" height="2.5" fill="#0f380f" />
                          <rect x="25.5" y="23.5" width="2.5" height="2.5" fill="#0f380f" />
                        </svg>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-[#306230]/20 dark:bg-[#9bbc0f]/15 border border-[#306230]/50 dark:border-[#9bbc0f]/35 text-[11px] font-bold">
                        {retroClearedCount} / {RETRO_TOTAL_LEVELS} Cleared
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-xl font-black tracking-tight">Cubio Retro</h3>
                      <p className="text-xs opacity-80 leading-relaxed">
                        Handheld green-tone pixel adventure across 25 longer stages (1-1 to 5-5) and 5 unique bosses.
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#306230]/35 dark:border-[#8bac0f]/35">
                      <span className="text-xs font-bold opacity-85">25 Levels (1-1 to 5-5) · 5 Bosses</span>
                      <span className="px-3 py-1.5 rounded-xl bg-[#0f380f] text-[#9bbc0f] dark:bg-[#9bbc0f] dark:text-[#0f380f] text-xs font-bold flex items-center gap-1.5">
                        <span>Start</span>
                        <Gamepad2 className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>

                  {/* Zubio & Cubio Twin World Card */}
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setShowLevelPicker(false);
                      onOpenZubio?.();
                    }}
                    className="md:col-span-2 group rounded-3xl backdrop-blur-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left shadow-sm transition cursor-pointer"
                    style={{
                      background:
                        'linear-gradient(135deg, rgba(147,51,234,0.24), rgba(249,115,22,0.18))',
                      border: '1px solid rgba(192, 132, 252, 0.55)',
                    }}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className="p-2.5 rounded-2xl backdrop-blur-xl flex items-center gap-1.5 shrink-0"
                        style={{
                          backgroundColor: 'rgba(255, 255, 255, 0.16)',
                          border: '1px solid rgba(192, 132, 252, 0.55)',
                        }}
                      >
                        <DancingAvatar avatar={cubioAvatar} size={38} rank={0} />
                        <DancingAvatar avatar={zubioAvatar} size={42} rank={1} />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xl font-black tracking-tight">Zubio &amp; Cubio</h3>
                          <OfficialTag size="xs" variant="zubio" />
                        </div>
                        <p className="text-xs opacity-85 leading-relaxed">
                          Ordered world map path from Place 1 to Place 10. Play solo as purple Zubio or 2P split-screen as Cubio &amp; Zubio!
                        </p>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <span
                        className="px-2.5 py-1 rounded-xl backdrop-blur-md text-[11px] font-bold"
                        style={{
                          backgroundColor: 'rgba(147, 51, 234, 0.28)',
                          border: '1px solid rgba(192, 132, 252, 0.55)',
                          color: '#f3e8ff',
                        }}
                      >
                        Solo {zubioSoloClearedCount}/{ZUBIO_TOTAL_STAGES} · Twin {zubioTwinClearedCount}/{ZUBIO_TOTAL_STAGES}
                      </span>
                      <span
                        className="px-3.5 py-2 rounded-xl text-white text-xs font-black flex items-center gap-1.5 shadow-md"
                        style={{
                          background: 'linear-gradient(135deg, #a855f7, #f97316)',
                        }}
                      >
                        <span>Open /Zubio</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                </div>
              </>
            )}

            {levelPickerView === 'cubio' && (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setLevelPickerView('choice');
                      }}
                      className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/75 dark:bg-[#3b1803]/70 dark:hover:bg-[#4d2004]/85 border border-white/60 dark:border-[#9e4708]/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>
                    <div>
                      <h2 className="text-lg font-bold">Cubio Levels</h2>
                      <p className="text-xs opacity-70">Meet orange Cubio and play his featured world path</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowLevelPicker(false)}
                    className="p-2 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-[#3b1803]/70 hover:bg-white/70 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Hero Cubio Showcase shown right when Play Cubio Levels is opened */}
                <div
                  className="rounded-3xl backdrop-blur-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg"
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(249,115,22,0.24), rgba(234,88,12,0.12))',
                    border: '1px solid rgba(251, 146, 60, 0.55)',
                  }}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div
                      className="p-3 rounded-3xl backdrop-blur-xl shrink-0"
                      style={{
                        backgroundColor: 'rgba(249, 115, 22, 0.22)',
                        border: '1px solid rgba(251, 146, 60, 0.65)',
                        boxShadow: '0 8px 24px rgba(249, 115, 22, 0.28)',
                      }}
                    >
                      <DancingAvatar avatar={cubioAvatar} size={62} rank={0} showMusicNotes={true} />
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xl font-black tracking-tight">Cubio</h3>
                        <OfficialTag size="sm" variant="cubio" />
                      </div>
                      <p className="text-xs opacity-85 leading-relaxed max-w-md">
                        {CUBIO_DESCRIPTION}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 shrink-0 sm:w-48">
                    {cubioMaps[0] && (
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowLevelPicker(false);
                          onPlayMap(cubioMaps[0]);
                        }}
                        className="w-full py-2.5 px-4 rounded-2xl text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md transition hover:scale-[1.02] cursor-pointer"
                        style={{
                          background: 'linear-gradient(135deg, #f97316, #ea580c)',
                        }}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Play First Level</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setShowLevelPicker(false);
                        onOpenCubioProfile();
                      }}
                      className="w-full py-2 px-3 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/65 dark:border-white/20 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Cubio Hub</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {cubioMaps.map((m, idx) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setShowLevelPicker(false);
                        onPlayMap(m);
                      }}
                      className="rounded-2xl backdrop-blur-xl bg-white/50 hover:bg-white/70 dark:bg-[#3b1803]/65 dark:hover:bg-[#4d2004]/80 border border-white/65 dark:border-[#9e4708]/45 p-3 flex items-center gap-3 text-left transition cursor-pointer"
                    >
                      <span
                        className="w-7 h-7 rounded-xl text-white text-xs font-black flex items-center justify-center shrink-0"
                        style={{ backgroundColor: '#f97316' }}
                      >
                        {idx + 1}
                      </span>
                      <div className="w-24 h-16 rounded-xl overflow-hidden shrink-0 border border-white/50">
                        <MapThumbnail map={m} compact className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{m.title}</p>
                        <p className="text-[11px] opacity-70">
                          {m.theme || 'Grassland'} · {m.difficulty || 'Normal'}
                        </p>
                      </div>
                      <span className={`p-2 rounded-xl ${primaryActionBtn} shrink-0`}>
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {levelPickerView === 'paperwhite' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setLevelPickerView('choice');
                      }}
                      className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/65 hover:bg-white/90 dark:bg-zinc-800/75 dark:hover:bg-zinc-700/85 border border-zinc-400/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-2xl backdrop-blur-xl bg-white/70 dark:bg-zinc-800/80 border border-zinc-400/60">
                        <Pencil className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-lg font-black tracking-tight">Cubio PaperWhite</h2>
                        <p className="text-xs opacity-75">
                          {paperWhiteClearedCount} / {PAPERWHITE_TOTAL_LEVELS} Cleared · All 100 Pencil Levels
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setActiveCutscene('paperwhite_intro');
                      }}
                      className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/65 hover:bg-white/90 dark:bg-zinc-800/75 dark:hover:bg-zinc-700/85 border border-zinc-400/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>Watch Intro</span>
                    </button>
                    {nextPaperWhiteLevel && (
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowLevelPicker(false);
                          onPlayMap(nextPaperWhiteLevel);
                        }}
                        className="px-3.5 py-2 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white dark:bg-orange-500 dark:hover:bg-orange-400 dark:text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>
                          {paperWhiteClearedCount > 0 ? 'Continue' : 'Start'} ({nextPaperWhiteLevel.id.replace('PAPERWHITE-', 'Level ')})
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowLevelPicker(false)}
                      className="p-2 rounded-2xl backdrop-blur-xl bg-white/65 hover:bg-white/90 dark:bg-zinc-800/75 dark:hover:bg-zinc-700/85 border border-zinc-400/50 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'All 100' },
                        { id: '1-20', label: '1-20' },
                        { id: '21-40', label: '21-40' },
                        { id: '41-60', label: '41-60' },
                        { id: '61-80', label: '61-80' },
                        { id: '81-100', label: '81-100' },
                        { id: 'bosses', label: 'Bosses (10)' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setPwRange(tab.id);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          pwRange === tab.id
                            ? 'bg-orange-600 text-white border-orange-500 dark:bg-orange-500 dark:text-white dark:border-orange-400'
                            : 'backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-zinc-800/65 dark:hover:bg-zinc-700/80 border-zinc-400/50'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative sm:w-56">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
                    <input
                      type="text"
                      value={pwSearch}
                      onChange={(e) => setPwSearch(e.target.value)}
                      placeholder="Search level # or name..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/65 dark:bg-zinc-800/75 border border-zinc-400/60 text-xs focus:outline-none focus:ring-2 focus:ring-zinc-500/50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 pb-6">
                  {filteredPaperWhiteLevels.map((m) => {
                    const lvlNum = Number(m.id.replace('PAPERWHITE-', ''));
                    const isBoss = lvlNum % 10 === 0;
                    const cleared = pwProgress.clearedLevels[lvlNum];
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowLevelPicker(false);
                          onPlayMap(m);
                        }}
                        className="rounded-2xl backdrop-blur-xl bg-white/70 hover:bg-white/95 dark:bg-zinc-900/70 dark:hover:bg-zinc-800/90 border border-zinc-400/60 dark:border-zinc-600/60 p-3 flex items-center gap-3 text-left transition shadow-sm cursor-pointer"
                      >
                        <div className="w-20 h-14 rounded-xl overflow-hidden shrink-0 border border-zinc-400/60 bg-white">
                          <MapThumbnail map={m} compact className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-1.5 py-0.5 rounded-md bg-zinc-900/10 dark:bg-white/15 text-[10px] font-black tabular-nums">
                              #{lvlNum}
                            </span>
                            {isBoss && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-orange-600 text-white dark:bg-orange-500 dark:text-white text-[10px] font-bold">
                                <Swords className="w-2.5 h-2.5" />
                                <span>Boss</span>
                              </span>
                            )}
                            {cleared && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-zinc-700/15 dark:bg-zinc-200/20 text-[10px] font-bold">
                                <Check className="w-2.5 h-2.5" />
                                <span>{formatRecordTimeMs(cleared.bestTimeMs)}</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-bold truncate">
                            {m.title.replace(/^PaperWhite \d+:\s*/, '')}
                          </p>
                          <p className="text-[10px] opacity-70">{m.difficulty}</p>
                        </div>
                        <span className="p-2 rounded-xl bg-orange-600 text-white dark:bg-orange-500 dark:text-white shrink-0">
                          <Play className="w-3 h-3 fill-current" />
                        </span>
                      </button>
                    );
                  })}
                  {filteredPaperWhiteLevels.length === 0 && (
                    <div className="col-span-full py-10 text-center text-xs opacity-70">
                      No PaperWhite levels matched your search.
                    </div>
                  )}
                </div>
              </>
            )}

            {levelPickerView === 'newworld' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setLevelPickerView('choice');
                      }}
                      className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/10 hover:bg-white/20 border border-pink-300/35 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-2xl backdrop-blur-xl bg-pink-500/20 border border-pink-300/40">
                        <Rocket className="w-4 h-4 text-pink-300" />
                      </div>
                      <div>
                        <h2 className="text-lg font-black tracking-tight">Cubio New World</h2>
                        <p className="text-xs text-pink-100/75">
                          {newWorldClearedCount} / {NEWWORLD_TOTAL_LEVELS} Cleared · Pink &amp; Purple Space Universe
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setActiveCutscene('newworld_intro');
                      }}
                      className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/10 hover:bg-white/20 border border-pink-300/35 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Film className="w-3.5 h-3.5 text-pink-300" />
                      <span>Watch Intro</span>
                    </button>
                    {nextNewWorldLevel && (
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowLevelPicker(false);
                          onPlayMap(nextNewWorldLevel);
                        }}
                        className="px-3.5 py-2 rounded-2xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>
                          {newWorldClearedCount > 0 ? 'Continue' : 'Launch'} ({nextNewWorldLevel.id.replace('NEWWORLD-', 'Level ')})
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowLevelPicker(false)}
                      className="p-2 rounded-2xl backdrop-blur-xl bg-white/10 hover:bg-white/20 border border-pink-300/35 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'All 50' },
                        { id: 'ch1', label: `1: ${NEWWORLD_CHAPTERS[0].title}` },
                        { id: 'ch2', label: `2: ${NEWWORLD_CHAPTERS[1].title}` },
                        { id: 'ch3', label: `3: ${NEWWORLD_CHAPTERS[2].title}` },
                        { id: 'ch4', label: `4: ${NEWWORLD_CHAPTERS[3].title}` },
                        { id: 'ch5', label: `5: ${NEWWORLD_CHAPTERS[4].title}` },
                        { id: 'bosses', label: 'Bosses (5)' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setNwRange(tab.id);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          nwRange === tab.id
                            ? 'bg-pink-500 text-white border-pink-300'
                            : 'backdrop-blur-xl bg-white/10 hover:bg-white/20 border-pink-300/30 text-pink-100'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative sm:w-56">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-pink-200/70" />
                    <input
                      type="text"
                      value={nwSearch}
                      onChange={(e) => setNwSearch(e.target.value)}
                      placeholder="Search stage # or name..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/10 border border-pink-300/35 text-xs text-white placeholder:text-pink-200/60 focus:outline-none focus:ring-2 focus:ring-pink-400/50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 pb-6">
                  {filteredNewWorldLevels.map((m) => {
                    const lvlNum = Number(m.id.replace('NEWWORLD-', ''));
                    const isBoss = lvlNum % 10 === 0;
                    const cleared = nwProgress.clearedLevels[lvlNum];
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowLevelPicker(false);
                          onPlayMap(m);
                        }}
                        className="rounded-2xl backdrop-blur-xl bg-white/10 hover:bg-white/20 border border-pink-300/35 p-3 flex items-center gap-3 text-left transition shadow-sm cursor-pointer"
                      >
                        <div className="w-20 h-14 rounded-xl overflow-hidden shrink-0 border border-pink-300/40 bg-[#070215]">
                          <MapThumbnail map={m} compact className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-1.5 py-0.5 rounded-md bg-pink-500/30 text-[10px] font-black tabular-nums">
                              #{lvlNum}
                            </span>
                            {isBoss && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-gradient-to-r from-pink-500 to-purple-600 text-white text-[10px] font-bold">
                                <Swords className="w-2.5 h-2.5" />
                                <span>Boss</span>
                              </span>
                            )}
                            {cleared && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-400/25 text-emerald-100 text-[10px] font-bold">
                                <Check className="w-2.5 h-2.5" />
                                <span>{formatRecordTimeMs(cleared.bestTimeMs)}</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-bold truncate">
                            {m.title.replace(/^New World \d+:\s*/, '')}
                          </p>
                          <p className="text-[10px] text-pink-200/75">{m.difficulty}</p>
                        </div>
                        <span className="p-2 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 text-white shrink-0">
                          <Play className="w-3 h-3 fill-current" />
                        </span>
                      </button>
                    );
                  })}
                  {filteredNewWorldLevels.length === 0 && (
                    <div className="col-span-full py-10 text-center text-xs text-pink-100/75">
                      No New World levels matched your search.
                    </div>
                  )}
                </div>
              </>
            )}

            {levelPickerView === 'retro' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setLevelPickerView('choice');
                        if (forceRetroOpen) onExitRetroRoute?.();
                      }}
                      className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-[#8bac0f]/55 hover:bg-[#8bac0f]/80 dark:bg-[#306230]/70 dark:hover:bg-[#306230]/90 border border-[#306230]/60 dark:border-[#8bac0f]/45 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{forceRetroOpen ? 'Home' : 'Back'}</span>
                    </button>
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-2xl backdrop-blur-xl bg-[#8bac0f]/60 dark:bg-[#306230]/75 border border-[#306230]/60 dark:border-[#8bac0f]/45">
                        <Gamepad2 className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-lg font-black tracking-tight">Cubio Retro</h2>
                        <p className="text-xs opacity-80">
                          {retroClearedCount} / {RETRO_TOTAL_LEVELS} Cleared · 25 Stages (1-1 to 5-5) &amp; 5 Unique Bosses
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {nextRetroLevel && (() => {
                      const nextNum = Number(nextRetroLevel.id.replace('RETRO-', ''));
                      const nextCode = getRetroStageCode(nextNum);
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            setShowLevelPicker(false);
                            onPlayMap(nextRetroLevel);
                          }}
                          className="px-3.5 py-2 rounded-2xl bg-[#0f380f] hover:bg-[#306230] text-[#9bbc0f] dark:bg-[#9bbc0f] dark:hover:bg-[#8bac0f] dark:text-[#0f380f] text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>
                            {retroClearedCount > 0 ? 'Continue' : 'Start'} ({nextCode})
                          </span>
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => {
                        setShowLevelPicker(false);
                        if (forceRetroOpen) onExitRetroRoute?.();
                      }}
                      className="p-2 rounded-2xl backdrop-blur-xl bg-[#8bac0f]/55 hover:bg-[#8bac0f]/80 dark:bg-[#306230]/70 dark:hover:bg-[#306230]/90 border border-[#306230]/60 dark:border-[#8bac0f]/45 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'All 25' },
                        { id: 'w1', label: `W1: ${RETRO_WORLDS[0].title}` },
                        { id: 'w2', label: `W2: ${RETRO_WORLDS[1].title}` },
                        { id: 'w3', label: `W3: ${RETRO_WORLDS[2].title}` },
                        { id: 'w4', label: `W4: ${RETRO_WORLDS[3].title}` },
                        { id: 'w5', label: `W5: ${RETRO_WORLDS[4].title}` },
                        { id: 'bosses', label: 'Bosses (5)' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setRetroRange(tab.id);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          retroRange === tab.id
                            ? 'bg-[#0f380f] text-[#9bbc0f] border-[#0f380f] dark:bg-[#9bbc0f] dark:text-[#0f380f] dark:border-[#9bbc0f]'
                            : 'backdrop-blur-xl bg-[#8bac0f]/45 hover:bg-[#8bac0f]/75 dark:bg-[#306230]/60 dark:hover:bg-[#306230]/85 border-[#306230]/50 dark:border-[#8bac0f]/40'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative sm:w-56">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-65" />
                    <input
                      type="text"
                      value={retroSearch}
                      onChange={(e) => setRetroSearch(e.target.value)}
                      placeholder="Search 1-1, world, or boss..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl backdrop-blur-xl bg-[#9bbc0f]/60 dark:bg-[#0f380f]/80 border border-[#306230]/60 dark:border-[#8bac0f]/45 text-xs placeholder:text-[#306230] dark:placeholder:text-[#8bac0f] focus:outline-none focus:ring-2 focus:ring-[#306230]/50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 pb-6">
                  {filteredRetroLevels.map((m) => {
                    const lvlNum = Number(m.id.replace('RETRO-', ''));
                    const stageCode = getRetroStageCode(lvlNum);
                    const isBoss = lvlNum % 5 === 0;
                    const worldInfo = RETRO_WORLDS[Math.floor((lvlNum - 1) / 5)];
                    const cleared = retroProgress.clearedLevels[lvlNum];
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowLevelPicker(false);
                          onPlayMap(m);
                        }}
                        className="rounded-2xl backdrop-blur-xl bg-[#9bbc0f]/60 hover:bg-[#9bbc0f]/90 dark:bg-[#306230]/55 dark:hover:bg-[#306230]/85 border border-[#306230]/65 dark:border-[#8bac0f]/45 p-3 flex items-center gap-3 text-left transition shadow-sm cursor-pointer"
                      >
                        <div className="w-20 h-14 rounded-xl overflow-hidden shrink-0 border border-[#0f380f]/60 bg-[#9bbc0f]">
                          <MapThumbnail map={m} compact className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-1.5 py-0.5 rounded-md bg-[#0f380f] text-[#9bbc0f] dark:bg-[#9bbc0f] dark:text-[#0f380f] text-[10px] font-black tabular-nums">
                              {stageCode}
                            </span>
                            {isBoss && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#306230] text-[#9bbc0f] dark:bg-[#8bac0f] dark:text-[#0f380f] text-[10px] font-bold">
                                <Swords className="w-2.5 h-2.5" />
                                <span>{worldInfo?.bossName || 'Boss'}</span>
                              </span>
                            )}
                            {cleared && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#0f380f]/15 dark:bg-[#9bbc0f]/20 text-[10px] font-bold">
                                <Check className="w-2.5 h-2.5" />
                                <span>{formatRecordTimeMs(cleared.bestTimeMs)}</span>
                              </span>
                            )}
                            {cleared && cleared.bestStarCoins > 0 && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#0f380f]/15 dark:bg-[#9bbc0f]/20 text-[10px] font-bold">
                                <Star className="w-2.5 h-2.5 fill-current" />
                                <span>{cleared.bestStarCoins}/3</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-bold truncate">
                            {m.title.replace(/^Retro \d+-\d+:\s*/, '')}
                          </p>
                          <p className="text-[10px] opacity-80 truncate">
                            {worldInfo ? `W${worldInfo.world}: ${worldInfo.title}` : ''} · {m.difficulty}
                          </p>
                        </div>
                        <span className="p-2 rounded-xl bg-[#0f380f] text-[#9bbc0f] dark:bg-[#9bbc0f] dark:text-[#0f380f] shrink-0">
                          <Play className="w-3 h-3 fill-current" />
                        </span>
                      </button>
                    );
                  })}
                  {filteredRetroLevels.length === 0 && (
                    <div className="col-span-full py-10 text-center text-xs opacity-75">
                      No Cubio Retro stages matched your search.
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {activeCutscene && (
        <CampaignCutsceneModal
          mode={activeCutscene}
          onComplete={() => {
            try {
              if (activeCutscene === 'paperwhite_intro') {
                localStorage.setItem('cag_paperwhite_intro_seen_v1', '1');
                setActiveCutscene(null);
                setLevelPickerView('paperwhite');
              } else {
                localStorage.setItem('cag_newworld_intro_seen_v1', '1');
                setActiveCutscene(null);
                setLevelPickerView('newworld');
              }
            } catch {
              setActiveCutscene(null);
            }
          }}
          onClose={() => {
            try {
              if (activeCutscene === 'paperwhite_intro') {
                localStorage.setItem('cag_paperwhite_intro_seen_v1', '1');
                setLevelPickerView('paperwhite');
              } else {
                localStorage.setItem('cag_newworld_intro_seen_v1', '1');
                setLevelPickerView('newworld');
              }
            } catch {}
            setActiveCutscene(null);
          }}
        />
      )}

      {showCreatePicker && (
        <CreatePickerModal
          onCreateMap={() => {
            if (onStartEditor) onStartEditor(null);
            else onOpenWorkshop?.();
          }}
          onCreateAddon={() => {
            if (onOpenAddon) onOpenAddon(true);
            else setShowAddonHub(true);
          }}
          onCreateWorld={() => {
            if (onCreateWorld) onCreateWorld();
            else onExploreWorlds?.();
          }}
          onUploadCag={(importedMap) => {
            loadUserMaps();
            if (onStartEditor) onStartEditor(importedMap);
            else onPlayMap(importedMap);
          }}
          showPlugins={advancedPluginsEnabled}
          onCreatePlugin={() => onOpenPlugins?.(true)}
          onClose={() => setShowCreatePicker(false)}
        />
      )}

      {showEditorChoice && (
        <MapEditorChoiceModal
          initialView={editorInitialView}
          onNewMap={() => {
            setShowEditorChoice(false);
            if (onStartEditor) onStartEditor(null);
            else onOpenWorkshop?.();
          }}
          onOpenMap={(savedMap) => {
            setShowEditorChoice(false);
            if (onStartEditor) onStartEditor(savedMap);
            else onOpenWorkshop?.();
          }}
          onClose={() => {
            setShowEditorChoice(false);
            loadUserMaps();
          }}
        />
      )}

      {showSettingsModal && (
        <SettingsModal
          initialTab={settingsInitialTab}
          isMuted={isMuted}
          onToggleMute={() => setIsMuted(sounds.toggleMute())}
          onOpenAccount={() => {
            setShowSettingsModal(false);
            setShowAuthModal(true);
          }}
          onOpenTutorial={() => {
            setShowSettingsModal(false);
            setShowTutorialModal(true);
          }}
          onOpenVersionLog={() => {
            setShowSettingsModal(false);
            setShowVersionLog(true);
          }}
          onClose={() => {
            setShowSettingsModal(false);
            setSettingsInitialTab('general');
          }}
        />
      )}

      {showCustomizer && (
        <AvatarCustomizer
          avatar={avatar}
          onChange={onUpdateAvatar}
          onClose={() => setShowCustomizer(false)}
        />
      )}

      {showDailyHistoryModal && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4 backdrop-blur-xl bg-black/45"
          onClick={() => setShowDailyHistoryModal(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[85vh] overflow-y-auto rounded-3xl backdrop-blur-3xl bg-white/35 dark:bg-slate-900/65 border border-white/55 dark:border-white/20 p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl backdrop-blur-xl bg-amber-500/20 border border-amber-300/45 text-amber-800 dark:text-amber-300">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-lg font-black">Daily Generated Maps</h2>
                  <p className="text-xs opacity-75">
                    New cloud level generated every midnight from community-trained patterns
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDailyHistoryModal(false)}
                className="p-2 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/10 dark:hover:bg-white/20 border border-white/55 dark:border-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {dailyHistory.length === 0 && !todayDaily ? (
              <div className="py-10 text-center text-xs opacity-75">
                Loading daily map archive...
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(dailyHistory.length > 0
                  ? dailyHistory
                  : todayDaily
                  ? [{ dayKey: todayDaily.dayKey, map: todayDaily.map, meta: todayDaily.meta }]
                  : []
                ).map((entry) => (
                  <div
                    key={entry.dayKey}
                    onClick={() => {
                      sounds.playClick();
                      setShowDailyHistoryModal(false);
                      onPlayMap(entry.map);
                    }}
                    className="rounded-2xl backdrop-blur-2xl bg-white/35 hover:bg-white/55 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/60 dark:border-white/20 p-4 flex flex-col gap-3 transition cursor-pointer"
                  >
                    <MapThumbnail
                      map={entry.map}
                      className="w-full h-32 rounded-xl border border-white/50 dark:border-white/20"
                    />
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-black truncate">{entry.meta.title}</div>
                        <div className="text-[11px] opacity-75 truncate">
                          {entry.meta.theme} / {entry.meta.difficulty}
                        </div>
                      </div>
                      {entry.dayKey === todayDaily?.dayKey && (
                        <span className="px-2 py-0.5 rounded-full backdrop-blur-md bg-amber-500/25 border border-amber-300/50 text-[10px] font-black uppercase">
                          Today
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-semibold opacity-80 truncate">
                      Mechanic: {entry.meta.mechanicName}
                    </div>
                    {entry.meta.twist && (
                      <div className="text-[11px] opacity-70 line-clamp-2">
                        Twist: {entry.meta.twist}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        sounds.playClick();
                        setShowDailyHistoryModal(false);
                        onPlayMap(entry.map);
                      }}
                      className={`w-full py-2 rounded-xl ${primaryActionBtn} text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Play Level</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {showVersionLog && <VersionLogModal onClose={() => setShowVersionLog(false)} />}

      {showTutorialModal && (
        <TutorialModal
          onClose={() => setShowTutorialModal(false)}
          onStartEditorTour={
            onStartEditorTour
              ? () => {
                  setShowTutorialModal(false);
                  onStartEditorTour();
                }
              : undefined
          }
        />
      )}

      {showAddonHub && (
        <AddonHubModal
          onClose={() => setShowAddonHub(false)}
          creatorName={avatar.name}
          creatorId={getMyCreatorId()}
        />
      )}

      {showProfileModal && (
        <ProfileModal
          onClose={() => setShowProfileModal(false)}
          currentAvatar={avatar}
          onUpdateAvatar={onUpdateAvatar}
          onPlayMap={onPlayMap}
          onPlayWorld={onPlayWorld}
          onOpenAddonStudio={() => {
            setShowProfileModal(false);
            if (onOpenAddon) onOpenAddon(true);
            else setShowAddonHub(true);
          }}
          onOpenPlugins={
            onOpenPlugins
              ? () => {
                  setShowProfileModal(false);
                  onOpenPlugins(false);
                }
              : undefined
          }
        />
      )}

      {showAuthModal && (
        <AuthModal
          initialMode="login"
          forcedSecure={false}
          onClose={() => setShowAuthModal(false)}
          onAuthenticated={(newAvatar) => {
            if (newAvatar) {
              onUpdateAvatar(newAvatar);
            }
            loadUserMaps();
          }}
        />
      )}

      {showPartyPicker && (
        <PartyPickerModal
          onSelectOnline={() => {
            setShowPartyPicker(false);
            onOpenWifiParty?.('online');
          }}
          onSelectWifi={() => {
            setShowPartyPicker(false);
            onOpenWifiParty?.('wifi');
          }}
          onSelectServers={
            onOpenServers
              ? () => {
                  setShowPartyPicker(false);
                  onOpenServers();
                }
              : undefined
          }
          onSelectSplitScreen={
            onOpenSplitScreen
              ? () => {
                  setShowPartyPicker(false);
                  onOpenSplitScreen();
                }
              : undefined
          }
          onClose={() => setShowPartyPicker(false)}
        />
      )}

          {showCubiofest && <CubiofestModal onClose={() => setShowCubiofest(false)} />}
        </>,
        document.body
      )}
    </div>
  );
};
