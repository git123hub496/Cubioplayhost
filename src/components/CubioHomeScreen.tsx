import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Play,
  Hammer,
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
} from 'lucide-react';
import { AvatarConfig, GameMap, GameWorld } from '../types';
import {
  GlobalSeasonalBackdrop,
  getThemeHeaderClass,
  useAppTheme,
} from '../services/appTheme';
import { DancingAvatar } from './DancingAvatar';
import { AvatarRenderer } from './AvatarRenderer';
import { BtTag, OfficialTag } from './OfficialTag';
import { MapThumbnail } from './MapThumbnail';
import { SettingsModal } from './SettingsModal';
import { ProfileModal } from './ProfileModal';
import { AuthModal } from './AuthModal';
import { TutorialModal } from './TutorialModal';
import { VersionLogModal } from './VersionLogModal';
import { PartyPickerModal } from './PartyPickerModal';
import { AddonHubModal } from './AddonHubModal';
import { CreatePickerModal } from './CreatePickerModal';
import { MapEditorChoiceModal } from './MapEditorChoiceModal';
import { PartyScope } from '../services/partyService';
import { useAdvancedPluginsEnabled } from '../services/pluginService';
import {
  CUBIO_DEFAULT_AVATAR,
  CUBIO_DESCRIPTION,
  fetchCubioAvatar,
  fetchCubioShowcase,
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
import { CampaignCutsceneModal, CampaignCutsceneMode } from './CampaignCutsceneModal';
import { getPetWallet, subscribePetWallet } from '../services/petService';
import {
  PINNED_HOME_OPTIONS,
  setPinnedHomescreen,
  usePinnedHomescreen,
} from '../services/pinService';
import { subscribeChatUnreadState } from '../services/chatNotificationService';
import { hasCompletedCubiomas2026 } from '../services/cubiomasService';
import { getCubiofestStatus } from '../services/cubiofestService';
import { CubiofestModal } from './CubiofestModal';
import { sounds } from '../services/sound';

interface CubioHomeScreenProps {
  avatar: AvatarConfig;
  onUpdateAvatar: (updated: AvatarConfig) => void;
  onStartEditor?: (mapToOpen?: GameMap | null) => void;
  onOpenWorkshop: () => void;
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
  onOpenCubioShare?: () => void;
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
  onOpenCubioShare,
  activePartyCode,
  forceRetroOpen = false,
  onEnterRetroRoute,
  onExitRetroRoute,
}) => {
  const theme = useAppTheme();
  const advancedPluginsEnabled = useAdvancedPluginsEnabled();
  const pinnedHome = usePinnedHomescreen();
  const myMapsSectionRef = useRef<HTMLElement | null>(null);

  const [cubioAvatar, setCubioAvatar] = useState<AvatarConfig>(CUBIO_DEFAULT_AVATAR);
  const [cubioMaps, setCubioMaps] = useState<GameMap[]>(DEFAULT_MAPS);
  const [loadingMaps, setLoadingMaps] = useState(true);
  const [wallet, setWallet] = useState(() => getPetWallet());
  const [isMuted, setIsMuted] = useState(() => sounds.getMuted());

  const [userMaps, setUserMaps] = useState<GameMap[]>(() => getLocalMaps());
  const [loadingUserMaps, setLoadingUserMaps] = useState(false);
  const [mapQuery, setMapQuery] = useState('');
  const [explorePool, setExplorePool] = useState<GameMap[]>(() => DEFAULT_MAPS);
  const [randomFiveMaps, setRandomFiveMaps] = useState<GameMap[]>(() => DEFAULT_MAPS.slice(0, 5));
  const [loadingRandomMaps, setLoadingRandomMaps] = useState(false);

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
  const [activeCutscene, setActiveCutscene] = useState<CampaignCutsceneMode | null>(null);
  const [showCreatePicker, setShowCreatePicker] = useState(false);
  const [showEditorChoice, setShowEditorChoice] = useState(false);
  const [editorInitialView, setEditorInitialView] = useState<'choice' | 'open' | 'gameai' | 'ai-options'>('choice');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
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
    window.addEventListener('cag_cubiomas_update', syncEvent);
    window.addEventListener('cag_cubiofest_update', syncFest);
    window.addEventListener('cag_paperwhite_progress_updated', syncPw);
    window.addEventListener('cag_newworld_progress_updated', syncNw);
    window.addEventListener('cag_retro_progress_updated', syncRetro);
    return () => {
      window.removeEventListener('cag_cubiomas_update', syncEvent);
      window.removeEventListener('cag_cubiofest_update', syncFest);
      window.removeEventListener('cag_paperwhite_progress_updated', syncPw);
      window.removeEventListener('cag_newworld_progress_updated', syncNw);
      window.removeEventListener('cag_retro_progress_updated', syncRetro);
    };
  }, []);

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
    setLoadingMaps(true);
    setLoadingRandomMaps(true);
    try {
      const [cAv, showcase, exploreMaps] = await Promise.all([
        fetchCubioAvatar(),
        fetchCubioShowcase(),
        fetchAllExploreMaps(false),
      ]);
      setCubioAvatar(cAv);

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
      setLoadingMaps(false);
      setLoadingRandomMaps(false);
    }
  }, [pickFiveRandomMaps]);

  useEffect(() => {
    loadUserMaps();
    loadCubioAndExploreMaps();
  }, [loadUserMaps, loadCubioAndExploreMaps]);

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
    if (explorePool.length > 0) {
      setRandomFiveMaps(pickFiveRandomMaps(explorePool));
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
    const q = mapQuery.trim().toLowerCase();
    if (!q) return userMaps;
    return userMaps.filter(
      (m) =>
        (m.title || '').toLowerCase().includes(q) ||
        (m.theme || '').toLowerCase().includes(q) ||
        (m.difficulty || '').toLowerCase().includes(q) ||
        (m.id || '').toLowerCase().includes(q)
    );
  }, [userMaps, mapQuery]);

  const featuredShowcaseMaps = useMemo(() => cubioMaps.slice(0, 6), [cubioMaps]);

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
    () => PINNED_HOME_OPTIONS.find((opt) => opt.id === pinnedHome)?.label || 'Cubio Home',
    [pinnedHome]
  );

  const softTileTint =
    'bg-[#ffd9b3]/80 dark:bg-[#3b1803]/70 border-[#ffaa55]/60 dark:border-[#9e4708]/50';
  const softIconTone = 'text-[#b34d00] dark:text-[#ffae52]';
  const primaryActionBtn =
    'bg-[#ff9429] hover:bg-[#ffa64d] dark:bg-[#cc5c00] dark:hover:bg-[#e06600] text-[#291002] dark:text-[#fff4e6]';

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
      id: 'play',
      title: 'Play',
      subtitle: 'Pick a Cubio level',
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
    {
      id: 'workshop',
      title: 'Workshop',
      subtitle: 'Classic builder hub',
      icon: Hammer,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenWorkshop();
      },
    },
    {
      id: 'chat',
      title: 'Chat',
      subtitle:
        chatUnreadCount > 0
          ? `${chatUnreadCount} unread ${chatUnreadCount === 1 ? 'message' : 'messages'}`
          : '0 messages · Groups',
      badgeCount: chatUnreadCount,
      icon: MessageSquare,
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
      subtitle: activePartyCode ? `Room ${activePartyCode}` : 'Wi-Fi TV rooms & co-op',
      icon: Users,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        if (activePartyCode) onOpenWifiParty?.();
        else setShowPartyPicker(true);
      },
    },
    {
      id: 'mashups',
      title: 'Mini Mashups',
      subtitle: 'Random 1v1 race',
      icon: Swords,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenMashups?.();
      },
    },
    {
      id: 'download',
      title: 'Download',
      subtitle: 'Get Cubio for Windows',
      icon: Download,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        // /download is a standalone public page, so a normal page load is the right way in.
        window.location.href = '/download';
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
        setShowSettingsModal(true);
      },
    },
    {
      id: 'forums',
      title: 'Forums',
      subtitle: 'Ask & answer questions',
      icon: HelpCircle,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenForums?.();
      },
    },
    {
      id: 'cubioshare',
      title: 'CubioShare',
      subtitle: 'AirDrop maps over Wi-Fi',
      icon: Wifi,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenCubioShare?.();
      },
    },
    {
      id: 'feedback',
      title: 'Feedback',
      subtitle: 'Send ideas to Cubio',
      icon: MessageSquare,
      tint: softTileTint,
      iconColor: softIconTone,
      onClick: () => {
        sounds.playClick();
        onOpenFeedback?.();
      },
    },
  ];

  return (
    <div
      className={`relative min-h-screen w-full overflow-y-auto bg-[#ffc285] dark:bg-[#291002] text-[#291002] dark:text-[#fff4e6] transition-all duration-250 ease-in-out ${
        isZoomingOutToCubiomas ? 'scale-90 opacity-0' : 'opacity-100'
      }`}
    >
      <GlobalSeasonalBackdrop withParticles={false} />

      <header
        className={`sticky top-0 z-20 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 ${getThemeHeaderClass(
          theme.active
        )}`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenCubioProfile}
            className="flex items-center gap-2.5 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/60 dark:bg-[#3b1803]/65 dark:hover:bg-[#4d2004]/80 border border-white/65 dark:border-[#9e4708]/50 px-3 py-1.5 shadow-sm transition cursor-pointer"
          >
            <DancingAvatar avatar={cubioAvatar} size={34} />
            <div className="text-left">
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-bold tracking-tight">Cubio</span>
                <OfficialTag />
              </div>
              <p className="text-[11px] font-medium opacity-70 hidden sm:block">
                Home, Workshop &amp; Apps
              </p>
            </div>
          </button>

          {theme.christmas && (
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-2xl backdrop-blur-xl bg-[#ffa64d]/35 border border-[#ff9429]/50 text-xs font-semibold text-[#291002] dark:text-[#fff4e6]">
              <Snowflake className="w-3.5 h-3.5" />
              <span>Holiday Season</span>
            </span>
          )}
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
            onClick={() => setShowSettingsModal(true)}
            title="Settings"
            className="p-2 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/60 dark:bg-[#3b1803]/65 dark:hover:bg-[#4d2004]/80 border border-white/65 dark:border-[#9e4708]/50 shadow-sm transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6 pb-16">
        <section className="rounded-3xl backdrop-blur-2xl bg-[#ffd9b3]/80 dark:bg-[#3b1803]/70 border border-[#ffaa55]/60 dark:border-[#9e4708]/50 p-5 sm:p-7 shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4">
              <div className="p-3 rounded-3xl backdrop-blur-xl bg-[#ffc285]/75 dark:bg-[#291002]/75 border border-[#ffaa55]/65 dark:border-[#9e4708]/50 shadow-sm shrink-0">
                <DancingAvatar avatar={cubioAvatar} size={64} showMusicNotes />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                    Play Cubio&apos;s Featured Worlds
                  </h1>
                  <OfficialTag size="sm" />
                </div>
                <p className="text-xs sm:text-sm opacity-75 max-w-xl leading-relaxed">
                  {CUBIO_DESCRIPTION}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setLevelPickerView('choice');
                  setShowLevelPicker(true);
                }}
                className={`px-5 py-3 rounded-2xl ${primaryActionBtn} text-sm font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer`}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play Cubio Level</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowCreatePicker(true);
                }}
                className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-[#ffa64d]/40 hover:bg-[#ffa64d]/55 dark:bg-[#5c2705]/70 dark:hover:bg-[#733106]/85 border border-[#ff9429]/55 dark:border-[#9e4708]/50 text-[#291002] dark:text-[#fff4e6] text-sm font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onOpenExplore();
                }}
                className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-white/50 hover:bg-white/70 dark:bg-[#291002]/70 dark:hover:bg-[#3b1803]/85 border border-white/65 dark:border-[#9e4708]/50 text-sm font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#b34d00] dark:text-[#ffae52]" />
                <span>Community Maps</span>
              </button>
            </div>
          </div>

          {/* Cubiomas 2026 & Cubiofest Banner Strips (Blurred Transparent Glass, No Gradients) */}
          <div className="mt-5 pt-4 border-t border-[#ffaa55]/45 dark:border-[#9e4708]/45 space-y-3">
            <button
              type="button"
              onClick={handleTriggerCubiomasEvent}
              className="w-full p-3.5 sm:p-4 rounded-2xl backdrop-blur-2xl bg-white/50 hover:bg-white/70 dark:bg-[#291002]/70 dark:hover:bg-[#3b1803]/85 border border-white/65 dark:border-[#9e4708]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left shadow-sm transition cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="p-2 rounded-2xl backdrop-blur-xl bg-[#ffc285]/75 dark:bg-[#3b1803]/75 border border-[#ffaa55]/65 dark:border-[#9e4708]/50 shrink-0">
                  <AvatarRenderer avatar={avatar} size={36} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xl backdrop-blur-md bg-[#ffa64d]/35 dark:bg-[#5c2705]/70 border border-[#ff9429]/50 dark:border-[#9e4708]/50 text-[10px] font-black uppercase tracking-wider text-[#291002] dark:text-[#ffae52]">
                      <Snowflake className="w-3 h-3" />
                      <span>Event</span>
                    </span>
                    <span className="text-sm sm:text-base font-black tracking-tight">
                      Cubiomas 2026 Winter Village
                    </span>
                    {cubiomasCompleted && (
                      <span className="px-2 py-0.5 rounded-xl backdrop-blur-md bg-emerald-500/20 border border-emerald-400/45 text-[10px] font-black text-emerald-900 dark:text-emerald-200">
                        Completed
                      </span>
                    )}
                  </div>
                  <p className="text-xs opacity-75 truncate mt-0.5">
                    Explore 9 winter houses, complete 3 village missions with Cubio Clause, and unlock an exclusive Pet, Hat &amp; Profile Avatar Tag.
                  </p>
                </div>
              </div>

              <span className="px-4 py-2 rounded-xl backdrop-blur-xl bg-[#ffa64d]/40 hover:bg-[#ffa64d]/55 dark:bg-[#5c2705]/70 dark:hover:bg-[#733106]/85 border border-[#ff9429]/55 dark:border-[#9e4708]/50 text-[#291002] dark:text-[#fff4e6] text-xs font-semibold flex items-center gap-1.5 shadow-sm shrink-0 self-start sm:self-center">
                <Sparkles className="w-3.5 h-3.5 text-[#b34d00] dark:text-[#ffae52]" />
                <span>Open Event</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            {/* 12 Days of Cubiofest Banner Card */}
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowCubiofest(true);
              }}
              className="w-full p-3.5 sm:p-4 rounded-2xl backdrop-blur-2xl bg-white/50 hover:bg-white/70 dark:bg-[#291002]/70 dark:hover:bg-[#3b1803]/85 border border-white/65 dark:border-[#9e4708]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left shadow-sm transition cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl backdrop-blur-xl bg-[#ffc285]/75 dark:bg-[#3b1803]/75 border border-[#ffaa55]/65 dark:border-[#9e4708]/50 flex items-center justify-center shrink-0 shadow-sm">
                  <Gift className="w-5 h-5 text-[#b34d00] dark:text-[#ffae52]" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xl backdrop-blur-md bg-[#ffa64d]/35 dark:bg-[#5c2705]/70 border border-[#ff9429]/50 dark:border-[#9e4708]/50 text-[10px] font-black uppercase tracking-wider text-[#291002] dark:text-[#ffae52]">
                      <Gift className="w-3 h-3" />
                      <span>Dec 14 - Dec 25</span>
                    </span>
                    <span className="text-sm sm:text-base font-black tracking-tight">
                      12 Days of Cubiofest
                    </span>
                    {cubiofestStatus.unclaimedUnlockedCount > 0 ? (
                      <span className="px-2 py-0.5 rounded-xl backdrop-blur-md bg-emerald-500/20 border border-emerald-400/45 text-[10px] font-black text-emerald-900 dark:text-emerald-200">
                        {cubiofestStatus.unclaimedUnlockedCount} Ready to Open
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-xl backdrop-blur-md bg-white/50 dark:bg-[#3b1803]/70 border border-white/65 dark:border-[#9e4708]/50 text-[10px] font-bold">
                        {cubiofestStatus.isActiveWindow
                          ? `Day ${cubiofestStatus.currentEventDay} of 12`
                          : cubiofestStatus.isPostChristmas
                          ? `${cubiofestStatus.claimedDays.length}/12 Claimed`
                          : `Starts in ${cubiofestStatus.daysUntilStart}d`}
                      </span>
                    )}
                  </div>
                  <p className="text-xs opacity-75 truncate mt-0.5">
                    Unwrap 12 daily holiday presents starting 12 days before Christmas for coins, festive trails, crowns, and pets.
                  </p>
                </div>
              </div>

              <span className="px-4 py-2 rounded-xl backdrop-blur-xl bg-[#ffa64d]/40 hover:bg-[#ffa64d]/55 dark:bg-[#5c2705]/70 dark:hover:bg-[#733106]/85 border border-[#ff9429]/55 dark:border-[#9e4708]/50 text-[#291002] dark:text-[#fff4e6] text-xs font-semibold flex items-center gap-1.5 shadow-sm shrink-0 self-start sm:self-center">
                <Gift className="w-3.5 h-3.5 text-[#b34d00] dark:text-[#ffae52]" />
                <span>Open Presents</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-wider opacity-65">
              Cubio Apps
            </h2>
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

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5">
            {appGridItems.map((item) => {
              const IconComp = item.icon;
              const badgeCount = 'badgeCount' in item ? (item.badgeCount || 0) : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className={`group rounded-3xl backdrop-blur-2xl ${item.tint} border p-4 text-left shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3.5`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-[#291002]/75 border border-white/70 dark:border-[#9e4708]/50 flex items-center justify-center ${item.iconColor}`}
                    >
                      <IconComp className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {badgeCount > 0 && (
                        <span className={`px-2 py-0.5 rounded-xl ${primaryActionBtn} text-[10px] font-bold tabular-nums`}>
                          {badgeCount}
                        </span>
                      )}
                      <ArrowRight className="w-4 h-4 opacity-35 group-hover:opacity-75 group-hover:translate-x-0.5 transition" />
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold tracking-tight">{item.title}</h3>
                    <p className="text-[11px] opacity-70 truncate">{item.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section
          ref={myMapsSectionRef}
          id="my-maps-section"
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch"
        >
          <div className="lg:col-span-5 flex flex-col max-h-[460px] rounded-3xl backdrop-blur-2xl bg-[#ffd9b3]/80 dark:bg-[#3b1803]/70 border border-[#ffaa55]/60 dark:border-[#9e4708]/50 shadow-lg overflow-hidden">
            <div className="p-4 border-b border-[#ffaa55]/50 dark:border-[#9e4708]/45 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-xl bg-[#ffa64d]/35 dark:bg-[#5c2705]/70 border border-[#ff9429]/50 dark:border-[#9e4708]/50 text-[#b34d00] dark:text-[#ffae52] shrink-0">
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
                className="px-3 py-2 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/75 dark:bg-[#291002]/70 dark:hover:bg-[#4d2004]/80 border border-white/70 dark:border-[#9e4708]/50 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                title="Pick 5 new random maps"
              >
                <Shuffle className={`w-3.5 h-3.5 ${loadingRandomMaps ? 'animate-spin' : ''}`} />
                <span>Shuffle</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {randomFiveMaps.map((m) => (
                <div
                  key={m.id}
                  onClick={() => {
                    sounds.playClick();
                    onPlayMap(m);
                  }}
                  className="p-3 rounded-2xl backdrop-blur-xl bg-white/50 hover:bg-white/70 dark:bg-[#291002]/65 dark:hover:bg-[#4d2004]/75 border border-white/65 dark:border-[#9e4708]/45 flex items-center justify-between gap-3 transition cursor-pointer group"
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

          <div className="lg:col-span-7 flex flex-col max-h-[460px] rounded-3xl backdrop-blur-2xl bg-[#ffd9b3]/80 dark:bg-[#3b1803]/70 border border-[#ffaa55]/60 dark:border-[#9e4708]/50 shadow-lg overflow-hidden">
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
                      else onOpenWorkshop();
                    }}
                    className="p-3 rounded-2xl backdrop-blur-xl bg-white/50 hover:bg-white/70 dark:bg-[#291002]/65 dark:hover:bg-[#4d2004]/75 border border-white/65 dark:border-[#9e4708]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition cursor-pointer group"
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
                          else onOpenWorkshop();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white/55 hover:bg-white/75 dark:bg-[#291002]/70 dark:hover:bg-[#4d2004]/80 border border-white/70 dark:border-[#9e4708]/50 text-xs font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0"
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

        <section className="rounded-3xl backdrop-blur-2xl bg-[#ffd9b3]/80 dark:bg-[#3b1803]/70 border border-[#ffaa55]/60 dark:border-[#9e4708]/50 p-5 sm:p-6 shadow-lg space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[#b34d00] dark:text-[#ffae52]" />
              <h2 className="text-lg font-bold tracking-tight">
                Play Cubio&apos;s Maps
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenCubioProfile}
                className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/50 hover:bg-white/70 dark:bg-[#291002]/70 dark:hover:bg-[#4d2004]/80 border border-white/65 dark:border-[#9e4708]/50 text-xs font-semibold cursor-pointer"
              >
                Cubio Hub
              </button>
              {onExploreWorlds && (
                <button
                  type="button"
                  onClick={onExploreWorlds}
                  className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-[#ffa64d]/35 hover:bg-[#ffa64d]/50 dark:bg-[#5c2705]/65 dark:hover:bg-[#733106]/80 border border-[#ff9429]/50 dark:border-[#9e4708]/50 text-xs font-semibold cursor-pointer"
                >
                  Community Worlds
                </button>
              )}
              <button
                type="button"
                onClick={onOpenExplore}
                className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-[#ff9429]/40 hover:bg-[#ff9429]/55 dark:bg-[#cc5c00]/60 dark:hover:bg-[#e06600]/75 border border-[#ff9429]/60 dark:border-[#e06600]/60 text-xs font-semibold cursor-pointer"
              >
                All Community Maps
              </button>
            </div>
          </div>

          {loadingMaps && featuredShowcaseMaps.length === 0 ? (
            <div className="py-10 text-center text-sm font-medium opacity-70">
              Loading Cubio levels...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {featuredShowcaseMaps.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-[#291002]/75 border border-white/65 dark:border-[#9e4708]/50 overflow-hidden shadow-sm flex flex-col justify-between group"
                >
                  <div className="relative h-36 w-full overflow-hidden">
                    <MapThumbnail map={m} className="w-full h-full object-cover" />
                    <div className="absolute top-2 left-2 px-2.5 py-0.5 rounded-xl backdrop-blur-xl bg-[#291002]/70 border border-[#ffaa55]/30 text-[10px] font-semibold text-[#fff4e6]">
                      {m.theme || 'Grassland'}
                    </div>
                    <div className="absolute top-2 right-2 px-2.5 py-0.5 rounded-xl backdrop-blur-xl bg-[#291002]/70 border border-[#ffaa55]/30 text-[10px] font-semibold text-[#ffe0bd]">
                      {m.difficulty || 'Normal'}
                    </div>
                  </div>

                  <div className="p-3.5 space-y-2.5">
                    <div>
                      <h3 className="text-sm font-semibold truncate">{m.title}</h3>
                      <div className="flex items-center justify-between text-[11px] opacity-70 mt-0.5 gap-2">
                        <span className="inline-flex items-center gap-1 min-w-0">
                          <span className="truncate">By {m.authorName || 'Cubio'}</span>
                          {isBtUser(m.authorName, m.authorId) && <BtTag size="xs" />}
                        </span>
                        {m.worldRecordTimeMs ? (
                          <span className="flex items-center gap-1 font-medium text-[#994200] dark:text-[#ffae52]">
                            <Trophy className="w-3 h-3" />
                            {formatRecordTimeMs(m.worldRecordTimeMs)}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <Flag className="w-3 h-3" />
                            {m.playCount || 0} plays
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onPlayMap(m);
                      }}
                      className={`w-full py-2 rounded-xl ${primaryActionBtn} text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Play Map</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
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
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 backdrop-blur-xl bg-[#1a0901]/65">
          <div
            className={`w-full ${
              levelPickerView === 'paperwhite' ||
              levelPickerView === 'newworld' ||
              levelPickerView === 'retro' ||
              levelPickerView === 'choice'
                ? 'max-w-5xl'
                : 'max-w-3xl'
            } max-h-[86vh] overflow-y-auto rounded-3xl backdrop-blur-3xl ${
              levelPickerView === 'paperwhite'
                ? 'bg-white/75 dark:bg-zinc-900/75 border border-zinc-300/70 dark:border-zinc-700/70 text-zinc-900 dark:text-zinc-100'
                : levelPickerView === 'newworld'
                ? 'bg-fuchsia-950/75 border border-pink-400/45 text-white'
                : levelPickerView === 'retro'
                ? 'bg-[#9bbc0f]/80 dark:bg-[#0f380f]/85 border border-[#306230]/75 dark:border-[#8bac0f]/55 text-[#0f380f] dark:text-[#9bbc0f]'
                : 'bg-[#ffd9b3]/80 dark:bg-[#291002]/80 border border-[#ffaa55]/65 dark:border-[#9e4708]/60'
            } p-5 sm:p-6 shadow-2xl space-y-5`}
          >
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
                      <span className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-xs font-bold flex items-center gap-1.5">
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
                      <h2 className="text-lg font-bold">Choose a Cubio Level</h2>
                      <p className="text-xs opacity-70">Select any featured Cubio level to play</p>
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {cubioMaps.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setShowLevelPicker(false);
                        onPlayMap(m);
                      }}
                      className="rounded-2xl backdrop-blur-xl bg-white/50 hover:bg-white/70 dark:bg-[#3b1803]/65 dark:hover:bg-[#4d2004]/80 border border-white/65 dark:border-[#9e4708]/45 p-3 flex items-center gap-3 text-left transition cursor-pointer"
                    >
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
                        className="px-3.5 py-2 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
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
                            ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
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

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[54vh] overflow-y-auto pr-1">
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
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-[10px] font-bold">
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
                        <span className="p-2 rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shrink-0">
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

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[54vh] overflow-y-auto pr-1">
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

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[54vh] overflow-y-auto pr-1">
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
            else onOpenWorkshop();
          }}
          onCreateAddon={() => {
            if (onOpenAddon) onOpenAddon(true);
            else setShowAddonHub(true);
          }}
          onCreateWorld={() => {
            if (onCreateWorld) onCreateWorld();
            else onOpenWorkshop();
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
            else onOpenWorkshop();
          }}
          onOpenMap={(savedMap) => {
            setShowEditorChoice(false);
            if (onStartEditor) onStartEditor(savedMap);
            else onOpenWorkshop();
          }}
          onClose={() => {
            setShowEditorChoice(false);
            loadUserMaps();
          }}
        />
      )}

      {showSettingsModal && (
        <SettingsModal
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
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {showVersionLog && <VersionLogModal onClose={() => setShowVersionLog(false)} />}

      {showTutorialModal && <TutorialModal onClose={() => setShowTutorialModal(false)} />}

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

      {false && onPlayRandom && null}
    </div>
  );
};
