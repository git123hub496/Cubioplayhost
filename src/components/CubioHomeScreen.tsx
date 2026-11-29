import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
  WifiOff,
  Cloud,
} from 'lucide-react';
import { AvatarConfig, GameMap, GameWorld } from '../types';
import {
  GlobalSeasonalBackdrop,
  getThemeHeaderClass,
  useAppTheme,
} from '../services/appTheme';
import { DancingAvatar } from './DancingAvatar';
import { AvatarRenderer } from './AvatarRenderer';
import { OfficialTag } from './OfficialTag';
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
import { getPetWallet, subscribePetWallet } from '../services/petService';
import {
  PINNED_HOME_OPTIONS,
  setPinnedHomescreen,
  usePinnedHomescreen,
} from '../services/pinService';
import { subscribeChatUnreadState } from '../services/chatNotificationService';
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
  activePartyCode?: string | null;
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
  activePartyCode,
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

  const [showLevelPicker, setShowLevelPicker] = useState(false);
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
  const [chatUnreadCount, setChatUnreadCount] = useState(0);
  const [isOnline, setIsOnline] = useState<boolean>(() => isOnlineNow());
  const [pendingPublishIds, setPendingPublishIds] = useState<string[]>(() =>
    getPendingPublishMapIds()
  );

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

  const currentPinLabel = useMemo(
    () => PINNED_HOME_OPTIONS.find((opt) => opt.id === pinnedHome)?.label || 'Cubio Home',
    [pinnedHome]
  );

  const softTileTint =
    'bg-orange-100/75 dark:bg-orange-900/45 border-orange-300/60 dark:border-orange-700/40';
  const softIconTone = 'text-orange-800/85 dark:text-orange-200/80';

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
  ];

  return (
    <div className="relative min-h-screen w-full overflow-y-auto bg-orange-200 dark:bg-orange-950 text-orange-950 dark:text-orange-50">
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
            className="flex items-center gap-2.5 rounded-2xl backdrop-blur-xl bg-white/40 hover:bg-white/55 dark:bg-orange-950/50 dark:hover:bg-orange-900/60 border border-white/60 dark:border-orange-700/40 px-3 py-1.5 shadow-sm transition cursor-pointer"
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
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-2xl backdrop-blur-xl bg-orange-300/35 border border-orange-400/40 text-xs font-semibold text-orange-950 dark:text-orange-100">
              <Snowflake className="w-3.5 h-3.5" />
              <span>Holiday Season</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isOnline && (
            <span
              className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-orange-300/40 border border-orange-400/45 text-xs font-semibold text-orange-950 dark:text-orange-100 flex items-center gap-1.5 shadow-sm"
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
                ? 'bg-orange-400/35 hover:bg-orange-400/45 border-orange-400/55 text-orange-950 dark:text-orange-100'
                : 'bg-white/40 hover:bg-white/55 dark:bg-orange-950/50 dark:hover:bg-orange-900/60 border-white/60 dark:border-orange-700/40'
            }`}
            title="Open Chat"
          >
            <MessageSquare className="w-3.5 h-3.5 text-orange-800/80 dark:text-orange-200/80" />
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
            className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/40 hover:bg-white/55 dark:bg-orange-950/50 dark:hover:bg-orange-900/60 border border-white/60 dark:border-orange-700/40 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            title="Choose which screen opens as your Homescreen"
          >
            <Pin className="w-3.5 h-3.5 text-orange-800/80 dark:text-orange-200/80" />
            <span className="hidden sm:inline">Pinned: {currentPinLabel}</span>
            <span className="sm:hidden">Pin</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPets('storage')}
            className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-orange-300/35 hover:bg-orange-300/50 border border-orange-400/45 dark:border-orange-700/40 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Coins className="w-3.5 h-3.5 text-orange-800/80 dark:text-orange-200/85" />
            <span>{wallet.coins}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/40 hover:bg-white/55 dark:bg-orange-950/50 dark:hover:bg-orange-900/60 border border-white/60 dark:border-orange-700/40 text-xs font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer"
          >
            <AvatarRenderer avatar={avatar} size={22} />
            <span className="max-w-[96px] truncate">{avatar.name || 'Account'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            title="Settings"
            className="p-2 rounded-2xl backdrop-blur-xl bg-white/40 hover:bg-white/55 dark:bg-orange-950/50 dark:hover:bg-orange-900/60 border border-white/60 dark:border-orange-700/40 shadow-sm transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6 pb-16">
        <section className="rounded-3xl backdrop-blur-2xl bg-orange-100/75 dark:bg-orange-900/45 border border-orange-300/60 dark:border-orange-700/40 p-5 sm:p-7 shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4">
              <div className="p-3 rounded-3xl backdrop-blur-xl bg-orange-200/75 dark:bg-orange-950/60 border border-orange-300/65 dark:border-orange-700/40 shadow-sm shrink-0">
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
                  setShowLevelPicker(true);
                }}
                className="px-5 py-3 rounded-2xl bg-orange-400 hover:bg-orange-300 dark:bg-orange-700 dark:hover:bg-orange-600 text-orange-950 dark:text-orange-50 text-sm font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer"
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
                className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-orange-300/45 hover:bg-orange-300/60 dark:bg-orange-800/50 dark:hover:bg-orange-800/70 border border-orange-400/50 dark:border-orange-700/40 text-orange-950 dark:text-orange-100 text-sm font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer"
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
                className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/65 dark:bg-orange-950/55 dark:hover:bg-orange-900/70 border border-white/65 dark:border-orange-700/40 text-sm font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Compass className="w-4 h-4 text-orange-800/80 dark:text-orange-200/80" />
                <span>Community Maps</span>
              </button>
            </div>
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
                      className={`w-10 h-10 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-orange-950/65 border border-white/65 dark:border-orange-700/40 flex items-center justify-center ${item.iconColor}`}
                    >
                      <IconComp className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {badgeCount > 0 && (
                        <span className="px-2 py-0.5 rounded-xl bg-orange-400 dark:bg-orange-700 text-orange-950 dark:text-orange-50 text-[10px] font-bold tabular-nums">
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
          <div className="lg:col-span-5 flex flex-col max-h-[460px] rounded-3xl backdrop-blur-2xl bg-orange-100/75 dark:bg-orange-900/45 border border-orange-300/60 dark:border-orange-700/40 shadow-lg overflow-hidden">
            <div className="p-4 border-b border-orange-300/50 dark:border-orange-700/35 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-xl bg-orange-300/40 dark:bg-orange-800/50 border border-orange-400/40 dark:border-orange-700/40 text-orange-800 dark:text-orange-200 shrink-0">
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
                className="px-3 py-2 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/75 dark:bg-orange-950/55 dark:hover:bg-orange-900/70 border border-white/65 dark:border-orange-700/40 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0"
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
                  className="p-3 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-orange-950/50 dark:hover:bg-orange-900/65 border border-white/65 dark:border-orange-700/35 flex items-center justify-between gap-3 transition cursor-pointer group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold group-hover:text-orange-800 dark:group-hover:text-orange-200 transition truncate">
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
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      sounds.playClick();
                      onPlayMap(m);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-orange-400 hover:bg-orange-300 dark:bg-orange-700 dark:hover:bg-orange-600 text-orange-950 dark:text-orange-50 text-xs font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Play</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col max-h-[460px] rounded-3xl backdrop-blur-2xl bg-orange-100/75 dark:bg-orange-900/45 border border-orange-300/60 dark:border-orange-700/40 shadow-lg overflow-hidden">
            <div className="p-4 border-b border-orange-300/50 dark:border-orange-700/35 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-orange-300/40 dark:bg-orange-800/50 border border-orange-400/40 dark:border-orange-700/40 text-orange-800 dark:text-orange-200">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold tracking-tight">Your Maps</h2>
                    <span className="text-xs font-semibold text-orange-800 dark:text-orange-200/80 tabular-nums">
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
                  className="p-2 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-white/75 dark:bg-orange-950/55 dark:hover:bg-orange-900/70 border border-white/65 dark:border-orange-700/40 transition cursor-pointer shrink-0"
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
                  className="px-3 py-2 rounded-xl bg-orange-400 hover:bg-orange-300 dark:bg-orange-700 dark:hover:bg-orange-600 text-orange-950 dark:text-orange-50 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create</span>
                </button>
              </div>
            </div>

            <div className="px-4 py-2.5 border-b border-orange-300/40 dark:border-orange-700/30 bg-orange-200/45 dark:bg-orange-950/45 shrink-0">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 opacity-50 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={mapQuery}
                  onChange={(e) => setMapQuery(e.target.value)}
                  placeholder="Search your maps by title, theme, or difficulty..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl backdrop-blur-xl bg-white/60 dark:bg-orange-950/65 border border-white/65 dark:border-orange-700/40 focus:border-orange-500 text-xs placeholder-orange-950/45 dark:placeholder-orange-100/35 focus:outline-none transition"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {loadingUserMaps && userMaps.length === 0 ? (
                <div className="py-10 text-center text-xs opacity-70 flex flex-col items-center gap-2">
                  <RefreshCw className="w-5 h-5 text-orange-800 dark:text-orange-200 animate-spin" />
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
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-400 hover:bg-orange-300 dark:bg-orange-700 dark:hover:bg-orange-600 text-orange-950 dark:text-orange-50 text-xs font-semibold transition cursor-pointer"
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
                    className="p-3 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-orange-950/50 dark:hover:bg-orange-900/65 border border-white/65 dark:border-orange-700/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition cursor-pointer group"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold group-hover:text-orange-800 dark:group-hover:text-orange-200 transition truncate">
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
                              ? 'text-orange-900 dark:text-orange-200 font-medium'
                              : 'text-orange-800/80 dark:text-orange-300/80 font-medium'
                          }
                        >
                          {m.verified ? 'Verified' : 'Draft'}
                        </span>
                        {pendingPublishIds.includes(m.id) && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg backdrop-blur-md bg-orange-300/35 dark:bg-orange-800/50 border border-orange-400/40 dark:border-orange-700/40 text-orange-950 dark:text-orange-200 text-[10px] font-semibold">
                              <Cloud className="w-2.5 h-2.5" />
                              <span>Waiting for Internet to Publish</span>
                            </span>
                          </>
                        )}
                        {m.worldRecordTimeMs && m.worldRecordTimeMs > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-orange-900 dark:text-orange-200 font-mono font-medium">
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
                        className="px-3 py-1.5 rounded-xl bg-orange-400 hover:bg-orange-300 dark:bg-orange-700 dark:hover:bg-orange-600 text-orange-950 dark:text-orange-50 text-xs font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0"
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
                        className="px-3 py-1.5 rounded-xl bg-white/55 hover:bg-white/75 dark:bg-orange-950/55 dark:hover:bg-orange-900/70 border border-white/65 dark:border-orange-700/40 text-xs font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteMap(e, m.id)}
                        className="p-1.5 rounded-xl backdrop-blur-xl bg-white/55 hover:bg-orange-400/25 dark:bg-orange-950/55 dark:hover:bg-orange-800/50 opacity-75 hover:opacity-100 border border-white/65 dark:border-orange-700/40 transition cursor-pointer shrink-0"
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

        <section className="rounded-3xl backdrop-blur-2xl bg-orange-100/75 dark:bg-orange-900/45 border border-orange-300/60 dark:border-orange-700/40 p-5 sm:p-6 shadow-lg space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-orange-800/80 dark:text-orange-200/80" />
              <h2 className="text-lg font-bold tracking-tight">
                Play Cubio&apos;s Maps
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenCubioProfile}
                className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/45 hover:bg-white/65 dark:bg-orange-950/55 dark:hover:bg-orange-900/70 border border-white/65 dark:border-orange-700/40 text-xs font-semibold cursor-pointer"
              >
                Cubio Hub
              </button>
              {onExploreWorlds && (
                <button
                  type="button"
                  onClick={onExploreWorlds}
                  className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-orange-300/35 hover:bg-orange-300/50 dark:bg-orange-800/45 dark:hover:bg-orange-800/65 border border-orange-400/45 dark:border-orange-700/40 text-xs font-semibold cursor-pointer"
                >
                  Community Worlds
                </button>
              )}
              <button
                type="button"
                onClick={onOpenExplore}
                className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-orange-400/35 hover:bg-orange-400/50 dark:bg-orange-700/50 dark:hover:bg-orange-700/70 border border-orange-400/55 dark:border-orange-600/50 text-xs font-semibold cursor-pointer"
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
                  className="rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-orange-950/60 border border-white/65 dark:border-orange-700/40 overflow-hidden shadow-sm flex flex-col justify-between group"
                >
                  <div className="relative h-36 w-full overflow-hidden">
                    <MapThumbnail map={m} className="w-full h-full object-cover" />
                    <div className="absolute top-2 left-2 px-2.5 py-0.5 rounded-xl backdrop-blur-xl bg-orange-950/65 border border-orange-300/25 text-[10px] font-semibold text-orange-100">
                      {m.theme || 'Grassland'}
                    </div>
                    <div className="absolute top-2 right-2 px-2.5 py-0.5 rounded-xl backdrop-blur-xl bg-orange-950/65 border border-orange-300/25 text-[10px] font-semibold text-orange-200">
                      {m.difficulty || 'Normal'}
                    </div>
                  </div>

                  <div className="p-3.5 space-y-2.5">
                    <div>
                      <h3 className="text-sm font-semibold truncate">{m.title}</h3>
                      <div className="flex items-center justify-between text-[11px] opacity-70 mt-0.5">
                        <span className="truncate">By {m.authorName || 'Cubio'}</span>
                        {m.worldRecordTimeMs ? (
                          <span className="flex items-center gap-1 font-medium text-orange-900 dark:text-orange-200">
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
                      className="w-full py-2 rounded-xl bg-orange-400 hover:bg-orange-300 dark:bg-orange-700 dark:hover:bg-orange-600 text-orange-950 dark:text-orange-50 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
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

      {showPinPicker && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4 backdrop-blur-xl bg-orange-950/60"
          onClick={() => setShowPinPicker(false)}
        >
          <div
            className="w-full max-w-xl rounded-3xl backdrop-blur-3xl bg-orange-100/90 dark:bg-orange-950/90 border border-orange-300/70 dark:border-orange-700/50 p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-orange-300/40 dark:bg-orange-800/50 border border-orange-400/40 dark:border-orange-700/40 text-orange-800 dark:text-orange-200">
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
                className="p-2 rounded-2xl bg-white/45 dark:bg-orange-900/50 hover:bg-white/65 cursor-pointer"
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
                        ? 'bg-orange-400 dark:bg-orange-700 border-orange-500/60 text-orange-950 dark:text-orange-50 shadow-sm'
                        : 'bg-white/50 hover:bg-white/70 dark:bg-orange-900/45 dark:hover:bg-orange-900/65 border-white/65 dark:border-orange-700/35'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{option.label}</div>
                      <div className={`text-[11px] truncate ${isActive ? 'opacity-80' : 'opacity-70'}`}>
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
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 backdrop-blur-xl bg-orange-950/60">
          <div className="w-full max-w-3xl max-h-[84vh] overflow-y-auto rounded-3xl backdrop-blur-3xl bg-orange-100/90 dark:bg-orange-950/90 border border-orange-300/70 dark:border-orange-700/50 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <DancingAvatar avatar={cubioAvatar} size={36} />
                <div>
                  <h2 className="text-lg font-bold">Choose a Cubio Level</h2>
                  <p className="text-xs opacity-70">Select any featured Cubio level to play</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLevelPicker(false)}
                className="p-2 rounded-2xl bg-white/45 dark:bg-orange-900/50 hover:bg-white/65 cursor-pointer"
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
                  className="rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-orange-900/45 dark:hover:bg-orange-900/70 border border-white/65 dark:border-orange-700/35 p-3 flex items-center gap-3 text-left transition cursor-pointer"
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
                  <span className="p-2 rounded-xl bg-orange-400 dark:bg-orange-700 text-orange-950 dark:text-orange-50 shrink-0">
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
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

      {false && onPlayRandom && null}
    </div>
  );
};
