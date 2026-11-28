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
import { GlobalSeasonalBackdrop, getThemeHeaderClass, useAppTheme } from '../services/appTheme';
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

  // Merged Workshop state: Your Maps + Random 5 Maps
  const [userMaps, setUserMaps] = useState<GameMap[]>(() => getLocalMaps());
  const [loadingUserMaps, setLoadingUserMaps] = useState(false);
  const [mapQuery, setMapQuery] = useState('');
  const [explorePool, setExplorePool] = useState<GameMap[]>(() => DEFAULT_MAPS);
  const [randomFiveMaps, setRandomFiveMaps] = useState<GameMap[]>(() => DEFAULT_MAPS.slice(0, 5));
  const [loadingRandomMaps, setLoadingRandomMaps] = useState(false);

  // Modals opened directly from Home App Grid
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

  const appGridItems = [
    {
      id: 'create',
      title: 'Create',
      subtitle: 'Build maps, worlds & add-ons',
      icon: Plus,
      tint: 'from-indigo-400/45 to-sky-500/45 border-indigo-300/75',
      iconColor: 'text-indigo-700 dark:text-indigo-200',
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
      tint: 'from-sky-400/40 to-cyan-500/40 border-sky-300/70',
      iconColor: 'text-sky-700 dark:text-sky-200',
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
      tint: 'from-emerald-400/40 to-sky-500/40 border-emerald-300/70',
      iconColor: 'text-emerald-700 dark:text-emerald-200',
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
      tint: 'from-teal-400/40 to-emerald-500/40 border-teal-300/70',
      iconColor: 'text-teal-700 dark:text-teal-200',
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
      tint: 'from-violet-400/40 to-indigo-500/40 border-violet-300/70',
      iconColor: 'text-violet-700 dark:text-violet-200',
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
      tint: 'from-cyan-400/40 to-indigo-500/40 border-cyan-300/70',
      iconColor: 'text-cyan-700 dark:text-cyan-200',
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
      tint: 'from-emerald-400/40 to-lime-500/35 border-emerald-300/70',
      iconColor: 'text-emerald-700 dark:text-emerald-200',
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
      tint: 'from-amber-400/40 to-orange-500/40 border-amber-300/70',
      iconColor: 'text-amber-700 dark:text-amber-200',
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
      tint: 'from-amber-400/40 to-emerald-500/40 border-amber-300/70',
      iconColor: 'text-amber-800 dark:text-amber-200',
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
      tint: 'from-fuchsia-400/40 to-violet-500/40 border-fuchsia-300/70',
      iconColor: 'text-fuchsia-700 dark:text-fuchsia-200',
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
      tint: 'from-blue-400/40 to-cyan-500/40 border-blue-300/70',
      iconColor: 'text-blue-700 dark:text-blue-200',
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
      tint: 'from-rose-400/40 to-pink-500/40 border-rose-300/70',
      iconColor: 'text-rose-700 dark:text-rose-200',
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
      tint: 'from-amber-400/40 to-yellow-500/35 border-amber-300/70',
      iconColor: 'text-amber-700 dark:text-amber-200',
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
      tint: 'from-purple-400/40 to-fuchsia-500/40 border-purple-300/70',
      iconColor: 'text-purple-700 dark:text-purple-200',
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
      tint: 'from-slate-300/45 to-slate-500/35 border-white/70',
      iconColor: 'text-slate-800 dark:text-slate-100',
      onClick: () => {
        sounds.playClick();
        setShowSettingsModal(true);
      },
    },
  ];

  return (
    <div className="relative min-h-screen w-full overflow-y-auto text-slate-900 dark:text-white">
      <GlobalSeasonalBackdrop />

      {/* Top Blurred Glass Navigation Header */}
      <header
        className={`sticky top-0 z-20 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 ${getThemeHeaderClass(
          theme.active
        )}`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenCubioProfile}
            className="flex items-center gap-2.5 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/20 px-3 py-1.5 shadow-md transition cursor-pointer"
          >
            <DancingAvatar avatar={cubioAvatar} size={34} />
            <div className="text-left">
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-black tracking-tight">Cubio</span>
                <OfficialTag />
              </div>
              <p className="text-[11px] font-semibold opacity-75 hidden sm:block">
                Home, Workshop &amp; Apps
              </p>
            </div>
          </button>

          {theme.christmas && (
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-2xl backdrop-blur-xl bg-rose-500/20 border border-rose-300/50 text-xs font-black text-rose-900 dark:text-rose-100">
              <Snowflake className="w-3.5 h-3.5" />
              <span>Holiday Season</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isOnline && (
            <span
              className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-amber-500/25 border border-amber-300/60 text-xs font-black text-amber-950 dark:text-amber-100 flex items-center gap-1.5 shadow-sm"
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
            className={`px-3 py-1.5 rounded-2xl backdrop-blur-xl border text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer ${
              chatUnreadCount > 0
                ? 'bg-sky-500/30 hover:bg-sky-500/45 border-sky-300/75 text-sky-950 dark:text-white'
                : 'bg-white/35 hover:bg-white/50 dark:bg-white/10 dark:hover:bg-white/20 border-white/60 dark:border-white/20'
            }`}
            title="Open Chat"
          >
            <MessageSquare className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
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
            className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-300/60 text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            title="Choose which screen opens as your Homescreen"
          >
            <Pin className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-300" />
            <span className="hidden sm:inline">Pinned: {currentPinLabel}</span>
            <span className="sm:hidden">Pin</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPets('storage')}
            className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-amber-400/25 hover:bg-amber-400/40 border border-amber-300/60 text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Coins className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
            <span>{wallet.coins}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/50 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/20 text-xs font-black flex items-center gap-2 shadow-sm transition cursor-pointer"
          >
            <AvatarRenderer avatar={avatar} size={22} />
            <span className="max-w-[96px] truncate">{avatar.name || 'Account'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            title="Settings"
            className="p-2 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/50 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/20 shadow-sm transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6 pb-16">
        {/* Hero Card: Focused on Playing Cubio's Maps + Create + Explore + Workshop */}
        <section className="rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-slate-900/45 border border-white/60 dark:border-white/15 p-5 sm:p-7 shadow-2xl">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4">
              <div className="p-3 rounded-3xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/75 dark:border-white/20 shadow-xl shrink-0">
                <DancingAvatar avatar={cubioAvatar} size={64} showMusicNotes />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                    Play Cubio&apos;s Featured Worlds
                  </h1>
                  <OfficialTag size="sm" />
                </div>
                <p className="text-xs sm:text-sm opacity-80 max-w-xl leading-relaxed">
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
                className="px-5 py-3 rounded-2xl backdrop-blur-xl bg-sky-500/85 hover:bg-sky-500 text-white text-sm font-black flex items-center gap-2 shadow-lg transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Play Cubio Level</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowCreatePicker(true);
                }}
                className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-indigo-600/85 hover:bg-indigo-500 text-white text-sm font-black flex items-center gap-2 shadow-md transition cursor-pointer"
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
                className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-sm font-black flex items-center gap-2 shadow-md transition cursor-pointer"
              >
                <Compass className="w-4 h-4 text-sky-600 dark:text-sky-300" />
                <span>Community Maps</span>
              </button>
            </div>
          </div>
        </section>

        {/* Blurred Glass App Grid (includes Create & My Maps + Chat + Workshop + All Apps) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-black uppercase tracking-wider opacity-75">
              Cubio Apps
            </h2>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                myMapsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="text-xs font-bold opacity-75 hover:opacity-100 underline-offset-2 hover:underline cursor-pointer"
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
                  className={`group rounded-3xl backdrop-blur-2xl bg-gradient-to-br ${item.tint} bg-white/30 dark:bg-slate-900/40 border p-4 text-left shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3.5`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-slate-950/45 border border-white/70 dark:border-white/20 flex items-center justify-center shadow-sm ${item.iconColor}`}
                    >
                      <IconComp className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {badgeCount > 0 && (
                        <span className="px-2 py-0.5 rounded-xl backdrop-blur-xl bg-sky-500 text-white text-[10px] font-black shadow tabular-nums">
                          {badgeCount}
                        </span>
                      )}
                      <ArrowRight className="w-4 h-4 opacity-40 group-hover:opacity-90 group-hover:translate-x-0.5 transition" />
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-black tracking-tight">{item.title}</h3>
                    <p className="text-[11px] opacity-75 truncate">{item.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Merged Workshop Section: Random 5 Maps + All Maps You Made */}
        <section
          ref={myMapsSectionRef}
          id="my-maps-section"
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch"
        >
          {/* Left Column: Random 5 Maps */}
          <div className="lg:col-span-5 flex flex-col max-h-[460px] rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-slate-900/45 border border-white/65 dark:border-white/15 shadow-xl overflow-hidden">
            <div className="p-4 border-b border-white/60 dark:border-white/15 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-600 dark:text-emerald-300 shrink-0">
                  <Compass className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-black tracking-tight truncate">
                    Random 5 Maps
                  </h2>
                  <p className="text-[11px] opacity-75 truncate">
                    Jump right into 5 random levels
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleShuffleFive}
                disabled={loadingRandomMaps}
                className="px-3 py-2 rounded-xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 shadow-sm"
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
                  className="p-3 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/75 dark:border-white/15 flex items-center justify-between gap-3 transition cursor-pointer group shadow-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition truncate">
                      {m.title || 'Untitled Map'}
                    </div>
                    <div className="text-[11px] opacity-75 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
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
                    className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Play</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Your Maps (All Maps You Made) */}
          <div className="lg:col-span-7 flex flex-col max-h-[460px] rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-slate-900/45 border border-white/65 dark:border-white/15 shadow-xl overflow-hidden">
            <div className="p-4 border-b border-white/60 dark:border-white/15 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-sky-500/15 border border-sky-300/60 text-sky-600 dark:text-sky-300">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-black tracking-tight">Your Maps</h2>
                    <span className="text-xs font-black text-sky-700 dark:text-sky-300 tabular-nums">
                      ({userMaps.length})
                    </span>
                  </div>
                  <p className="text-[11px] opacity-75">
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
                  className="p-2 rounded-xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 transition cursor-pointer shrink-0 shadow-sm"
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
                  className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create</span>
                </button>
              </div>
            </div>

            <div className="px-4 py-2.5 border-b border-white/50 dark:border-white/10 bg-white/25 dark:bg-white/[0.03] shrink-0">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 opacity-60 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={mapQuery}
                  onChange={(e) => setMapQuery(e.target.value)}
                  placeholder="Search your maps by title, theme, or difficulty..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl backdrop-blur-xl bg-white/65 dark:bg-slate-900/50 border border-white/75 dark:border-white/15 focus:border-indigo-400 text-xs placeholder-slate-500 dark:placeholder-slate-400 focus:outline-none transition"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {loadingUserMaps && userMaps.length === 0 ? (
                <div className="py-10 text-center text-xs opacity-75 flex flex-col items-center gap-2">
                  <RefreshCw className="w-5 h-5 text-sky-600 dark:text-sky-300 animate-spin" />
                  <span>Loading your maps...</span>
                </div>
              ) : filteredUserMaps.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-3">
                  <div className="text-sm font-bold">
                    {mapQuery.trim()
                      ? 'No maps match that search.'
                      : 'You have not saved any maps yet.'}
                  </div>
                  <p className="text-xs opacity-75 max-w-sm mx-auto">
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
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition cursor-pointer shadow-sm"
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
                    className="p-3 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border border-white/75 dark:border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition cursor-pointer group shadow-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold group-hover:text-indigo-700 dark:group-hover:text-sky-300 transition truncate">
                        {m.title || 'Untitled Map'}
                      </div>
                      <div className="text-[11px] opacity-75 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>{m.theme}</span>
                        <span>·</span>
                        <span>{m.difficulty}</span>
                        <span>·</span>
                        <span className="tabular-nums">{m.elements.length} elements</span>
                        <span>·</span>
                        <span
                          className={
                            m.verified
                              ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                              : 'text-amber-700 dark:text-amber-300 font-semibold'
                          }
                        >
                          {m.verified ? 'Verified' : 'Draft'}
                        </span>
                        {pendingPublishIds.includes(m.id) && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg backdrop-blur-md bg-amber-500/20 border border-amber-400/50 text-amber-900 dark:text-amber-200 text-[10px] font-black">
                              <Cloud className="w-2.5 h-2.5" />
                              <span>Waiting for Internet to Publish</span>
                            </span>
                          </>
                        )}
                        {m.worldRecordTimeMs && m.worldRecordTimeMs > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-amber-700 dark:text-amber-300 font-mono font-bold">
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
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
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
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteMap(e, m.id)}
                        className="p-1.5 rounded-xl backdrop-blur-xl bg-white/70 hover:bg-rose-500/20 dark:bg-white/10 dark:hover:bg-rose-500/25 opacity-80 hover:opacity-100 hover:text-rose-600 dark:hover:text-rose-300 border border-white/75 dark:border-white/15 transition cursor-pointer shrink-0"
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

        {/* Play Cubio's Maps Directly on Home Screen */}
        <section className="rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-slate-900/40 border border-white/55 dark:border-white/15 p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-sky-600 dark:text-sky-300" />
              <h2 className="text-lg font-black tracking-tight">
                Play Cubio&apos;s Maps
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenCubioProfile}
                className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/40 hover:bg-white/60 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/20 text-xs font-bold cursor-pointer"
              >
                Cubio Hub
              </button>
              {onExploreWorlds && (
                <button
                  type="button"
                  onClick={onExploreWorlds}
                  className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-300/60 text-xs font-bold cursor-pointer"
                >
                  Community Worlds
                </button>
              )}
              <button
                type="button"
                onClick={onOpenExplore}
                className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-sky-500/25 hover:bg-sky-500/40 border border-sky-300/60 text-xs font-black cursor-pointer"
              >
                All Community Maps
              </button>
            </div>
          </div>

          {loadingMaps && featuredShowcaseMaps.length === 0 ? (
            <div className="py-10 text-center text-sm font-semibold opacity-70">
              Loading Cubio levels...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {featuredShowcaseMaps.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-slate-950/45 border border-white/70 dark:border-white/15 overflow-hidden shadow-lg flex flex-col justify-between group"
                >
                  <div className="relative h-36 w-full overflow-hidden">
                    <MapThumbnail map={m} className="w-full h-full object-cover" />
                    <div className="absolute top-2 left-2 px-2.5 py-0.5 rounded-xl backdrop-blur-xl bg-slate-950/55 border border-white/30 text-[10px] font-black text-white">
                      {m.theme || 'Grassland'}
                    </div>
                    <div className="absolute top-2 right-2 px-2.5 py-0.5 rounded-xl backdrop-blur-xl bg-slate-950/55 border border-white/30 text-[10px] font-black text-white">
                      {m.difficulty || 'Normal'}
                    </div>
                  </div>

                  <div className="p-3.5 space-y-2.5">
                    <div>
                      <h3 className="text-sm font-black truncate">{m.title}</h3>
                      <div className="flex items-center justify-between text-[11px] opacity-75 mt-0.5">
                        <span className="truncate">By {m.authorName || 'Cubio'}</span>
                        {m.worldRecordTimeMs ? (
                          <span className="flex items-center gap-1 font-bold text-amber-600 dark:text-amber-300">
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
                      className="w-full py-2 rounded-xl backdrop-blur-xl bg-sky-500/85 hover:bg-sky-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow transition cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>Play Map</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Pin Homescreen Picker Modal */}
      {showPinPicker && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/40"
          onClick={() => setShowPinPicker(false)}
        >
          <div
            className="w-full max-w-xl rounded-3xl backdrop-blur-3xl bg-white/75 dark:bg-slate-900/85 border border-white/80 dark:border-white/20 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-indigo-700 dark:text-indigo-300">
                  <Pin className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-lg font-black">Pin Your Homescreen</h2>
                  <p className="text-xs opacity-75">
                    Pick which view opens automatically when you visit the root homepage
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPinPicker(false)}
                className="p-2 rounded-2xl bg-white/40 dark:bg-white/10 hover:bg-white/60 cursor-pointer"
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
                        ? 'bg-indigo-600/85 border-indigo-300 text-white shadow-md'
                        : 'bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border-white/70 dark:border-white/15'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-black truncate">{option.label}</div>
                      <div className={`text-[11px] truncate ${isActive ? 'text-white/85' : 'opacity-75'}`}>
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

      {/* Play -> Choose a Cubio Level Modal */}
      {showLevelPicker && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/40">
          <div className="w-full max-w-3xl max-h-[84vh] overflow-y-auto rounded-3xl backdrop-blur-3xl bg-white/75 dark:bg-slate-900/80 border border-white/80 dark:border-white/20 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <DancingAvatar avatar={cubioAvatar} size={36} />
                <div>
                  <h2 className="text-lg font-black">Choose a Cubio Level</h2>
                  <p className="text-xs opacity-75">Select any featured Cubio level to play</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLevelPicker(false)}
                className="p-2 rounded-2xl bg-white/40 dark:bg-white/10 hover:bg-white/60 cursor-pointer"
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
                  className="rounded-2xl backdrop-blur-xl bg-white/50 hover:bg-white/70 dark:bg-slate-950/45 dark:hover:bg-slate-950/70 border border-white/75 dark:border-white/15 p-3 flex items-center gap-3 text-left transition cursor-pointer shadow"
                >
                  <div className="w-24 h-16 rounded-xl overflow-hidden shrink-0 border border-white/50">
                    <MapThumbnail map={m} compact className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black truncate">{m.title}</p>
                    <p className="text-[11px] opacity-75">
                      {m.theme || 'Grassland'} · {m.difficulty || 'Normal'}
                    </p>
                  </div>
                  <span className="p-2 rounded-xl bg-sky-500 text-white shrink-0">
                    <Play className="w-3.5 h-3.5 fill-white" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Create Picker Modal */}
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

      {/* Saved Maps / Editor Choice Modal */}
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

      {/* Settings Modal */}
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
