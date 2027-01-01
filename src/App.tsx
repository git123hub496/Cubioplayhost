import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import {
  GameMap,
  GameWorld,
  AvatarConfig,
  AppView,
  WorldRecordClaimResult,
} from './types';
import { LevelEditor } from './components/LevelEditor';
import { GameCanvas } from './components/GameCanvas';
import { ExploreView } from './components/ExploreView';
import { VictoryModal } from './components/VictoryModal';
import { AddonRequirementModal } from './components/AddonRequirementModal';
import { ExtensionRequirementModal } from './components/ExtensionRequirementModal';
import { CubioParentalOverlay } from './components/CubioParentalOverlay';
import { mapNeedsExtension } from './services/extensionService';
import {
  appendParentalLog,
  computeParentalLiveStatus,
  getLocalParentalConfig,
  isMapKidSafe,
  useParentalControl,
  useParentalScreenTimeTicker,
} from './services/parentalService';
import { AuthModal } from './components/AuthModal';
import { TutorialModal } from './components/TutorialModal';
import { ConsoleSidebar } from './components/ConsoleSidebar';
import { ConsoleKeyboardOverlay } from './components/ConsoleKeyboardOverlay';
import { PartyPickerModal } from './components/PartyPickerModal';
import { CubioHomeScreen } from './components/CubioHomeScreen';
import {
  startCubioServersClient,
  updateCubioServerPresence,
} from './services/cubioServersService';
import {
  MashupState,
  findNewOpponent,
  getMashupState,
  isMashupActive,
  leaveMashup,
  requestRematch,
  subscribeMashup,
} from './services/mashupService';
import { WhatsNewModal } from './components/WhatsNewModal';

const AddonView = lazy(() =>
  import('./components/AddonView').then((m) => ({ default: m.AddonView }))
);
const PluginsView = lazy(() =>
  import('./components/PluginsView').then((m) => ({ default: m.PluginsView }))
);
const ExtensionsView = lazy(() =>
  import('./components/ExtensionsView').then((m) => ({ default: m.ExtensionsView }))
);
const WorldEditor = lazy(() =>
  import('./components/WorldEditor').then((m) => ({ default: m.WorldEditor }))
);
const WorldPlayView = lazy(() =>
  import('./components/WorldPlayView').then((m) => ({ default: m.WorldPlayView }))
);
const LeaderboardsView = lazy(() =>
  import('./components/LeaderboardsView').then((m) => ({ default: m.LeaderboardsView }))
);
const CubioView = lazy(() =>
  import('./components/CubioView').then((m) => ({ default: m.CubioView }))
);
const PetsView = lazy(() =>
  import('./components/PetsView').then((m) => ({ default: m.PetsView }))
);
const PetMarketView = lazy(() =>
  import('./components/PetMarketView').then((m) => ({ default: m.PetMarketView }))
);
const ShacksView = lazy(() =>
  import('./components/ShacksView').then((m) => ({ default: m.ShacksView }))
);
const WifiPartyModal = lazy(() =>
  import('./components/WifiPartyModal').then((m) => ({ default: m.WifiPartyModal }))
);
const RoomPhoneControllerView = lazy(() =>
  import('./components/RoomPhoneControllerView').then((m) => ({
    default: m.RoomPhoneControllerView,
  }))
);
const SplitScreenView = lazy(() =>
  import('./components/SplitScreenView').then((m) => ({ default: m.SplitScreenView }))
);
const CubiomasEventView = lazy(() =>
  import('./components/CubiomasEventView').then((m) => ({ default: m.CubiomasEventView }))
);
const SurvivalView = lazy(() =>
  import('./components/SurvivalView').then((m) => ({ default: m.SurvivalView }))
);
const SoundEditorView = lazy(() =>
  import('./components/SoundEditorView').then((m) => ({ default: m.SoundEditorView }))
);
const ChatView = lazy(() =>
  import('./components/ChatView').then((m) => ({ default: m.ChatView }))
);
const FetcherView = lazy(() =>
  import('./components/FetcherView').then((m) => ({ default: m.FetcherView }))
);
const MonitorView = lazy(() =>
  import('./components/MonitorView').then((m) => ({ default: m.MonitorView }))
);
const PageViewsView = lazy(() =>
  import('./components/PageViewsPanel').then((m) => ({ default: m.PageViewsView }))
);
const FeedbackView = lazy(() =>
  import('./components/FeedbackView').then((m) => ({ default: m.FeedbackView }))
);
const ForumsView = lazy(() =>
  import('./components/ForumsView').then((m) => ({ default: m.ForumsView }))
);
const ClubsView = lazy(() =>
  import('./components/ClubsView').then((m) => ({ default: m.ClubsView }))
);
const EventScheduleView = lazy(() =>
  import('./components/EventScheduleView').then((m) => ({ default: m.EventScheduleView }))
);
const CubioAiLabView = lazy(() =>
  import('./components/CubioAiLabView').then((m) => ({ default: m.CubioAiLabView }))
);
const MapEditorChoiceModal = lazy(() =>
  import('./components/MapEditorChoiceModal').then((m) => ({ default: m.MapEditorChoiceModal }))
);
const ProfileModal = lazy(() =>
  import('./components/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);
const CubioServersView = lazy(() =>
  import('./components/CubioServersView').then((m) => ({ default: m.CubioServersView }))
);
const MashupsView = lazy(() =>
  import('./components/MashupsView').then((m) => ({ default: m.MashupsView }))
);
const MashupResultsModal = lazy(() =>
  import('./components/MashupsView').then((m) => ({ default: m.MashupResultsModal }))
);
const EmbedPortalView = lazy(() =>
  import('./components/EmbedView').then((m) => ({ default: m.EmbedPortalView }))
);
const WikiView = lazy(() =>
  import('./components/WikiView').then((m) => ({ default: m.WikiView }))
);
import {
  UpdateCatalogItem,
  acknowledgeCubioUpdates,
  checkPendingCubioUpdates,
} from './services/whatsNewService';
import {
  PartyData,
  subscribeActiveParty,
  leaveParty,
  returnPartyToLobby,
  startPartyGame,
  selectPartyWorldStage,
  getPartyPlayerId,
  normalizeRoomCode,
} from './services/partyService';
import { startGlobalGamepadNavigator, useConsoleMode } from './services/gamepadService';
import { startFoldableLayoutSync } from './services/foldableService';
import {
  enableHalloweenAddon,
  enableChristmasAddon,
  enableThanksgivingAddon,
} from './services/addonService';
import { DEFAULT_MAPS } from './services/defaultMaps';
import {
  PAPERWHITE_TOTAL_LEVELS,
  getPaperWhiteLevelNumber,
  getPaperWhiteMapByLevel,
  getPaperWhiteProgress,
  isPaperWhiteMapId,
  markPaperWhiteLevelCleared,
} from './services/paperWhiteCampaign';
import {
  NEWWORLD_TOTAL_LEVELS,
  NewWorldChapterInfo,
  getNewWorldChapterForLevel,
  getNewWorldLevelNumber,
  getNewWorldMapByLevel,
  getNewWorldProgress,
  isNewWorldMapId,
  markNewWorldLevelCleared,
} from './services/newWorldCampaign';
import {
  RETRO_TOTAL_LEVELS,
  getRetroLevelNumber,
  getRetroMapByLevel,
  getRetroProgress,
  getRetroStageCode,
  getRetroWorldForLevel,
  isRetroMapId,
  markRetroLevelCleared,
} from './services/retroCampaign';
import {
  ZUBIO_TOTAL_STAGES,
  ZUBIO_WORLD_NODES,
  getZubioProgress,
  getZubioStageByNumber,
  getZubioStageNumber,
  isZubioMapId,
  markZubioStageCleared,
} from './services/zubioCampaign';
import {
  CUBIO_DEFAULT_AVATAR,
  ZUBIO_DEFAULT_AVATAR,
  ensureOfficialZubioAccount,
} from './services/cubioService';
const ZubioWorldView = lazy(() =>
  import('./components/ZubioWorldView').then((m) => ({ default: m.ZubioWorldView }))
);
const CubioMiniGamesView = lazy(() =>
  import('./components/CubioMiniGamesView').then((m) => ({ default: m.CubioMiniGamesView }))
);
import { flushQueuedClubCoins, recordClubActivity } from './services/clubsService';
import { CampaignCutsceneModal, CampaignCutsceneMode } from './components/CampaignCutsceneModal';
import { AchievementsView } from './components/AchievementsView';
import { AchievementUnlockOverlay } from './components/AchievementUnlockOverlay';
import { EditorGuidedTour } from './components/EditorGuidedTour';
import {
  evaluateAndUnlockAchievements,
  markAchievementFlag,
} from './services/achievementsService';
import {
  fetchMapById,
  fetchMapForEdit,
  fetchAllExploreMaps,
  incrementMapPlays,
  incrementMapClears,
  saveLocalMap,
  getLocalMaps,
  getRandomMap,
  generateMapId,
  getMapEditPath,
  getMyCreatorId,
  getCurrentUsername,
  attemptClaimWorldRecord,
  attemptClaimPetWorldRecord,
  syncUserOwnedMapsFromCloud,
  flushPendingPublishQueue,
  isOnlineNow,
  isLocalAccountMode,
} from './services/mapStorage';
import {
  fetchWorldById,
  resolveWorldStageMap,
  incrementWorldPlays,
  incrementWorldClears,
  markWorldStageCleared,
} from './services/worldStorage';
import {
  checkCurrentAccountHasPassword,
  completePendingFirebaseEmailLink,
  completePendingNovaIdCallback,
} from './services/authService';
import {
  beginLocalAvatarEdit,
  getMyProfile,
  incrementProfileStat,
  saveMyProfile,
  subscribeMyCloudProfileAndWallet,
  syncMyProfileFromCloud,
  getUserProfilePath,
} from './services/profileService';
import {
  applyCloudSnapshotToWallet,
  getEquippedPetInstances,
  isShacksAuthorized,
  syncPetWalletFromCloud,
} from './services/petService';
import { updateFaviconFromAvatar } from './services/faviconService';
import {
  attachLocalSkinToAvatar,
  saveLocalCubeSkin,
  stripLocalSkinFromAvatar,
} from './services/avatarStyle';
import { getPinnedHomescreen } from './services/pinService';
import {
  IncomingChatAlert,
  isChatNotificationsEnabled,
  startGlobalChatMonitor,
  subscribeIncomingChatAlerts,
} from './services/chatNotificationService';
import { testConnection } from './firebase';
import {
  Lock,
  ArrowLeft,
  LogIn,
  MessageSquare,
  X,
  Cloud,
  Infinity as InfinityIcon,
  Coins,
  Flag,
  Timer,
  Skull,
  RotateCcw,
} from 'lucide-react';
import {
  EndlessRunSession,
  EndlessRunSummary,
  createAiAssistedEndlessSession,
  createInitialEndlessSession,
  getOfflineCapableEndlessPool,
  loadEndlessMapPool,
} from './services/endlessModeService';
import { sounds } from './services/sound';
import { DevOverlay } from './components/DevOverlay';
import { toggleDevOverlay } from './services/devStatsService';
import { isInputCaptureActive } from './services/controlsService';
import { recordPageView } from './services/pageViewService';
import {
  getSimilarMapsToMap,
  pickNextRandomMapFromFeed,
  recordFeedKSkip,
  recordFeedMapCompleted,
  recordFeedMapPlayed,
  recordFeedMapReplayed,
  recordFeedQuit,
  recordFeedWorldCompleted,
} from './services/myFeedService';
import {
  refreshForLatestVersion,
  subscribeAppVersionUpdates,
} from './services/versionService';

const AVATAR_STORAGE_KEY = 'cag_player_avatar';

export default function App() {
  // Player avatar state (White square by default)
  const [avatar, setAvatar] = useState<AvatarConfig>(() => {
    try {
      const saved = localStorage.getItem(AVATAR_STORAGE_KEY);
      if (saved) return attachLocalSkinToAvatar(JSON.parse(saved));
    } catch {}
    return attachLocalSkinToAvatar({
      name: 'White Square',
      color: '#ffffff',
      eyeStyle: 'normal',
      hat: 'none',
      trail: 'none',
    });
  });

  // App navigation state
  const [currentView, setCurrentView] = useState<AppView>('title');
  const [wikiSlug, setWikiSlug] = useState<string | null>(null);
  const [exploreSection, setExploreSection] = useState<'maps' | 'worlds'>('maps');
  const [cubioInitialTab, setCubioInitialTab] = useState<'all' | 'maps' | 'worlds' | 'creations' | 'records'>('all');
  const [petsInitialTab, setPetsInitialTab] = useState<'storage' | 'eggs' | 'shop' | 'gifts'>('storage');
  const [activeMap, setActiveMap] = useState<GameMap>(DEFAULT_MAPS[0]);
  const [editorMap, setEditorMap] = useState<GameMap | null>(null);
  const [isVerificationMode, setIsVerificationMode] = useState(false);
  const [isEditorPlaytest, setIsEditorPlaytest] = useState(false);
  const [requiredAddonMap, setRequiredAddonMap] = useState<GameMap | null>(null);
  const [requiredExtensionMap, setRequiredExtensionMap] = useState<{
    map: GameMap;
    preserveWorldContext: boolean;
    verification?: boolean;
    editorPlaytest?: boolean;
  } | null>(null);
  const [soundEditorReturnMap, setSoundEditorReturnMap] = useState<GameMap | null>(null);
  const [soundEditorInitialTrackId, setSoundEditorInitialTrackId] = useState<string | null>(null);
  const [targetChatRoomId, setTargetChatRoomId] = useState<string | null>(null);
  const [globalChatToast, setGlobalChatToast] = useState<IncomingChatAlert | null>(null);
  const [publishSyncToast, setPublishSyncToast] = useState<string | null>(null);
  const [parentalNotice, setParentalNotice] = useState<string | null>(null);
  const parentalNoticeTimerRef = useRef<number | null>(null);

  useParentalScreenTimeTicker();
  const parentalStatus = useParentalControl();

  const showParentalNotice = useCallback((msg: string) => {
    setParentalNotice(msg);
    if (parentalNoticeTimerRef.current !== null) {
      window.clearTimeout(parentalNoticeTimerRef.current);
    }
    parentalNoticeTimerRef.current = window.setTimeout(() => {
      parentalNoticeTimerRef.current = null;
      setParentalNotice(null);
    }, 4500);
  }, []);

  // Worlds state
  const [activeWorld, setActiveWorld] = useState<GameWorld | null>(null);
  const [worldEditorInitial, setWorldEditorInitial] = useState<GameWorld | null>(null);
  const [worldStageIndex, setWorldStageIndex] = useState<number | null>(null);
  const [zubioSplitConfig, setZubioSplitConfig] = useState<{
    map: GameMap;
    stageNumber: number;
  } | null>(null);
  const [zubioLastMode, setZubioLastMode] = useState<'solo' | 'twin'>('solo');
  const [viewedUsername, setViewedUsername] = useState<string | null>(null);
  const [viewedProfileId, setViewedProfileId] = useState<string | null>(null);

  // Endless Mode / Project Stitch state (offline-capable, pure math map stitching)
  const [endlessSession, setEndlessSession] = useState<EndlessRunSession | null>(null);
  const [endlessCountdown, setEndlessCountdown] = useState<number | null>(null);
  const [endlessCountdownTitle, setEndlessCountdownTitle] = useState<string>('Selecting first course...');
  const [endlessSummary, setEndlessSummary] = useState<EndlessRunSummary | null>(null);
  const endlessLaunchTokenRef = useRef(0);
  const endlessPreparedRef = useRef<EndlessRunSession | null>(null);
  const endlessPreferredPoolRef = useRef<GameMap[] | undefined>(undefined);

  // My Feed session tracking & candidate pool
  const [feedPoolMaps, setFeedPoolMaps] = useState<GameMap[]>(() => [
    ...DEFAULT_MAPS,
    ...getLocalMaps(),
  ]);
  const activePlaySessionRef = useRef<{
    map: GameMap;
    startedAt: number;
    reachedCheckpoint1: boolean;
    completedThisRun: boolean;
  } | null>(null);
  const recentRandomIdsRef = useRef<string[]>([]);

  // Party live state (in-memory only, zero cloud storage)
  const [activeParty, setActiveParty] = useState<PartyData | null>(null);
  const [partyScope, setPartyScope] = useState<'wifi' | 'online'>('wifi');
  const [pendingRoomCode, setPendingRoomCode] = useState<string | null>(null);
  const [showConsolePartyPicker, setShowConsolePartyPicker] = useState(false);

  // Strict /edit/CAG... access verification modal state
  const [editAccessDenied, setEditAccessDenied] = useState<{
    mapId: string;
    title?: string;
    reason: 'denied' | 'not_found';
  } | null>(null);

  // Automatic Console Mode when a controller is detected
  const consoleMode = useConsoleMode();
  const [updateRequired, setUpdateRequired] = useState(false);

  // Replay key: increments to cleanly re-instantiate GameCanvas
  const [gameRunId, setGameRunId] = useState(0);

  // Victory modal state
  const [mashup, setMashup] = useState<MashupState>(() => getMashupState());
  useEffect(() => subscribeMashup(setMashup), []);
  const [victoryData, setVictoryData] = useState<{
    show: boolean;
    clearTimeMs: number;
    deaths: number;
    starCoinsCollected?: number;
    starCoinsTotal?: number;
    checkingWorldRecord?: boolean;
    worldRecordResult?: WorldRecordClaimResult | null;
    petsEquippedBlockedWr?: boolean;
    localAccountBlockedWr?: boolean;
  } | null>(null);
  const [nwCutsceneState, setNwCutsceneState] = useState<{
    mode: CampaignCutsceneMode;
    chapterInfo?: NewWorldChapterInfo | null;
    nextMap?: GameMap | null;
  } | null>(null);

  // Authentication & Password Enforcement State
  const [showForcedPasswordModal, setShowForcedPasswordModal] = useState(false);

  // First time login prompt state
  const [showFirstTimeLoginModal, setShowFirstTimeLoginModal] = useState(() => {
    try {
      // Sign-in is now mandatory and handled by <AuthGate/> before the app mounts.
      return false;
    } catch {
      return false;
    }
  });

  // Skippable Tutorial that plays right away
  const [showInitialTutorial, setShowInitialTutorial] = useState(() => {
    try {
      return !localStorage.getItem('cag_tutorial_seen');
    } catch {
      return false;
    }
  });
  const [editorTourActive, setEditorTourActive] = useState(false);

  // Trigger gentle background achievement stat scan after initial load
  useEffect(() => {
    const t = window.setTimeout(() => {
      void evaluateAndUnlockAchievements({ includeCloud: true });
    }, 2600);
    return () => window.clearTimeout(t);
  }, []);

  // Track feature visits for achievement flags
  useEffect(() => {
    if (currentView === 'mashups') {
      markAchievementFlag('played_mashups', true);
    } else if (currentView === 'cubiomas') {
      markAchievementFlag('played_cubiofest', true);
    }
  }, [currentView]);

  // Adaptable "Since you were gone, the Cubio Team added" update popup
  const [pendingUpdates, setPendingUpdates] = useState<UpdateCatalogItem[]>([]);
  const checkedUpdatesProfileRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const runCheck = async () => {
      const profileId = getMyProfile().id;
      if (!profileId || checkedUpdatesProfileRef.current === profileId) return;
      checkedUpdatesProfileRef.current = profileId;
      try {
        const items = await checkPendingCubioUpdates(profileId);
        if (!cancelled && items.length > 0) {
          setPendingUpdates(items);
        }
      } catch {}
    };

    void runCheck();
    const onAuthChanged = () => {
      checkedUpdatesProfileRef.current = null;
      void runCheck();
    };
    window.addEventListener('cag_auth_changed', onAuthChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('cag_auth_changed', onAuthChanged);
    };
  }, [avatar.name]);

  const handleDismissWhatsNew = useCallback(() => {
    const profileId = getMyProfile().id;
    setPendingUpdates([]);
    void acknowledgeCubioUpdates(profileId);
  }, []);

  // Sync dynamic profile favicon whenever avatar loads or changes
  useEffect(() => {
    updateFaviconFromAvatar(avatar);
  }, [avatar]);

  // Global controller / D-pad button navigation across all screens and modals
  useEffect(() => {
    return startGlobalGamepadNavigator();
  }, []);

  // Sync global foldable screen layout class and top-half CSS variables
  useEffect(() => {
    return startFoldableLayoutSync();
  }, []);

  // Keep Cubio Servers Wi-Fi presence & optional tab host connected across screens
  useEffect(() => {
    startCubioServersClient(avatar);
  }, []);

  useEffect(() => {
    let activity = 'On Home Screen';
    let mapInfo: { id?: string | null; title?: string | null } | null = null;
    if (currentView === 'play') {
      activity = `Playing ${activeMap.title || 'a map'}`;
      mapInfo = { id: activeMap.id, title: activeMap.title };
    } else if (currentView === 'editor') {
      activity = `Editing ${editorMap?.title || 'a level'}`;
    } else if (currentView === 'servers') {
      activity = 'Browsing Cubio Servers';
    } else if (currentView === 'clubs') {
      activity = 'In Player Clubs';
    } else if (currentView === 'schedule') {
      activity = 'Viewing Event Schedule';
    } else if (currentView === 'ai-lab') {
      activity = 'Training AI in Cubio AI Lab';
    } else if (currentView === 'ai') {
      activity = 'Using Cubio.ai Studio';
    } else if (currentView === 'user-profile') {
      activity = `Viewing ${viewedUsername || 'a profile'}`;
    } else if (currentView === 'wifi-party') {
      activity = 'In a Party Room';
    } else if (currentView === 'explore') {
      activity = 'Exploring Maps';
    } else if (currentView === 'survive') {
      activity = 'Playing Survival';
    } else if (currentView === 'zubio') {
      activity = 'Playing Zubio Campaign';
    } else if (currentView === 'retro') {
      activity = 'Playing Retro Campaign';
    } else if (currentView === 'split-screen') {
      activity = 'Playing Split Screen';
    }
    updateCubioServerPresence(avatar, activity, mapInfo);
  }, [avatar, currentView, activeMap.id, activeMap.title, editorMap?.id, editorMap?.title]);

  // Complete email verification / sign-in / recovery links returned from Firebase
  useEffect(() => {
    void completePendingFirebaseEmailLink().then((res) => {
      if (!res.handled) return;
      if (res.error) {
        if (res.purpose === 'verify_email') {
          setShowForcedPasswordModal(true);
        } else {
          setShowFirstTimeLoginModal(true);
        }
        return;
      }
      if (res.purpose === 'password_reset') {
        setShowFirstTimeLoginModal(true);
      } else if (res.purpose === 'verify_email') {
        setShowForcedPasswordModal(true);
      } else if (res.purpose === 'login_code') {
        setShowFirstTimeLoginModal(false);
        try {
          localStorage.setItem('cag_first_login_seen', 'true');
        } catch {}
      }
    });

    void completePendingNovaIdCallback().then((res) => {
      if (!res.handled) return;
      if (res.linked) {
        setShowForcedPasswordModal(true);
        return;
      }
      if (res.success) {
        if (res.profile?.avatar) {
          setAvatar(res.profile.avatar);
        }
        setShowFirstTimeLoginModal(false);
        setShowForcedPasswordModal(false);
        try {
          localStorage.setItem('cag_first_login_seen', 'true');
        } catch {}
      } else if (res.needsAccountSetup || res.error) {
        setShowFirstTimeLoginModal(true);
      }
    });
  }, []);

  // Subscribe to active Wi-Fi Party updates (auto-launches / switches maps & stages / returns to lobby)
  useEffect(() => {
    let prevStatus: string | null = null;
    let prevMapId: string | null = null;
    let prevRoundId: number | null = null;
    return subscribeActiveParty((nextParty) => {
      setActiveParty(nextParty);
      if (!nextParty) {
        prevStatus = null;
        prevMapId = null;
        prevRoundId = null;
        return;
      }
      const nextMapId = nextParty.mapData?.id || nextParty.mapId;
      const nextRoundId = typeof nextParty.roundId === 'number' ? nextParty.roundId : 0;
      if (nextParty.status === 'playing' && nextParty.mapData) {
        const shouldLaunch =
          prevStatus !== 'playing' ||
          (prevMapId !== null && prevMapId !== nextMapId) ||
          (prevRoundId !== null && prevRoundId !== nextRoundId);
        if (shouldLaunch) {
          if (mapNeedsExtension(nextParty.mapData)) {
            setWorldStageIndex(null);
            setActiveWorld(null);
            setRequiredExtensionMap({
              map: nextParty.mapData,
              preserveWorldContext: false,
            });
            return;
          }
          setWorldStageIndex(null);
          setActiveWorld(null);
          setActiveMap(nextParty.mapData);
          setIsVerificationMode(false);
          setVictoryData(null);
          setGameRunId((prev) => prev + 1);
          setCurrentView('play');
        }
      } else if (nextParty.status === 'waiting' && prevStatus === 'playing') {
        setVictoryData(null);
        setCurrentView((curr) => (curr === 'play' ? 'wifi-party' : curr));
      }
      prevStatus = nextParty.status;
      prevMapId = nextMapId;
      prevRoundId = nextRoundId;
    });
  }, []);

  const [activeProfileId, setActiveProfileId] = useState<string>(() => getMyProfile().id);
  const avatarCloudSyncTimerRef = useRef<number | null>(null);

  // Save avatar changes to localStorage (keeping customSkinImg strictly local) and sync stripped avatar to Firestore
  const handleUpdateAvatar = (updated: AvatarConfig) => {
    beginLocalAvatarEdit();
    saveLocalCubeSkin(updated.customSkinImg);
    setAvatar(updated);
    updateFaviconFromAvatar(updated);
    try {
      localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      try {
        localStorage.setItem(
          AVATAR_STORAGE_KEY,
          JSON.stringify(stripLocalSkinFromAvatar(updated))
        );
      } catch {}
    }

    if (avatarCloudSyncTimerRef.current !== null) {
      window.clearTimeout(avatarCloudSyncTimerRef.current);
    }
    avatarCloudSyncTimerRef.current = window.setTimeout(() => {
      avatarCloudSyncTimerRef.current = null;
      saveMyProfile(
        { name: updated.name?.trim() || undefined },
        updated
      ).catch(() => {});
    }, 400);
  };

  // Navigate helper that updates view and browser URL history with CubioParental guard
  const navigateTo = useCallback(
    (view: AppView, path?: string) => {
      const liveParental = computeParentalLiveStatus(getLocalParentalConfig());
      if (
        liveParental.isPartiesBlocked &&
        (view === 'wifi-party' ||
          view === 'servers' ||
          view === 'split-screen' ||
          view === 'mashups')
      ) {
        appendParentalLog('blocked', `Blocked opening ${view} (Parties disabled)`);
        showParentalNotice('Parties, Servers, and Multiplayer Rooms are disabled by CubioParental Service.');
        return;
      }
      if (liveParental.isChatBlocked && (view === 'chat' || view === 'forums')) {
        appendParentalLog('blocked', `Blocked opening ${view} (Chat disabled)`);
        showParentalNotice('Chat and Forums are disabled by CubioParental Service.');
        return;
      }
      if (
        liveParental.isAddonsPluginsBlocked &&
        (view === 'addon' ||
          view === 'addon-studio' ||
          view === 'plugins' ||
          view === 'plugin-studio' ||
          view === 'extensions')
      ) {
        appendParentalLog('blocked', `Blocked opening ${view} (Add-ons & Plugins disabled)`);
        showParentalNotice('Add-ons, Plugins, and Extensions are disabled by CubioParental Service.');
        return;
      }

      setEditAccessDenied(null);
      setCurrentView(view);
      if (path) {
        const currentFull = `${window.location.pathname}${window.location.hash}`;
        if (currentFull !== path) {
          try {
            window.history.pushState(null, '', path);
          } catch {
            window.location.hash = path;
          }
        }
      }
    },
    [showParentalNotice]
  );

  const goHomeScreen = useCallback(() => {
    const pinned = getPinnedHomescreen();
    navigateTo('title', pinned === 'title' ? '/' : '/home');
  }, [navigateTo]);

  useEffect(() => {
    if (!parentalStatus.isActive) return;
    if (
      parentalStatus.isPartiesBlocked &&
      (currentView === 'wifi-party' ||
        currentView === 'servers' ||
        currentView === 'split-screen' ||
        currentView === 'mashups')
    ) {
      showParentalNotice('Parties, Servers, and Multiplayer Rooms are disabled by CubioParental Service.');
      setCurrentView('title');
      return;
    }
    if (parentalStatus.isChatBlocked && (currentView === 'chat' || currentView === 'forums')) {
      showParentalNotice('Chat and Forums are disabled by CubioParental Service.');
      setCurrentView('title');
      return;
    }
    if (
      parentalStatus.isAddonsPluginsBlocked &&
      (currentView === 'addon' ||
        currentView === 'addon-studio' ||
        currentView === 'plugins' ||
        currentView === 'plugin-studio' ||
        currentView === 'extensions')
    ) {
      showParentalNotice('Add-ons, Plugins, and Extensions are disabled by CubioParental Service.');
      setCurrentView('title');
      return;
    }
    if (
      parentalStatus.isKidSafeMapsActive &&
      (currentView === 'play' || currentView === 'editor') &&
      activeMap &&
      !isMapKidSafe(activeMap).safe
    ) {
      showParentalNotice('This map contains add-ons, plugins, or content blocked by Kid-Safe Mode.');
      setCurrentView('title');
    }
  }, [parentalStatus, currentView, activeMap, showParentalNotice]);

  const mapNeedsAddon = useCallback((map: GameMap): boolean => {
    const requiresHalloween =
      map.theme === 'Halloween' ||
      Boolean(map.themeZones?.some((z) => z.theme === 'Halloween')) ||
      (map.elements &&
        map.elements.some((e) => e.type === 'pumpkin' || e.type === 'jackolantern'));

    const requiresChristmas =
      map.theme === 'Christmas' ||
      Boolean(map.themeZones?.some((z) => z.theme === 'Christmas')) ||
      (map.elements &&
        map.elements.some(
          (e) =>
            e.type === 'snowman' ||
            e.type === 'present' ||
            e.type === 'christmastree' ||
            e.type === 'candycane'
        ));

    const requiresThanksgiving =
      map.theme === 'Thanksgiving' ||
      Boolean(map.themeZones?.some((z) => z.theme === 'Thanksgiving')) ||
      (map.elements &&
        map.elements.some(
          (e) =>
            e.type === 'turkey' ||
            e.type === 'cornucopia' ||
            e.type === 'pumpkinpie' ||
            e.type === 'haybale'
        ));

    if (requiresHalloween) enableHalloweenAddon();
    if (requiresChristmas) enableChristmasAddon();
    if (requiresThanksgiving) enableThanksgivingAddon();
    return false;
  }, []);

  // Start playing a map cleanly
  const startPlaying = useCallback((map: GameMap, preserveWorldContext = false) => {
    setEndlessSession(null);
    if (!preserveWorldContext) {
      setWorldStageIndex(null);
      setActiveWorld(null);
    }
    activePlaySessionRef.current = {
      map,
      startedAt: Date.now(),
      reachedCheckpoint1: false,
      completedThisRun: false,
    };
    setActiveMap(map);
    setIsVerificationMode(false);
    setIsEditorPlaytest(false);
    setVictoryData(null);
    setGameRunId((prev) => prev + 1);
    setCurrentView('play');
    if (!preserveWorldContext) {
      try {
        window.history.pushState(null, '', `#/play/${map.id}`);
      } catch {
        window.location.hash = `/play/${map.id}`;
      }
    }
    incrementMapPlays(map.id);
    recordFeedMapPlayed(map);
    appendParentalLog('map_play', `Played "${map.title || 'Untitled Map'}"`);
  }, []);

  // Launch Endless Mode with 3, 2, 1 blurred glass countdown & offline math stitching
  const handleStartEndless = useCallback(
    (preferredMaps?: GameMap[]) => {
      const liveParental = computeParentalLiveStatus(getLocalParentalConfig());
      const filterKidSafe = (list?: GameMap[]) => {
        if (!list) return undefined;
        if (!liveParental.isKidSafeMapsActive) return list;
        return list.filter((m) => isMapKidSafe(m).safe);
      };
      const safePreferred = filterKidSafe(preferredMaps);
      const safeDefaultFallback = liveParental.isKidSafeMapsActive
        ? DEFAULT_MAPS.filter((m) => isMapKidSafe(m).safe)
        : DEFAULT_MAPS;

      const token = endlessLaunchTokenRef.current + 1;
      endlessLaunchTokenRef.current = token;
      endlessPreferredPoolRef.current = safePreferred;
      setEndlessSummary(null);
      setVictoryData(null);

      let immediateSession: EndlessRunSession;
      try {
        const immediatePool = filterKidSafe(getOfflineCapableEndlessPool(safePreferred)) || [];
        immediateSession = createInitialEndlessSession(
          immediatePool.length > 0 ? immediatePool : safeDefaultFallback,
          true
        );
      } catch {
        immediateSession = createInitialEndlessSession(safeDefaultFallback, true);
      }
      endlessPreparedRef.current = immediateSession;
      setEndlessCountdownTitle(immediateSession.chunks[0]?.sourceTitle || 'Random Course');
      setEndlessCountdown(3);
      sounds.playJump();

      // Enrich with cloud community maps & Cubio.ai Project Stitch backend while countdown animates
      loadEndlessMapPool(safePreferred, 1600)
        .then((fullPool) => {
          const safePool = filterKidSafe(fullPool) || fullPool;
          return createAiAssistedEndlessSession(
            safePool.length > 0 ? safePool : safeDefaultFallback,
            true
          );
        })
        .then((upgraded) => {
          if (endlessLaunchTokenRef.current !== token) return;
          endlessPreparedRef.current = upgraded;
          setEndlessCountdownTitle(upgraded.chunks[0]?.sourceTitle || 'Random Course');
        })
        .catch(() => {});
    },
    []
  );

  useEffect(() => {
    if (endlessCountdown === null) return;
    const token = endlessLaunchTokenRef.current;
    if (endlessCountdown > 1) {
      const timer = window.setTimeout(() => {
        if (endlessLaunchTokenRef.current !== token) return;
        sounds.playJump();
        setEndlessCountdown(endlessCountdown - 1);
      }, 850);
      return () => window.clearTimeout(timer);
    }
    const launchTimer = window.setTimeout(() => {
      if (endlessLaunchTokenRef.current !== token) return;
      let prepared = endlessPreparedRef.current;
      if (!prepared) {
        try {
          const fallbackPool = getOfflineCapableEndlessPool(endlessPreferredPoolRef.current);
          prepared = createInitialEndlessSession(
            fallbackPool.length > 0 ? fallbackPool : DEFAULT_MAPS
          );
        } catch {
          prepared = createInitialEndlessSession(DEFAULT_MAPS);
        }
      }
      endlessPreparedRef.current = null;
      setEndlessCountdown(null);
      sounds.playVictory();
      setWorldStageIndex(null);
      setActiveWorld(null);
      setEndlessSession(prepared);
      setActiveMap(prepared.initialMap);
      setIsVerificationMode(false);
      setIsEditorPlaytest(false);
      setVictoryData(null);
      setGameRunId((prev) => prev + 1);
      setCurrentView('play');
    }, 850);
    return () => window.clearTimeout(launchTimer);
  }, [endlessCountdown]);

  // Launch Map in Play mode with CubioParental, Addon & Official Extension verification
  const handlePlayMap = useCallback(
    (map: GameMap) => {
      const liveParental = computeParentalLiveStatus(getLocalParentalConfig());
      if (liveParental.isKidSafeMapsActive) {
        const safety = isMapKidSafe(map);
        if (!safety.safe) {
          appendParentalLog(
            'blocked',
            `Blocked map "${map.title || 'Untitled Map'}": ${safety.reason || 'Kid-Safe filter'}`
          );
          showParentalNotice(
            `Blocked by CubioParental Service: ${safety.reason || 'Kid-Safe Maps Only is enabled.'}`
          );
          return;
        }
      }
      if (mapNeedsExtension(map)) {
        setWorldStageIndex(null);
        setActiveWorld(null);
        setRequiredExtensionMap({ map, preserveWorldContext: false });
        return;
      }
      if (mapNeedsAddon(map)) {
        setWorldStageIndex(null);
        setActiveWorld(null);
        setRequiredAddonMap(map);
        return;
      }
      if (map.isDailyLevel) {
        markAchievementFlag('played_daily', true);
      }
      startPlaying(map, false);
    },
    [mapNeedsAddon, startPlaying, showParentalNotice]
  );

  // Open a World timeline
  const handleOpenWorld = useCallback(
    (world: GameWorld) => {
      setActiveWorld(world);
      setWorldStageIndex(null);
      setVictoryData(null);
      navigateTo('world-play', `#/world/${world.id}`);
    },
    [navigateTo]
  );

  // Start a specific stage inside the active World
  const handlePlayWorldStage = useCallback(
    async (stageIdx: number, worldOverride?: GameWorld) => {
      const world = worldOverride || activeWorld;
      if (!world || !world.levels[stageIdx]) return;
      const entry = world.levels[stageIdx];
      const stageMap = await resolveWorldStageMap(entry);
      if (!stageMap) return;

      const liveParental = computeParentalLiveStatus(getLocalParentalConfig());
      if (liveParental.isKidSafeMapsActive) {
        const safety = isMapKidSafe(stageMap);
        if (!safety.safe) {
          appendParentalLog(
            'blocked',
            `Blocked world stage "${stageMap.title || 'Untitled'}": ${safety.reason || 'Kid-Safe filter'}`
          );
          showParentalNotice(
            `Blocked by CubioParental Service: ${safety.reason || 'Kid-Safe Maps Only is enabled.'}`
          );
          return;
        }
      }

      setActiveWorld(world);
      setWorldStageIndex(stageIdx);
      if (stageIdx === 0) {
        incrementWorldPlays(world.id);
      }

      if (mapNeedsExtension(stageMap)) {
        setRequiredExtensionMap({ map: stageMap, preserveWorldContext: true });
        return;
      }
      if (mapNeedsAddon(stageMap)) {
        setRequiredAddonMap(stageMap);
        return;
      }
      startPlaying(stageMap, true);
    },
    [activeWorld, mapNeedsAddon, startPlaying, showParentalNotice]
  );

  // Handle URL navigation: /explore, /explore/worlds, /Addon, /Addon/studio, /play/:id, /world/:id
  const syncRouteFromLocation = useCallback(async () => {
    const path = window.location.pathname;
    const hash = window.location.hash;
    const urlParams = new URLSearchParams(window.location.search);

    if (
      path === '/explore/worlds' ||
      hash === '#explore/worlds' ||
      hash === '#/explore/worlds'
    ) {
      setExploreSection('worlds');
      setCurrentView('explore');
      return;
    }

    if (path === '/explore' || hash === '#explore' || hash === '#/explore') {
      setExploreSection('maps');
      setCurrentView('explore');
      return;
    }

    if (
      path === '/Addon/studio' ||
      hash === '#Addon/studio' ||
      hash === '#/Addon/studio' ||
      hash === '#/addon/studio' ||
      path.toLowerCase() === '/addon/studio'
    ) {
      setCurrentView('addon-studio');
      return;
    }

    if (
      path === '/Addon' ||
      hash === '#Addon' ||
      hash === '#/Addon' ||
      hash === '#/addon' ||
      path.toLowerCase() === '/addon'
    ) {
      setCurrentView('addon');
      return;
    }

    if (
      path === '/Plugins/studio' ||
      hash === '#Plugins/studio' ||
      hash === '#/Plugins/studio' ||
      hash.toLowerCase() === '#/plugins/studio' ||
      path.toLowerCase() === '/plugins/studio'
    ) {
      setCurrentView('plugin-studio');
      return;
    }

    if (
      path === '/Plugins' ||
      hash === '#Plugins' ||
      hash === '#/Plugins' ||
      hash.toLowerCase() === '#/plugins' ||
      path.toLowerCase() === '/plugins'
    ) {
      setCurrentView('plugins');
      return;
    }

    if (
      path.toLowerCase() === '/extensions' ||
      hash.toLowerCase() === '#extensions' ||
      hash.toLowerCase() === '#/extensions'
    ) {
      setCurrentView('extensions');
      return;
    }

    const lowerWikiPath = path.toLowerCase();
    const lowerWikiHash = hash.toLowerCase();
    if (
      lowerWikiPath === '/wiki' ||
      lowerWikiPath === '/wiki/' ||
      lowerWikiHash === '#wiki' ||
      lowerWikiHash === '#/wiki' ||
      lowerWikiHash === '#/wiki/'
    ) {
      setWikiSlug(null);
      setCurrentView('wiki');
      return;
    }
    if (lowerWikiPath.startsWith('/wiki/')) {
      const rawSlug = path.slice('/wiki/'.length).replace(/^\/+|\/+$/g, '').trim();
      setWikiSlug(rawSlug ? decodeURIComponent(rawSlug) : null);
      setCurrentView('wiki');
      return;
    }
    if (lowerWikiHash.startsWith('#/wiki/')) {
      const rawSlug = hash.slice('#/wiki/'.length).replace(/^\/+|\/+$/g, '').trim();
      setWikiSlug(rawSlug ? decodeURIComponent(rawSlug) : null);
      setCurrentView('wiki');
      return;
    }
    if (lowerWikiHash.startsWith('#wiki/')) {
      const rawSlug = hash.slice('#wiki/'.length).replace(/^\/+|\/+$/g, '').trim();
      setWikiSlug(rawSlug ? decodeURIComponent(rawSlug) : null);
      setCurrentView('wiki');
      return;
    }

    if (
      path.toLowerCase() === '/leaderboards' ||
      hash.toLowerCase() === '#leaderboards' ||
      hash.toLowerCase() === '#/leaderboards'
    ) {
      setCurrentView('leaderboards');
      return;
    }

    if (
      path.toLowerCase() === '/cubio' ||
      hash.toLowerCase() === '#cubio' ||
      hash.toLowerCase() === '#/cubio'
    ) {
      setCurrentView('cubio');
      return;
    }

    if (
      path.toLowerCase() === '/pets' ||
      hash.toLowerCase() === '#pets' ||
      hash.toLowerCase() === '#/pets'
    ) {
      setCurrentView('pets');
      return;
    }

    if (
      path.toLowerCase() === '/cubiomas' ||
      path.toLowerCase() === '/cubiofest' ||
      hash.toLowerCase() === '#cubiomas' ||
      hash.toLowerCase() === '#/cubiomas' ||
      hash.toLowerCase() === '#cubiofest' ||
      hash.toLowerCase() === '#/cubiofest'
    ) {
      setCurrentView('cubiomas');
      return;
    }

    const cleanLowerPath = path.replace(/\/+$/, '').toLowerCase();
    const cleanLowerHash = hash.replace(/\/+$/, '').toLowerCase();

    if (
      cleanLowerPath === '/workshop' ||
      cleanLowerHash === '#workshop' ||
      cleanLowerHash === '#/workshop'
    ) {
      setCurrentView('title');
      return;
    }

    if (
      cleanLowerPath === '/survive' ||
      cleanLowerHash === '#survive' ||
      cleanLowerHash === '#/survive'
    ) {
      setCurrentView('survive');
      return;
    }

    if (
      cleanLowerPath === '/sound-editor' ||
      cleanLowerHash === '#sound-editor' ||
      cleanLowerHash === '#/sound-editor'
    ) {
      setCurrentView('sound-editor');
      return;
    }

    if (
      cleanLowerPath === '/chat' ||
      cleanLowerHash === '#chat' ||
      cleanLowerHash === '#/chat'
    ) {
      setCurrentView('chat');
      return;
    }

    if (
      cleanLowerPath === '/fetcher' ||
      cleanLowerHash === '#fetcher' ||
      cleanLowerHash === '#/fetcher'
    ) {
      setCurrentView('fetcher');
      return;
    }

    if (cleanLowerPath === '/mashups' || cleanLowerHash === '#mashups' || cleanLowerHash === '#/mashups') {
      setCurrentView('mashups');
      return;
    }

    if (
      cleanLowerPath === '/monitor' ||
      cleanLowerHash === '#monitor' ||
      cleanLowerHash === '#/monitor'
    ) {
      // MonitorView itself refuses anyone who is not signed in as an authorized admin (Cubio or Adrian_).
      setCurrentView('monitor');
      return;
    }

    if (
      cleanLowerPath === '/edit' ||
      cleanLowerHash === '#edit' ||
      cleanLowerHash === '#/edit'
    ) {
      setEditAccessDenied(null);
      setEditorMap(null);
      setCurrentView('editor');
      return;
    }

    if (
      cleanLowerPath === '/split-screen' ||
      cleanLowerHash === '#split-screen' ||
      cleanLowerHash === '#/split-screen'
    ) {
      setEditAccessDenied(null);
      setCurrentView('split-screen');
      return;
    }

    if (
      cleanLowerPath === '/world/create' ||
      cleanLowerHash === '#world/create' ||
      cleanLowerHash === '#/world/create'
    ) {
      setEditAccessDenied(null);
      setWorldEditorInitial(null);
      setCurrentView('world-editor');
      return;
    }

    if (
      cleanLowerPath === '/views' ||
      cleanLowerHash === '#views' ||
      cleanLowerHash === '#/views'
    ) {
      setCurrentView('views');
      return;
    }

    if (
      cleanLowerPath === '/feedback' ||
      cleanLowerHash === '#feedback' ||
      cleanLowerHash === '#/feedback'
    ) {
      setCurrentView('feedback');
      return;
    }

    if (
      cleanLowerPath === '/forums' ||
      cleanLowerHash === '#forums' ||
      cleanLowerHash === '#/forums'
    ) {
      setCurrentView('forums');
      return;
    }

    if (
      cleanLowerPath === '/clubs' ||
      cleanLowerHash === '#clubs' ||
      cleanLowerHash === '#/clubs'
    ) {
      setCurrentView('clubs');
      return;
    }

    if (
      cleanLowerPath === '/schedule' ||
      cleanLowerHash === '#schedule' ||
      cleanLowerHash === '#/schedule'
    ) {
      setCurrentView('schedule');
      return;
    }

    if (
      cleanLowerPath === '/ai/lab' ||
      cleanLowerHash === '#ai/lab' ||
      cleanLowerHash === '#/ai/lab'
    ) {
      setCurrentView('ai-lab');
      return;
    }

    if (
      cleanLowerPath === '/ai' ||
      cleanLowerHash === '#ai' ||
      cleanLowerHash === '#/ai'
    ) {
      setCurrentView('ai');
      return;
    }

    if (
      cleanLowerPath === '/servers' ||
      cleanLowerHash === '#servers' ||
      cleanLowerHash === '#/servers'
    ) {
      setCurrentView('servers');
      return;
    }

    if (
      cleanLowerPath === '/embed' ||
      cleanLowerHash === '#embed' ||
      cleanLowerHash === '#/embed'
    ) {
      setCurrentView('embed');
      return;
    }

    if (
      cleanLowerPath === '/market' ||
      cleanLowerHash === '#market' ||
      cleanLowerHash === '#/market'
    ) {
      setCurrentView('market');
      return;
    }

    if (
      cleanLowerPath === '/home' ||
      cleanLowerHash === '#home' ||
      cleanLowerHash === '#/home'
    ) {
      setEditAccessDenied(null);
      setCurrentView('title');
      return;
    }

    if (
      cleanLowerPath === '/retro' ||
      cleanLowerHash === '#retro' ||
      cleanLowerHash === '#/retro'
    ) {
      setEditAccessDenied(null);
      setCurrentView('retro');
      return;
    }

    if (
      cleanLowerPath === '/zubio' ||
      cleanLowerHash === '#zubio' ||
      cleanLowerHash === '#/zubio'
    ) {
      setEditAccessDenied(null);
      setZubioSplitConfig(null);
      setCurrentView('zubio');
      return;
    }

    if (
      cleanLowerPath === '/minigames' ||
      cleanLowerPath === '/mini-games' ||
      cleanLowerHash === '#minigames' ||
      cleanLowerHash === '#/minigames' ||
      cleanLowerHash === '#mini-games' ||
      cleanLowerHash === '#/mini-games'
    ) {
      setEditAccessDenied(null);
      setCurrentView('minigames');
      return;
    }

    if (
      cleanLowerPath === '/achievements' ||
      cleanLowerPath === '/achevemtns' ||
      cleanLowerPath === '/achievments' ||
      cleanLowerPath === '/achievement' ||
      cleanLowerHash === '#achievements' ||
      cleanLowerHash === '#/achievements' ||
      cleanLowerHash === '#achevemtns' ||
      cleanLowerHash === '#/achevemtns'
    ) {
      setEditAccessDenied(null);
      setCurrentView('achievements');
      return;
    }

    const normalizedPath = path.replace(/\/+$/, '').toLowerCase();
    const normalizedHash = hash.replace(/\/+$/, '').toLowerCase();
    if (
      normalizedPath === '/shacks' ||
      normalizedHash === '#shacks' ||
      normalizedHash === '#/shacks'
    ) {
      let currentAvatarName = avatar.name;
      try {
        const savedAvatarRaw = localStorage.getItem(AVATAR_STORAGE_KEY);
        if (savedAvatarRaw) {
          const parsed = JSON.parse(savedAvatarRaw);
          if (parsed && typeof parsed.name === 'string') {
            currentAvatarName = parsed.name;
          }
        }
      } catch {}
      if (isShacksAuthorized(currentAvatarName)) {
        setCurrentView('shacks');
      } else {
        try {
          window.history.replaceState(null, '', '/');
        } catch {
          window.location.hash = '';
        }
        setCurrentView('title');
      }
      return;
    }

    let roomTargetCode: string | null = null;
    if (path.toLowerCase().startsWith('/room/')) {
      roomTargetCode = path.slice('/room/'.length).replace(/^\/+|\/+$/g, '').trim();
    } else if (hash.toLowerCase().startsWith('#/room/')) {
      roomTargetCode = hash.slice('#/room/'.length).replace(/^\/+|\/+$/g, '').trim();
    } else if (hash.toLowerCase().startsWith('#room/')) {
      roomTargetCode = hash.slice('#room/'.length).replace(/^\/+|\/+$/g, '').trim();
    } else if (urlParams.get('room')) {
      roomTargetCode = urlParams.get('room')!.trim();
    }

    if (roomTargetCode) {
      setPartyScope('wifi');
      setPendingRoomCode(normalizeRoomCode(roomTargetCode));
      setCurrentView('wifi-party');
      return;
    }

    let userProfileTarget: string | null = null;
    if (path.toLowerCase().startsWith('/user/')) {
      userProfileTarget = path.slice('/user/'.length).replace(/^\/+|\/+$/g, '').trim();
    } else if (hash.toLowerCase().startsWith('#/user/')) {
      userProfileTarget = hash.slice('#/user/'.length).replace(/^\/+|\/+$/g, '').trim();
    } else if (hash.toLowerCase().startsWith('#user/')) {
      userProfileTarget = hash.slice('#user/'.length).replace(/^\/+|\/+$/g, '').trim();
    }

    if (userProfileTarget) {
      let decodedName = userProfileTarget;
      try {
        decodedName = decodeURIComponent(userProfileTarget);
      } catch {}
      setViewedUsername(decodedName.trim());
      setViewedProfileId(null);
      setCurrentView('user-profile');
      return;
    }

    let worldEditTargetId: string | null = null;
    if (path.toLowerCase().startsWith('/world/edit/')) {
      worldEditTargetId = path.slice('/world/edit/'.length).replace(/^\/+|\/+$/g, '').trim();
    } else if (hash.toLowerCase().startsWith('#/world/edit/')) {
      worldEditTargetId = hash.slice('#/world/edit/'.length).replace(/^\/+|\/+$/g, '').trim();
    } else if (hash.toLowerCase().startsWith('#world/edit/')) {
      worldEditTargetId = hash.slice('#world/edit/'.length).replace(/^\/+|\/+$/g, '').trim();
    }

    if (worldEditTargetId) {
      const world = await fetchWorldById(worldEditTargetId);
      if (world) {
        setEditAccessDenied(null);
        setWorldEditorInitial(world);
        setCurrentView('world-editor');
      } else {
        setEditAccessDenied(null);
        setCurrentView('not-found');
      }
      return;
    }

    let worldTargetId: string | null = null;
    if (path.startsWith('/world/')) {
      worldTargetId = path.replace('/world/', '').trim();
    } else if (hash.startsWith('#/world/')) {
      worldTargetId = hash.replace('#/world/', '').trim();
    } else if (hash.startsWith('#world/')) {
      worldTargetId = hash.replace('#world/', '').trim();
    } else if (urlParams.get('world')) {
      worldTargetId = urlParams.get('world')!.trim();
    }

    if (worldTargetId) {
      const world = await fetchWorldById(worldTargetId);
      if (world) {
        setActiveWorld(world);
        setWorldStageIndex(null);
        setCurrentView('world-play');
      } else {
        setEditAccessDenied(null);
        setCurrentView('not-found');
      }
      return;
    }

    let editTargetId: string | null = null;
    if (path.toLowerCase().startsWith('/edit/')) {
      editTargetId = path.slice('/edit/'.length).replace(/^\/+|\/+$/g, '').trim();
    } else if (hash.toLowerCase().startsWith('#/edit/')) {
      editTargetId = hash.slice('#/edit/'.length).replace(/^\/+|\/+$/g, '').trim();
    } else if (hash.toLowerCase().startsWith('#edit/')) {
      editTargetId = hash.slice('#edit/'.length).replace(/^\/+|\/+$/g, '').trim();
    } else if (urlParams.get('edit')) {
      editTargetId = urlParams.get('edit')!.replace(/^\/+|\/+$/g, '').trim();
    }

    if (editTargetId) {
      const accessResult = await fetchMapForEdit(editTargetId);
      if (accessResult.status === 'ok') {
        setEditAccessDenied(null);
        setEditorMap(accessResult.map);
        setCurrentView('editor');
        const canonicalPath = getMapEditPath(accessResult.map.id);
        if (window.location.pathname !== canonicalPath || window.location.hash) {
          try {
            window.history.replaceState(null, '', canonicalPath);
          } catch {}
        }
      } else {
        setEditAccessDenied({
          mapId: editTargetId,
          title: accessResult.status === 'denied' ? accessResult.title : undefined,
          reason: accessResult.status,
        });
      }
      return;
    }

    let targetId: string | null = null;
    if (path.startsWith('/play/')) {
      targetId = path.replace('/play/', '').trim();
    } else if (hash.startsWith('#/play/')) {
      targetId = hash.replace('#/play/', '').trim();
    } else if (hash.startsWith('#play/')) {
      targetId = hash.replace('#play/', '').trim();
    } else if (urlParams.get('play')) {
      targetId = urlParams.get('play')!.trim();
    }

    if (targetId) {
      const map = await fetchMapById(targetId);
      if (map) {
        handlePlayMap(map);
      } else {
        setEditAccessDenied(null);
        setCurrentView('not-found');
      }
      return;
    }

    if (path === '/' && (!hash || hash === '#' || hash === '#/') && !urlParams.toString()) {
      setEditAccessDenied(null);
      const pinned = getPinnedHomescreen();
      if (pinned === 'explore-worlds') {
        setExploreSection('worlds');
        setCurrentView('explore');
      } else if (pinned === 'explore') {
        setExploreSection('maps');
        setCurrentView('explore');
      } else {
        setCurrentView(pinned);
      }
      return;
    }

    setEditAccessDenied(null);
    setCurrentView('not-found');
  }, [avatar.name, handlePlayMap]);

  useEffect(() => {
    if (currentView === 'shacks' && !isShacksAuthorized(avatar.name)) {
      try {
        window.history.replaceState(null, '', '/');
      } catch {
        window.location.hash = '';
      }
      setCurrentView('title');
    }
  }, [currentView, avatar.name]);

  useEffect(() => {
    syncRouteFromLocation();
    window.addEventListener('popstate', syncRouteFromLocation);
    window.addEventListener('hashchange', syncRouteFromLocation);
    return () => {
      window.removeEventListener('popstate', syncRouteFromLocation);
      window.removeEventListener('hashchange', syncRouteFromLocation);
    };
  }, [syncRouteFromLocation]);

  useEffect(() => {
    return subscribeAppVersionUpdates((status) => {
      if (status.updateRequired) {
        setUpdateRequired(true);
      }
    });
  }, []);

  // Track daily per-user page views across every page/view in the app
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void recordPageView(currentView, {
        exploreSection,
        path: `${window.location.pathname}${window.location.hash}`,
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [currentView, exploreSection, avatar.name]);

  // Test Firebase connection & check if password is required on initial mount
  useEffect(() => {
    testConnection().then((connected) => {
      if (connected) {
        console.log('Connected to Firebase Firestore successfully.');
        void ensureOfficialZubioAccount();
      }
    });
    syncMyProfileFromCloud().catch(() => {});
    syncPetWalletFromCloud().catch(() => {});

    if (sessionStorage.getItem('cag_skip_secure_account') !== 'true') {
      checkCurrentAccountHasPassword().then((res) => {
        if (!res.hasPassword) {
          setShowForcedPasswordModal(true);
        }
      });
    }

    const handleAuthChange = () => {
      setActiveProfileId(getMyProfile().id);
      try {
        const savedAvatarRaw = localStorage.getItem(AVATAR_STORAGE_KEY);
        if (savedAvatarRaw) {
          const parsed = JSON.parse(savedAvatarRaw);
          if (parsed && typeof parsed === 'object') {
            setAvatar(attachLocalSkinToAvatar(parsed));
          }
        }
      } catch {}
      syncMyProfileFromCloud().catch(() => {});
      syncPetWalletFromCloud().catch(() => {});
      if (sessionStorage.getItem('cag_skip_secure_account') !== 'true') {
        checkCurrentAccountHasPassword().then((res) => {
          setShowForcedPasswordModal(!res.hasPassword);
        });
      }
      if (
        window.location.pathname.toLowerCase().startsWith('/edit/') ||
        window.location.hash.toLowerCase().startsWith('#/edit/') ||
        window.location.hash.toLowerCase().startsWith('#edit/')
      ) {
        syncRouteFromLocation();
      }
    };

    const handleProfileUpdate = () => {
      setActiveProfileId(getMyProfile().id);
      try {
        const savedAvatarRaw = localStorage.getItem(AVATAR_STORAGE_KEY);
        if (savedAvatarRaw) {
          const parsed = JSON.parse(savedAvatarRaw);
          if (parsed && typeof parsed === 'object') {
            setAvatar(attachLocalSkinToAvatar(parsed));
          }
        }
      } catch {}
    };

    let lastFocusSyncAt = 0;
    const handleForegroundSync = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastFocusSyncAt < 3000) return;
      lastFocusSyncAt = now;
      syncMyProfileFromCloud().catch(() => {});
      syncPetWalletFromCloud().catch(() => {});
    };

    window.addEventListener('cag_auth_changed', handleAuthChange);
    window.addEventListener('cag_profile_update', handleProfileUpdate);
    window.addEventListener('focus', handleForegroundSync);
    window.addEventListener('online', handleForegroundSync);
    document.addEventListener('visibilitychange', handleForegroundSync);
    return () => {
      window.removeEventListener('cag_auth_changed', handleAuthChange);
      window.removeEventListener('cag_profile_update', handleProfileUpdate);
      window.removeEventListener('focus', handleForegroundSync);
      window.removeEventListener('online', handleForegroundSync);
      document.removeEventListener('visibilitychange', handleForegroundSync);
    };
  }, [syncRouteFromLocation]);

  // Real-time cloud profile & pet wallet listener so simultaneous signed-in devices stay synced
  useEffect(() => {
    if (!activeProfileId) return;
    return subscribeMyCloudProfileAndWallet(activeProfileId, (pid, data) => {
      applyCloudSnapshotToWallet(pid, data);
    });
  }, [activeProfileId]);

  // Global live chat monitor (unread count + notifications across tabs/maps while tab is open)
  const currentViewRef = useRef(currentView);
  currentViewRef.current = currentView;

  useEffect(() => {
    const myId = getMyCreatorId();
    const myName = (avatar.name || 'Player').trim() || 'Player';
    const stopMonitor = startGlobalChatMonitor(myId, myName);

    let toastTimer: number | null = null;
    const unsubAlerts = subscribeIncomingChatAlerts((alert) => {
      if (!isChatNotificationsEnabled()) return;
      if (currentViewRef.current === 'play') return;
      setGlobalChatToast(alert);
      if (toastTimer !== null) {
        window.clearTimeout(toastTimer);
      }
      toastTimer = window.setTimeout(() => {
        setGlobalChatToast(null);
        toastTimer = null;
      }, 6500);
    });

    const handleOpenRoomEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ roomId?: string }>).detail;
      if (detail?.roomId) {
        setTargetChatRoomId(detail.roomId);
      }
      navigateTo('chat', '/chat');
    };
    window.addEventListener('cag_open_chat_room', handleOpenRoomEvent);
    const handleOpenScheduleEvent = () => {
      navigateTo('schedule', '/Schedule');
    };
    window.addEventListener('cag_open_schedule', handleOpenScheduleEvent);

    return () => {
      stopMonitor();
      unsubAlerts();
      if (toastTimer !== null) {
        window.clearTimeout(toastTimer);
      }
      window.removeEventListener('cag_open_chat_room', handleOpenRoomEvent);
      window.removeEventListener('cag_open_schedule', handleOpenScheduleEvent);
    };
  }, [avatar.name, navigateTo]);

  // Download cloud maps to localStorage when online & auto-publish queued offline maps when internet returns
  useEffect(() => {
    let cancelled = false;
    let syncToastTimer: number | null = null;

    const runCloudSync = async () => {
      if (!isOnlineNow() || isLocalAccountMode()) return;
      try {
        const res = await flushPendingPublishQueue();
        if (!cancelled && res.publishedIds.length > 0) {
          setPublishSyncToast(
            `Internet connected — published ${res.publishedIds.length} queued map${
              res.publishedIds.length === 1 ? '' : 's'
            } to the cloud.`
          );
          if (syncToastTimer !== null) window.clearTimeout(syncToastTimer);
          syncToastTimer = window.setTimeout(() => {
            setPublishSyncToast(null);
            syncToastTimer = null;
          }, 5500);
        }
      } catch {}

      try {
        await syncUserOwnedMapsFromCloud(getMyCreatorId(), avatar.name || undefined);
      } catch {}
    };

    runCloudSync();
    window.addEventListener('online', runCloudSync);
    window.addEventListener('cag_auth_changed', runCloudSync);
    return () => {
      cancelled = true;
      if (syncToastTimer !== null) window.clearTimeout(syncToastTimer);
      window.removeEventListener('online', runCloudSync);
      window.removeEventListener('cag_auth_changed', runCloudSync);
    };
  }, [avatar.name]);

  const finalizePendingPlaySession = useCallback(
    (viaKSkip: boolean) => {
      const session = activePlaySessionRef.current;
      activePlaySessionRef.current = null;
      if (!session || session.completedThisRun || isVerificationMode) return;
      const elapsedMs = Math.max(0, Date.now() - session.startedAt);
      const hasCheckpoints = Boolean(
        session.map.elements?.some((el) => el.type === 'checkpoint')
      );
      if (viaKSkip) {
        recordFeedKSkip(
          session.map,
          elapsedMs,
          session.reachedCheckpoint1,
          hasCheckpoints
        );
      } else {
        recordFeedQuit(
          session.map,
          elapsedMs,
          session.reachedCheckpoint1,
          hasCheckpoints
        );
      }
    },
    [isVerificationMode]
  );

  useEffect(() => {
    fetchAllExploreMaps(false)
      .then((res) => {
        if (res.length > 0) setFeedPoolMaps(res);
      })
      .catch(() => {});
  }, []);

  // Play a random existing map guided by My Feed learning signals
  const handlePlayRandomMap = useCallback(
    async (excludeId?: string, viaKSkip = false) => {
      if (viaKSkip) {
        finalizePendingPlaySession(true);
      }
      if (excludeId) {
        recentRandomIdsRef.current = [
          excludeId,
          ...recentRandomIdsRef.current.filter((id) => id !== excludeId),
        ].slice(0, 8);
      }
      let allMaps: GameMap[] = [];
      try {
        allMaps = await fetchAllExploreMaps(false);
        if (allMaps.length > 0) setFeedPoolMaps(allMaps);
      } catch {
        allMaps = [...DEFAULT_MAPS, ...getLocalMaps()];
      }
      const liveParental = computeParentalLiveStatus(getLocalParentalConfig());
      const candidateMaps = liveParental.isKidSafeMapsActive
        ? allMaps.filter((m) => isMapKidSafe(m).safe)
        : allMaps;
      const fallbackSafe =
        candidateMaps.length > 0
          ? candidateMaps
          : DEFAULT_MAPS.filter((m) => !liveParental.isKidSafeMapsActive || isMapKidSafe(m).safe);
      const picked =
        pickNextRandomMapFromFeed(fallbackSafe, recentRandomIdsRef.current) ||
        fallbackSafe[0] ||
        (await getRandomMap(excludeId));
      recentRandomIdsRef.current = [
        picked.id,
        ...recentRandomIdsRef.current.filter((id) => id !== picked.id),
      ].slice(0, 8);
      handlePlayMap(picked);
    },
    [handlePlayMap, finalizePendingPlaySession]
  );

  const handlePlayAnotherInGame = useCallback(() => {
    handlePlayRandomMap(activeMap.id, true);
  }, [handlePlayRandomMap, activeMap.id]);

  // Clean Replay current map
  const handleReplayCurrentMap = useCallback(() => {
    if (!isVerificationMode) {
      recordFeedMapReplayed(activeMap);
      activePlaySessionRef.current = {
        map: activeMap,
        startedAt: Date.now(),
        reachedCheckpoint1: false,
        completedThisRun: false,
      };
    }
    setVictoryData(null);
    setGameRunId((prev) => prev + 1);
  }, [isVerificationMode, activeMap]);

  // Remix an existing community map into a fresh editable copy with attribution
  const handleRemixMap = useCallback(
    (sourceMap: GameMap) => {
      const baseTitle = sourceMap.title.replace(/\s*\(Remix\)$/i, '').trim();
      const remixed: GameMap = {
        ...JSON.parse(JSON.stringify(sourceMap)),
        id: generateMapId(),
        title: `${baseTitle} (Remix)`.slice(0, 40),
        authorName: avatar.name || 'Creator',
        authorId: getMyCreatorId(),
        verified: false,
        verifiedTimeMs: undefined,
        worldRecordTimeMs: undefined,
        worldRecordHolderId: undefined,
        worldRecordHolderName: undefined,
        worldRecordSetAt: undefined,
        petWorldRecordTimeMs: undefined,
        petWorldRecordHolderId: undefined,
        petWorldRecordHolderName: undefined,
        petWorldRecordPetsLabel: undefined,
        petWorldRecordSetAt: undefined,
        playCount: 0,
        clearCount: 0,
        likesCount: 0,
        createdAt: new Date().toISOString(),
        remixedFrom: {
          id: sourceMap.id,
          title: sourceMap.title,
          authorName: sourceMap.authorName || 'Creator',
        },
        remixRootId: sourceMap.remixRootId || sourceMap.remixedFrom?.id || sourceMap.id,
      };
      setEditorMap(remixed);
      navigateTo('editor', getMapEditPath(remixed.id));
    },
    [avatar.name, navigateTo]
  );

  const handleExitGame = useCallback(() => {
    if (!endlessSession) {
      finalizePendingPlaySession(false);
    }
    if (endlessSession) {
      setEndlessSession(null);
      setExploreSection('maps');
      navigateTo('explore', '/explore');
    } else if (isVerificationMode || isEditorPlaytest) {
      setIsVerificationMode(false);
      setIsEditorPlaytest(false);
      const editId = editorMap?.id || activeMap.id;
      navigateTo('editor', editId ? getMapEditPath(editId) : '/edit');
    } else if (activeParty) {
      if (activeParty.hostId === getPartyPlayerId()) {
        returnPartyToLobby(activeParty.id);
      }
      setCurrentView('wifi-party');
    } else if (worldStageIndex !== null && activeWorld) {
      setWorldStageIndex(null);
      navigateTo('world-play', `#/world/${activeWorld.id}`);
    } else if (isRetroMapId(activeMap.id)) {
      navigateTo('retro', '/retro');
    } else if (isZubioMapId(activeMap.id)) {
      navigateTo('zubio', '/Zubio');
    } else {
      goHomeScreen();
    }
  }, [
    endlessSession,
    finalizePendingPlaySession,
    isVerificationMode,
    isEditorPlaytest,
    editorMap?.id,
    activeMap.id,
    activeParty,
    worldStageIndex,
    activeWorld,
    navigateTo,
    goHomeScreen,
  ]);

  // Keyboard shortcuts: "'" toggles Dev Status overlay, 'k' plays random map, 'Escape' goes back in any menu
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (
        e.key === 'Escape' &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !isInputCaptureActive()
      ) {
        if (requiredAddonMap) {
          e.preventDefault();
          setRequiredAddonMap(null);
          return;
        }
        if (requiredExtensionMap) {
          e.preventDefault();
          setRequiredExtensionMap(null);
          return;
        }
        if (showConsolePartyPicker) {
          e.preventDefault();
          setShowConsolePartyPicker(false);
          return;
        }
        if (editAccessDenied) {
          e.preventDefault();
          navigateTo('title', '/');
          return;
        }
        if (endlessSummary) {
          e.preventDefault();
          setEndlessSummary(null);
          return;
        }
        if (endlessCountdown !== null) {
          e.preventDefault();
          endlessLaunchTokenRef.current += 1;
          endlessPreparedRef.current = null;
          setEndlessCountdown(null);
          return;
        }
        if (nwCutsceneState) {
          const nextM = nwCutsceneState.nextMap;
          e.preventDefault();
          setNwCutsceneState(null);
          if (nextM) {
            setVictoryData(null);
            handlePlayMap(nextM);
          }
          return;
        }
        if (pendingUpdates.length > 0 && currentView !== 'play' && currentView !== 'split-screen') {
          e.preventDefault();
          handleDismissWhatsNew();
          return;
        }
        if (showFirstTimeLoginModal) {
          e.preventDefault();
          setShowFirstTimeLoginModal(false);
          return;
        }
        if (showInitialTutorial) {
          e.preventDefault();
          setShowInitialTutorial(false);
          return;
        }
        if (showForcedPasswordModal) {
          e.preventDefault();
          setShowForcedPasswordModal(false);
          return;
        }
        if (
          currentView !== 'title' &&
          currentView !== 'play' &&
          currentView !== 'editor' &&
          currentView !== 'split-screen'
        ) {
          e.preventDefault();
          sounds.playClick();
          if (currentView === 'world-play') {
            setWorldStageIndex(null);
            setExploreSection('worlds');
            navigateTo('explore', '/explore');
          } else if (currentView === 'sound-editor' && soundEditorReturnMap) {
            setEditorMap(soundEditorReturnMap);
            setSoundEditorReturnMap(null);
            navigateTo('editor', getMapEditPath(soundEditorReturnMap.id));
          } else if (currentView === 'addon-studio') {
            navigateTo('addon', '/addon');
          } else if (currentView === 'plugin-studio') {
            navigateTo('plugins', '/plugins');
          } else {
            goHomeScreen();
          }
          return;
        }
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !isInputCaptureActive() &&
        (e.key === "'" || (e.code === 'Quote' && !e.shiftKey))
      ) {
        e.preventDefault();
        toggleDevOverlay();
        return;
      }
      if (e.key === 'k' || e.key === 'K') {
        if (currentView === 'title') {
          e.preventDefault();
          handlePlayRandomMap(undefined, false);
        } else if (currentView === 'play' && !isVerificationMode && worldStageIndex === null) {
          e.preventDefault();
          handlePlayRandomMap(activeMap.id, true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentView,
    isVerificationMode,
    worldStageIndex,
    activeMap.id,
    handlePlayRandomMap,
    requiredAddonMap,
    requiredExtensionMap,
    showConsolePartyPicker,
    editAccessDenied,
    endlessSummary,
    endlessCountdown,
    nwCutsceneState,
    pendingUpdates.length,
    showFirstTimeLoginModal,
    showInitialTutorial,
    showForcedPasswordModal,
    soundEditorReturnMap,
    navigateTo,
    goHomeScreen,
    handleDismissWhatsNew,
    handlePlayMap,
  ]);

  // Launch Map in Verification / Test Play mode from Editor
  const handleTestPlayFromEditor = (map: GameMap, verification: boolean) => {
    if (mapNeedsExtension(map)) {
      setWorldStageIndex(null);
      setActiveWorld(null);
      setEditorMap(map);
      setRequiredExtensionMap({
        map,
        preserveWorldContext: false,
        verification,
        editorPlaytest: true,
      });
      return;
    }
    setWorldStageIndex(null);
    setActiveWorld(null);
    setEditorMap(map);
    setActiveMap(map);
    setIsVerificationMode(verification);
    setIsEditorPlaytest(true);
    setVictoryData(null);
    setGameRunId((prev) => prev + 1);
    setCurrentView('play');
  };

  // Level Cleared Handler
  const handleVictory = useCallback(
    (
      clearTimeMs: number,
      deaths: number,
      extra?: { starCoinsCollected?: number; starCoinsTotal?: number }
    ) => {
      const targetMap = activeMap;
      const equippedPets = !isVerificationMode ? getEquippedPetInstances() : [];
      const hasEquippedPets = equippedPets.length > 0;
      const petNamesLabel = hasEquippedPets
        ? equippedPets.map((p) => p.definition.name).join(' & ')
        : '';
      const localAccountBlockedWr = isLocalAccountMode() || Boolean(targetMap.localOnly);
      const isPaperWhite = isPaperWhiteMapId(targetMap.id);
      const isNewWorld = isNewWorldMapId(targetMap.id);
      const isRetro = isRetroMapId(targetMap.id);
      const isZubio = isZubioMapId(targetMap.id);
      const canClaimWorldRecord =
        !isVerificationMode &&
        !localAccountBlockedWr &&
        !isPaperWhite &&
        !isNewWorld &&
        !isRetro &&
        !isZubio &&
        clearTimeMs > 0 &&
        Boolean(targetMap.verified);

      if (isVerificationMode && editorMap) {
        const verifiedMap: GameMap = {
          ...editorMap,
          verified: true,
          verifiedTimeMs: clearTimeMs,
        };
        setEditorMap(verifiedMap);
        saveLocalMap(verifiedMap);
      } else if (!isVerificationMode) {
        if (activePlaySessionRef.current && activePlaySessionRef.current.map.id === targetMap.id) {
          activePlaySessionRef.current.completedThisRun = true;
        }
        recordFeedMapCompleted(targetMap, clearTimeMs);
        incrementMapClears(targetMap.id);
        incrementProfileStat('mapsCleared');
        void flushQueuedClubCoins(avatar).then(() =>
          recordClubActivity({
            mapsCleared: 1,
            dailyTimeMs: targetMap.isDailyLevel ? clearTimeMs : undefined,
            avatar,
          })
        );
        appendParentalLog('map_clear', `Cleared "${targetMap.title || 'Untitled Map'}"`);
        const pwLevel = getPaperWhiteLevelNumber(targetMap.id);
        if (pwLevel !== null) {
          markPaperWhiteLevelCleared(pwLevel, clearTimeMs);
        }
        const nwLevel = getNewWorldLevelNumber(targetMap.id);
        if (nwLevel !== null) {
          markNewWorldLevelCleared(nwLevel, clearTimeMs);
          if (nwLevel === NEWWORLD_TOTAL_LEVELS) {
            setNwCutsceneState({ mode: 'newworld_finale', nextMap: null });
          }
        }
        const retroLevel = getRetroLevelNumber(targetMap.id);
        if (retroLevel !== null) {
          markRetroLevelCleared(retroLevel, clearTimeMs, extra?.starCoinsCollected ?? 0);
        }
        const zubioStage = getZubioStageNumber(targetMap.id);
        if (zubioStage !== null) {
          markZubioStageCleared('solo', zubioStage, clearTimeMs);
        }
        if (activeParty && activeParty.gameMode !== 'free') {
          incrementProfileStat('partiesPlayed');
          if (
            activeParty.gameMode === 'race' &&
            activeParty.results?.winnerId === getPartyPlayerId()
          ) {
            incrementProfileStat('partiesWon');
          }
        }
        if (worldStageIndex !== null && activeWorld) {
          const clearedList = markWorldStageCleared(activeWorld.id, worldStageIndex);
          if (clearedList.length >= activeWorld.levels.length) {
            incrementWorldClears(activeWorld.id);
            recordFeedWorldCompleted(activeWorld, [targetMap]);
          }
        }
      }

      setVictoryData({
        show: true,
        clearTimeMs,
        deaths,
        starCoinsCollected: extra?.starCoinsCollected ?? 0,
        starCoinsTotal: extra?.starCoinsTotal ?? 0,
        checkingWorldRecord: canClaimWorldRecord,
        worldRecordResult: null,
        petsEquippedBlockedWr: hasEquippedPets,
        localAccountBlockedWr,
      });

      if (canClaimWorldRecord) {
        const myId = getMyCreatorId();
        const myName = avatar.name || 'Player';
        const claimPromise = hasEquippedPets
          ? attemptClaimPetWorldRecord(targetMap, clearTimeMs, petNamesLabel, myId, myName)
          : attemptClaimWorldRecord(targetMap, clearTimeMs, myId, myName);

        claimPromise
          .then((wrResult) => {
            if (wrResult.newRecordTimeMs > 0) {
              setActiveMap((prev) => {
                if (prev.id !== targetMap.id) return prev;
                if (wrResult.isPetWorldRecord) {
                  return {
                    ...prev,
                    petWorldRecordTimeMs: wrResult.newRecordTimeMs,
                    petWorldRecordHolderId: wrResult.holderId || prev.petWorldRecordHolderId,
                    petWorldRecordHolderName: wrResult.holderName || prev.petWorldRecordHolderName,
                    petWorldRecordPetsLabel: wrResult.petNamesLabel || prev.petWorldRecordPetsLabel,
                    ...(wrResult.wonWorldRecord
                      ? { petWorldRecordSetAt: new Date().toISOString() }
                      : {}),
                  };
                }
                return {
                  ...prev,
                  worldRecordTimeMs: wrResult.newRecordTimeMs,
                  worldRecordHolderId: wrResult.holderId || prev.worldRecordHolderId,
                  worldRecordHolderName: wrResult.holderName || prev.worldRecordHolderName,
                  ...(wrResult.wonWorldRecord
                    ? { worldRecordSetAt: new Date().toISOString() }
                    : {}),
                };
              });
            }
            setVictoryData((prev) =>
              prev && prev.show && prev.clearTimeMs === clearTimeMs
                ? {
                    ...prev,
                    checkingWorldRecord: false,
                    worldRecordResult: wrResult,
                  }
                : prev
            );
          })
          .catch(() => {
            setVictoryData((prev) =>
              prev && prev.show
                ? { ...prev, checkingWorldRecord: false }
                : prev
            );
          });
      }
    },
    [isVerificationMode, editorMap, activeMap, activeParty, worldStageIndex, activeWorld, avatar.name]
  );

  const isScrollableView =
    currentView === 'title' ||
    currentView === 'explore' ||
    currentView === 'addon' ||
    currentView === 'addon-studio' ||
    currentView === 'plugins' ||
    currentView === 'plugin-studio' ||
    currentView === 'world-editor' ||
    currentView === 'world-play' ||
    currentView === 'leaderboards' ||
    currentView === 'cubio' ||
    currentView === 'pets' ||
    currentView === 'shacks' ||
    currentView === 'sound-editor' ||
    currentView === 'chat' ||
    currentView === 'fetcher' ||
    currentView === 'monitor' ||
    currentView === 'views' ||
    currentView === 'mashups' ||
    currentView === 'embed' ||
    currentView === 'feedback' ||
    currentView === 'forums' ||
    currentView === 'clubs' ||
    currentView === 'schedule' ||
    currentView === 'ai' ||
    currentView === 'ai-lab' ||
    currentView === 'user-profile' ||
    currentView === 'servers' ||
    currentView === 'zubio' ||
    currentView === 'minigames' ||
    currentView === 'achievements' ||
    currentView === 'extensions' ||
    currentView === 'wiki' ||
    currentView === 'not-found';

  return (
    <div className="w-screen h-screen flex overflow-hidden bg-gradient-to-br from-sky-200 via-indigo-100 to-rose-100 dark:from-slate-900 dark:via-indigo-950 dark:to-purple-950 font-sans">
      {consoleMode && (
        <ConsoleSidebar
          currentView={currentView}
          party={activeParty}
          onOpenParty={() => {
            if (activeParty) {
              setCurrentView('wifi-party');
            } else {
              setShowConsolePartyPicker(true);
            }
          }}
        />
      )}
      <div
        className={`flex-1 min-w-0 h-full relative ${
          isScrollableView ? 'overflow-y-auto' : 'overflow-hidden'
        }`}
      >
      <Suspense
        fallback={
          <div className="w-full h-full flex items-center justify-center p-6">
            <div className="px-6 py-4 rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-slate-900/50 border border-white/60 dark:border-white/20 shadow-xl text-xs font-black tracking-wide text-slate-900 dark:text-white">
              Loading view...
            </div>
          </div>
        }
      >
      {/* 1. Cubio Home Screen (/ or /home or /retro) */}
      {(currentView === 'title' || currentView === 'retro') && (
        <CubioHomeScreen
          forceRetroOpen={currentView === 'retro'}
          onEnterRetroRoute={() => navigateTo('retro', '/retro')}
          onExitRetroRoute={goHomeScreen}
          avatar={avatar}
          onUpdateAvatar={handleUpdateAvatar}
          onStartEditor={(mapToOpen?: GameMap | null) => {
            setEditorMap(mapToOpen || null);
            navigateTo('editor', mapToOpen?.id ? getMapEditPath(mapToOpen.id) : '/edit');
          }}
          onOpenWorkshop={() => navigateTo('title', '/')}
          onOpenSurvive={() => navigateTo('survive', '/survive')}
          onOpenExplore={() => {
            setExploreSection('maps');
            navigateTo('explore', '/explore');
          }}
          onExploreWorlds={() => {
            setExploreSection('worlds');
            navigateTo('explore', '/explore/worlds');
          }}
          onCreateWorld={() => {
            setWorldEditorInitial(null);
            navigateTo('world-editor', '#/world/create');
          }}
          onPlayRandom={() => {
            handlePlayRandomMap();
          }}
          onOpenLeaderboards={() => {
            navigateTo('leaderboards', '/leaderboards');
          }}
          onOpenPets={(tab) => {
            setPetsInitialTab(tab || 'storage');
            navigateTo('pets', '/pets');
          }}
          onOpenMarket={() => {
            navigateTo('market', '/market');
          }}
          onOpenCubioProfile={() => {
            setCubioInitialTab('all');
            navigateTo('cubio', '/cubio');
          }}
          onPlayMap={handlePlayMap}
          onPlayWorld={handleOpenWorld}
          onOpenAddon={(studio) => {
            navigateTo(studio ? 'addon-studio' : 'addon', studio ? '/Addon/studio' : '/Addon');
          }}
          onOpenPlugins={(studio) => {
            navigateTo(studio ? 'plugin-studio' : 'plugins', studio ? '/Plugins/studio' : '/Plugins');
          }}
          onOpenWifiParty={(scope) => {
            if (parentalStatus.isPartiesBlocked) {
              showParentalNotice('Parties and Multiplayer Rooms are disabled by CubioParental Service.');
              return;
            }
            if (scope) setPartyScope(scope);
            navigateTo('wifi-party');
          }}
          onOpenSplitScreen={() => {
            if (parentalStatus.isPartiesBlocked) {
              showParentalNotice('Multiplayer Split-Screen is disabled by CubioParental Service.');
              return;
            }
            navigateTo('split-screen');
          }}
          onOpenSoundEditor={() => {
            setSoundEditorReturnMap(null);
            setSoundEditorInitialTrackId(null);
            navigateTo('sound-editor', '/sound-editor');
          }}
          onOpenChat={() => {
            navigateTo('chat', '/chat');
          }}
          onOpenMashups={() => {
            navigateTo('mashups', '/mashups');
          }}
          onOpenCubiomas={() => {
            navigateTo('cubiomas', '/cubiofest');
          }}
          onOpenFeedback={() => {
            navigateTo('feedback', '/feedback');
          }}
          onOpenForums={() => {
            navigateTo('forums', '/forums');
          }}
          onOpenClubs={() => {
            navigateTo('clubs', '/clubs');
          }}
          onOpenSchedule={() => {
            navigateTo('schedule', '/Schedule');
          }}
          onOpenAi={() => {
            navigateTo('ai', '/ai');
          }}
          onOpenAiLab={() => {
            navigateTo('ai-lab', '/ai/lab');
          }}
          onOpenServers={() => {
            navigateTo('servers', '/servers');
          }}
          onOpenZubio={() => {
            setZubioSplitConfig(null);
            navigateTo('zubio', '/Zubio');
          }}
          onOpenMiniGames={() => {
            navigateTo('minigames', '/minigames');
          }}
          onOpenAchievements={() => {
            navigateTo('achievements', '/achievements');
          }}
          onStartEditorTour={() => {
            setEditorMap(null);
            navigateTo('editor', '/create');
            setEditorTourActive(true);
          }}
          onOpenExtensions={() => {
            navigateTo('extensions', '/extensions');
          }}
          onOpenWiki={() => {
            setWikiSlug(null);
            navigateTo('wiki', '/wiki');
          }}
          onStartProjectStitch={() => handleStartEndless()}
          activePartyCode={activeParty?.id || null}
        />
      )}

      {/* 1C. 2D Cloud Survival Mode (/survive) */}
      {currentView === 'survive' && (
        <SurvivalView
          avatar={avatar}
          onBack={goHomeScreen}
        />
      )}

      {/* 2. Map Editor */}
      {currentView === 'editor' && (
        <LevelEditor
          initialMap={editorMap}
          avatar={avatar}
          onExit={goHomeScreen}
          onOpenSoundEditor={(draftMap, trackId) => {
            setEditorMap(draftMap);
            saveLocalMap(draftMap);
            setSoundEditorReturnMap(draftMap);
            setSoundEditorInitialTrackId(trackId || null);
            navigateTo('sound-editor', '/sound-editor');
          }}
          onTestPlay={(mapToTest, verification) => {
            handleTestPlayFromEditor(mapToTest, verification);
          }}
        />
      )}

      {/* 2B. Sound Editor (/sound-editor) */}
      {currentView === 'sound-editor' && (
        <SoundEditorView
          avatar={avatar}
          initialTrackId={soundEditorInitialTrackId}
          returnMapTitle={soundEditorReturnMap ? soundEditorReturnMap.title || 'Map Editor' : null}
          onApplyToMap={
            soundEditorReturnMap
              ? (track) => {
                  const updatedMap: GameMap = {
                    ...soundEditorReturnMap,
                    music: {
                      source: 'sound_editor',
                      soundTrackId: track.id,
                      soundTrackTitle: track.title,
                      soundTrack: track,
                      volume: soundEditorReturnMap.music?.volume ?? track.volume ?? 0.72,
                      loop: soundEditorReturnMap.music?.loop ?? true,
                    },
                  };
                  saveLocalMap(updatedMap);
                  setEditorMap(updatedMap);
                  setSoundEditorReturnMap(null);
                  setSoundEditorInitialTrackId(null);
                  navigateTo('editor', updatedMap.id ? getMapEditPath(updatedMap.id) : '/edit');
                }
              : undefined
          }
          onBack={() => {
            if (soundEditorReturnMap) {
              const target = soundEditorReturnMap;
              setEditorMap(target);
              setSoundEditorReturnMap(null);
              setSoundEditorInitialTrackId(null);
              navigateTo('editor', target.id ? getMapEditPath(target.id) : '/edit');
            } else {
              goHomeScreen();
            }
          }}
        />
      )}

      {/* 2C. Chat & Group Messenger (/chat) */}
      {currentView === 'chat' && (
        <ChatView
          avatar={avatar}
          activeParty={activeParty}
          initialRoomId={targetChatRoomId}
          onEnterParty={(partyData) => {
            setPartyScope(partyData.scope || 'online');
            setCurrentView('wifi-party');
          }}
          onBack={() => {
            setTargetChatRoomId(null);
            goHomeScreen();
          }}
        />
      )}

      {/* 2D. Data Fetcher (/fetcher), Monitor (/monitor), Page Views (/views), Feedback (/feedback), Embed Portal (/embed) */}
      {currentView === 'monitor' && <MonitorView onBack={goHomeScreen} />}

      {currentView === 'views' && <PageViewsView onBack={goHomeScreen} />}

      {currentView === 'feedback' && <FeedbackView onBack={goHomeScreen} />}

      {currentView === 'forums' && <ForumsView onBack={goHomeScreen} />}

      {currentView === 'clubs' && (
        <ClubsView
          avatar={avatar}
          onPlayMap={handlePlayMap}
          onOpenUserProfile={(name, profileId) => {
            const cleanName = (name || '').trim();
            if (!cleanName) return;
            setViewedUsername(cleanName);
            setViewedProfileId(profileId || null);
            navigateTo('user-profile', getUserProfilePath(cleanName));
          }}
          onBack={goHomeScreen}
        />
      )}

      {currentView === 'schedule' && <EventScheduleView onBack={goHomeScreen} />}

      {currentView === 'ai' && (
        <MapEditorChoiceModal
          initialView="gameai"
          onNewMap={() => {
            setEditorMap(null);
            navigateTo('editor', '/edit');
          }}
          onOpenMap={(m) => {
            setEditorMap(m);
            navigateTo('editor', '/edit');
          }}
          onClose={goHomeScreen}
        />
      )}

      {currentView === 'ai-lab' && (
        <CubioAiLabView
          avatar={avatar}
          onBack={goHomeScreen}
          onOpenAi={() => navigateTo('ai', '/ai')}
          onPlayMap={handlePlayMap}
        />
      )}

      {currentView === 'user-profile' && (
        <ProfileModal
          targetProfileId={viewedProfileId || undefined}
          targetAuthorName={viewedUsername || undefined}
          currentAvatar={avatar}
          onUpdateAvatar={handleUpdateAvatar}
          onPlayMap={handlePlayMap}
          onPlayWorld={handleOpenWorld}
          onOpenAddonStudio={() => navigateTo('addon-studio', '/addon/studio')}
          onOpenPlugins={() => navigateTo('plugins', '/plugins')}
          onOpenAchievements={() => navigateTo('achievements', '/achievements')}
          onClose={goHomeScreen}
        />
      )}

      {currentView === 'servers' && (
        <CubioServersView
          avatar={avatar}
          onPlayMap={handlePlayMap}
          onBack={goHomeScreen}
        />
      )}

      {currentView === 'mashups' && <MashupsView avatar={avatar} onBack={goHomeScreen} />}

      {currentView === 'embed' && <EmbedPortalView onBack={goHomeScreen} />}

      {currentView === 'fetcher' && (
        <FetcherView onBack={goHomeScreen} />
      )}

      {/* 3. Game Play Screen (or Phone Controller View for Rooms) */}
      {currentView === 'play' &&
        (activeParty &&
        activeParty.players?.[getPartyPlayerId()]?.deviceRole === 'phone_controller' ? (
          <RoomPhoneControllerView
            party={activeParty}
            avatar={avatar}
            onOpenLobby={() => setCurrentView('wifi-party')}
            onLeave={() => {
              setActiveParty(null);
              setPendingRoomCode(null);
              navigateTo('title', '/');
            }}
          />
        ) : (
          <GameCanvas
            key={`${activeMap.id}-${gameRunId}-${activeParty?.roundId || 0}`}
            map={activeMap}
            avatar={
              isZubioMapId(activeMap.id) &&
              !isVerificationMode &&
              worldStageIndex === null &&
              !activeParty
                ? ZUBIO_DEFAULT_AVATAR
                : avatar
            }
            isVerificationMode={isVerificationMode}
            isEditorPlaytest={isEditorPlaytest}
            endlessConfig={
              endlessSession
                ? {
                    session: endlessSession,
                    onEndRun: (summary) => {
                      setEndlessSession(null);
                      setEndlessSummary(summary);
                      setExploreSection('maps');
                      navigateTo('explore', '/explore');
                    },
                  }
                : null
            }
            onOpenChat={
              !isVerificationMode
                ? (roomId) => {
                    if (roomId) setTargetChatRoomId(roomId);
                    navigateTo('chat', '/chat');
                  }
                : undefined
            }
            onLiveMapSync={
              endlessSession
                ? undefined
                : (updatedMap) => {
                    setActiveMap((prev) => (prev.id === updatedMap.id ? updatedMap : prev));
                    setEditorMap((prev) => (prev && prev.id === updatedMap.id ? updatedMap : prev));
                    saveLocalMap(updatedMap);
                  }
            }
            party={activeParty}
            onLeaveParty={() => {
              if (isMashupActive()) void leaveMashup();
              leaveParty(activeParty?.id);
              setActiveParty(null);
              setPendingRoomCode(null);
              navigateTo('title', '/');
            }}
            onSelectPartyMap={() => {
              setCurrentView('wifi-party');
            }}
            onFirstCheckpoint={() => {
              if (activePlaySessionRef.current) {
                activePlaySessionRef.current.reachedCheckpoint1 = true;
              }
            }}
            onVictory={handleVictory}
            onPlayAnother={worldStageIndex === null && !activeParty && !endlessSession ? handlePlayAnotherInGame : undefined}
            onExit={handleExitGame}
          />
        ))}

      {/* 4. Explore Community Maps & Worlds */}
      {currentView === 'explore' && (
        <ExploreView
          avatar={avatar}
          initialSection={exploreSection}
          onUpdateAvatar={handleUpdateAvatar}
          onPlayMap={handlePlayMap}
          onPlayWorld={handleOpenWorld}
          onStartEndless={handleStartEndless}
          onEditWorld={(worldToEdit) => {
            setWorldEditorInitial(worldToEdit);
            navigateTo('world-editor', `#/world/edit/${worldToEdit.id}`);
          }}
          onCreateWorld={() => {
            setWorldEditorInitial(null);
            navigateTo('world-editor', '#/world/create');
          }}
          onOpenCubio={() => {
            navigateTo('cubio', '/cubio');
          }}
          onBack={goHomeScreen}
          onEditMap={(mapToEdit) => {
            setEditorMap(mapToEdit);
            navigateTo('editor', getMapEditPath(mapToEdit.id));
          }}
          onRemixMap={handleRemixMap}
        />
      )}

      {/* 5. Add-on Studio & Catalog */}
      {(currentView === 'addon' || currentView === 'addon-studio') && (
        <AddonView
          avatar={avatar}
          initialStudioMode={currentView === 'addon-studio'}
          onUpdateAvatar={handleUpdateAvatar}
          onPlayMap={handlePlayMap}
          onPlayWorld={handleOpenWorld}
          onBack={() => {
            navigateTo('title', '/');
          }}
          onNavigateToStudio={() => {
            navigateTo('addon-studio', '/Addon/studio');
          }}
          onNavigateToBrowse={() => {
            navigateTo('addon', '/Addon');
          }}
        />
      )}

      {/* 5B. Advanced Plugins Hub & Design Studio */}
      {(currentView === 'plugins' || currentView === 'plugin-studio') && (
        <PluginsView
          avatar={avatar}
          initialStudioMode={currentView === 'plugin-studio'}
          onUpdateAvatar={handleUpdateAvatar}
          onPlayMap={handlePlayMap}
          onPlayWorld={handleOpenWorld}
          onBack={() => {
            navigateTo('title', '/');
          }}
          onNavigateToStudio={() => {
            navigateTo('plugin-studio', '/Plugins/studio');
          }}
          onNavigateToBrowse={() => {
            navigateTo('plugins', '/Plugins');
          }}
        />
      )}

      {/* 5C. Official Extensions Hub (/extensions) */}
      {currentView === 'extensions' && (
        <ExtensionsView
          onBack={goHomeScreen}
          onOpenEditor={() => {
            setEditorMap(null);
            navigateTo('editor', '/edit');
          }}
        />
      )}

      {/* 6. World Builder */}
      {currentView === 'world-editor' && (
        <WorldEditor
          initialWorld={worldEditorInitial}
          avatar={avatar}
          onBack={() => {
            navigateTo('title', '/');
          }}
          onPlayWorld={handleOpenWorld}
          onEditMap={(mapToEdit) => {
            setEditorMap(mapToEdit);
            navigateTo('editor', getMapEditPath(mapToEdit.id));
          }}
        />
      )}

      {/* 7. World Timeline Play Screen */}
      {currentView === 'world-play' && activeWorld && (
        <WorldPlayView
          world={activeWorld}
          avatar={avatar}
          onPlayStage={(idx) => handlePlayWorldStage(idx)}
          onEditWorld={(w) => {
            setWorldEditorInitial(w);
            navigateTo('world-editor', `#/world/edit/${w.id}`);
          }}
          onBack={() => {
            setExploreSection('worlds');
            navigateTo('explore', '/explore/worlds');
          }}
        />
      )}

      {/* 8. Party / Rooms Lobby */}
      {currentView === 'wifi-party' && (
        <WifiPartyModal
          avatar={avatar}
          party={activeParty}
          initialScope={activeParty?.scope || partyScope}
          initialRoomCode={pendingRoomCode}
          onEnterGame={() => {
            if (activeParty?.mapData) {
              if (mapNeedsExtension(activeParty.mapData)) {
                setRequiredExtensionMap({
                  map: activeParty.mapData,
                  preserveWorldContext: false,
                });
                return;
              }
              setActiveMap(activeParty.mapData);
              setIsVerificationMode(false);
              setIsEditorPlaytest(false);
              setVictoryData(null);
              setGameRunId((prev) => prev + 1);
              setCurrentView('play');
            }
          }}
          onOpenServers={() => navigateTo('servers', '/servers')}
          onClose={() => {
            setPendingRoomCode(null);
            navigateTo('title', '/');
          }}
        />
      )}

      {/* 9. Leaderboards */}
      {currentView === 'leaderboards' && (
        <LeaderboardsView
          avatar={avatar}
          onUpdateAvatar={handleUpdateAvatar}
          onPlayMap={handlePlayMap}
          onPlayWorld={handleOpenWorld}
          onBack={() => {
            navigateTo('title', '/');
          }}
        />
      )}

      {/* 10. Official Cubio Mascot Hub (/cubio) */}
      {currentView === 'cubio' && (
        <CubioView
          avatar={avatar}
          initialTab={cubioInitialTab}
          onUpdateAvatar={handleUpdateAvatar}
          onPlayMap={handlePlayMap}
          onPlayWorld={handleOpenWorld}
          onOpenExplore={() => {
            setExploreSection('maps');
            navigateTo('explore', '/explore');
          }}
          onOpenPets={() => {
            navigateTo('pets', '/pets');
          }}
          onBack={() => {
            navigateTo('title', '/');
          }}
        />
      )}

      {/* 10A. Cubiomas 2026 Winter Event (/cubiomas) */}
      {currentView === 'cubiomas' && (
        <CubiomasEventView
          avatar={avatar}
          onUpdateAvatar={handleUpdateAvatar}
          onBack={goHomeScreen}
        />
      )}

      {/* 10B. Pets, Eggs, Coin Storage, Shop & Gifting (/pets) */}
      {currentView === 'pets' && (
        <PetsView
          avatar={avatar}
          initialTab={petsInitialTab}
          onOpenMarket={() => navigateTo('market', '/market')}
          onBack={goHomeScreen}
        />
      )}

      {/* 10B-2. Shared 2D Pet Market (/market) */}
      {currentView === 'market' && (
        <PetMarketView
          avatar={avatar}
          onBack={goHomeScreen}
        />
      )}

      {/* 10C. Secret Hacks (/shacks - Restricted access) */}
      {currentView === 'shacks' && isShacksAuthorized(avatar.name) && (
        <ShacksView
          avatar={avatar}
          onBack={() => {
            navigateTo('title', '/');
          }}
          onRedirectHome={() => {
            try {
              window.history.replaceState(null, '', '/');
            } catch {
              window.location.hash = '';
            }
            setCurrentView('title');
          }}
        />
      )}

      {/* 10D. Zubio World & Twin Ordered Path (/Zubio) */}
      {currentView === 'zubio' && (
        <ZubioWorldView
          avatar={avatar}
          initialMode={zubioLastMode}
          onPlaySoloZubio={(map) => {
            setZubioLastMode('solo');
            setZubioSplitConfig(null);
            handlePlayMap(map);
          }}
          onPlayCubioZubioSplitScreen={(map, stageNumber) => {
            setZubioLastMode('twin');
            setZubioSplitConfig({ map, stageNumber });
            setCurrentView('split-screen');
          }}
          onPlayAnyMap={handlePlayMap}
          onBack={goHomeScreen}
        />
      )}

      {/* 10E. Cubio Mini Games (/minigames) */}
      {currentView === 'minigames' && (
        <CubioMiniGamesView
          avatar={avatar}
          onBack={goHomeScreen}
        />
      )}

      {/* 10F. Achievements (/achievements) */}
      {currentView === 'achievements' && (
        <AchievementsView onBack={goHomeScreen} />
      )}

      {/* 11. Local 2-Player Split Screen (Left = WASD, Right = Arrows) */}
      {currentView === 'split-screen' && (
        <SplitScreenView
          avatar={avatar}
          initialMap={zubioSplitConfig ? zubioSplitConfig.map : null}
          customP1Avatar={zubioSplitConfig ? CUBIO_DEFAULT_AVATAR : null}
          customP2Avatar={zubioSplitConfig ? ZUBIO_DEFAULT_AVATAR : null}
          twinMode={Boolean(zubioSplitConfig)}
          stageBadgeText={
            zubioSplitConfig
              ? `Place ${zubioSplitConfig.stageNumber} / ${ZUBIO_TOTAL_STAGES}`
              : undefined
          }
          onTwinStageCleared={
            zubioSplitConfig
              ? (p1TimeMs, p2TimeMs) => {
                  markZubioStageCleared(
                    'twin',
                    zubioSplitConfig.stageNumber,
                    Math.max(p1TimeMs, p2TimeMs)
                  );
                }
              : undefined
          }
          hasNextTwinStage={
            Boolean(zubioSplitConfig && zubioSplitConfig.stageNumber < ZUBIO_TOTAL_STAGES)
          }
          nextTwinStageLabel={
            zubioSplitConfig
              ? `Next Place (Place ${zubioSplitConfig.stageNumber + 1})`
              : undefined
          }
          onNextTwinStage={
            zubioSplitConfig && zubioSplitConfig.stageNumber < ZUBIO_TOTAL_STAGES
              ? () => {
                  const nextStage = zubioSplitConfig.stageNumber + 1;
                  setZubioSplitConfig({
                    map: getZubioStageByNumber(nextStage),
                    stageNumber: nextStage,
                  });
                }
              : undefined
          }
          onExit={() => {
            if (zubioSplitConfig) {
              setZubioSplitConfig(null);
              navigateTo('zubio', '/Zubio');
            } else {
              navigateTo('title', '/');
            }
          }}
        />
      )}

      {/* 11B. Cubio Wiki / Cubio Wikipedia (/wiki & /wiki/:slug) */}
      {currentView === 'wiki' && (
        <WikiView
          slug={wikiSlug}
          onSelectSlug={(nextSlug) => {
            setWikiSlug(nextSlug);
            navigateTo('wiki', nextSlug ? `/wiki/${encodeURIComponent(nextSlug)}` : '/wiki');
          }}
          onBack={goHomeScreen}
          onOpenAppRoute={(targetPath) => {
            const p = targetPath.toLowerCase();
            if (p === '/zubio') {
              setZubioSplitConfig(null);
              navigateTo('zubio', '/Zubio');
            } else if (p === '/retro') {
              navigateTo('retro', '/retro');
            } else if (p === '/cubio') {
              setCubioInitialTab('all');
              navigateTo('cubio', '/cubio');
            } else if (p === '/explore') {
              setExploreSection('maps');
              navigateTo('explore', '/explore');
            } else if (p === '/leaderboards') {
              navigateTo('leaderboards', '/leaderboards');
            } else if (p === '/addon') {
              navigateTo('addon', '/Addon');
            } else if (p === '/plugins') {
              navigateTo('plugins', '/Plugins');
            } else if (p === '/extensions') {
              navigateTo('extensions', '/extensions');
            } else if (p === '/pets') {
              setPetsInitialTab('storage');
              navigateTo('pets', '/pets');
            } else if (p === '/market') {
              navigateTo('market', '/market');
            } else if (p === '/survive') {
              navigateTo('survive', '/survive');
            } else if (p === '/edit') {
              setEditorMap(null);
              navigateTo('editor', '/edit');
            } else if (p === '/chat') {
              navigateTo('chat', '/chat');
            } else if (p === '/forums') {
              navigateTo('forums', '/forums');
            } else if (p === '/clubs') {
              navigateTo('clubs', '/clubs');
            } else if (p === '/schedule') {
              navigateTo('schedule', '/Schedule');
            } else if (p === '/ai/lab') {
              navigateTo('ai-lab', '/ai/lab');
            } else if (p === '/ai') {
              navigateTo('ai', '/ai');
            } else if (p === '/servers') {
              navigateTo('servers', '/servers');
            } else if (p === '/sound-editor') {
              setSoundEditorReturnMap(null);
              setSoundEditorInitialTrackId(null);
              navigateTo('sound-editor', '/sound-editor');
            } else if (p === '/cubiomas' || p === '/cubiofest') {
              navigateTo('cubiomas', '/cubiofest');
            } else if (p === '/mashups') {
              navigateTo('mashups', '/mashups');
            } else if (p === '/minigames' || p === '/mini-games') {
              navigateTo('minigames', '/minigames');
            } else if (p === '/achievements' || p === '/achevemtns' || p === '/achievments') {
              navigateTo('achievements', '/achievements');
            } else if (p === '/download') {
              window.location.href = '/download';
            } else {
              goHomeScreen();
            }
          }}
        />
      )}

      {/* 12. 404 Page Not Found */}
      {currentView === 'not-found' && (
        <div className="min-h-full w-full flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/10 border border-white/70 dark:border-white/20 shadow-2xl p-8 text-center text-slate-900 dark:text-white space-y-5">
            <div className="inline-flex items-center justify-center px-4 py-1.5 rounded-2xl backdrop-blur-xl bg-rose-500/15 border border-rose-400/40 text-xs font-black uppercase tracking-widest text-rose-700 dark:text-rose-200">
              Error 404
            </div>
            <div className="text-6xl font-black tracking-tight tabular-nums">404</div>
            <div className="space-y-2">
              <h1 className="text-2xl font-black tracking-tight">Page Not Found</h1>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 break-all">
                The page &quot;{`${window.location.pathname}${window.location.hash}` || '/'}&quot; was not recognized.
              </p>
            </div>
            <button
              type="button"
              onClick={goHomeScreen}
              className="w-full py-3 px-5 rounded-2xl backdrop-blur-xl bg-white/60 hover:bg-white/80 dark:bg-white/15 dark:hover:bg-white/25 border border-white/80 dark:border-white/25 text-sm font-black inline-flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Home</span>
            </button>
          </div>
        </div>
      )}

      {/* Victory Modal Overlay with Replay & World Stage Progression */}
      {victoryData?.show && isMashupActive() && activeParty?.gameMode === 'race' && (
        <MashupResultsModal
          map={activeMap}
          party={activeParty}
          mashup={mashup}
          myClearTimeMs={victoryData.clearTimeMs}
          onRematch={requestRematch}
          onNewOpponent={() => {
            setVictoryData(null);
            navigateTo('mashups', '/mashups');
            void findNewOpponent(avatar);
          }}
          onMenu={() => {
            setVictoryData(null);
            void leaveMashup();
            setActiveParty(null);
            goHomeScreen();
          }}
        />
      )}
      {victoryData?.show && !(isMashupActive() && activeParty?.gameMode === 'race') && (() => {
        const pwLevelNum = !activeParty && worldStageIndex === null ? getPaperWhiteLevelNumber(activeMap.id) : null;
        const pwProgress = pwLevelNum !== null ? getPaperWhiteProgress() : null;
        const pwNextMap =
          pwLevelNum !== null && pwLevelNum < PAPERWHITE_TOTAL_LEVELS
            ? getPaperWhiteMapByLevel(pwLevelNum + 1)
            : null;
        const nwLevelNum = !activeParty && worldStageIndex === null ? getNewWorldLevelNumber(activeMap.id) : null;
        const nwProgress = nwLevelNum !== null ? getNewWorldProgress() : null;
        const nwChapter = nwLevelNum !== null ? getNewWorldChapterForLevel(nwLevelNum) : null;
        const nwNextMap =
          nwLevelNum !== null && nwLevelNum < NEWWORLD_TOTAL_LEVELS
            ? getNewWorldMapByLevel(nwLevelNum + 1)
            : null;
        const retroLevelNum = !activeParty && worldStageIndex === null ? getRetroLevelNumber(activeMap.id) : null;
        const retroProgress = retroLevelNum !== null ? getRetroProgress() : null;
        const retroWorld = retroLevelNum !== null ? getRetroWorldForLevel(retroLevelNum) : null;
        const retroNextMap =
          retroLevelNum !== null && retroLevelNum < RETRO_TOTAL_LEVELS
            ? getRetroMapByLevel(retroLevelNum + 1)
            : null;
        const zubioStageNum = !activeParty && worldStageIndex === null ? getZubioStageNumber(activeMap.id) : null;
        const zubioSoloProgress = zubioStageNum !== null ? getZubioProgress('solo') : null;
        const zubioNode = zubioStageNum !== null ? ZUBIO_WORLD_NODES[zubioStageNum - 1] : null;
        const zubioNextMap =
          zubioStageNum !== null && zubioStageNum < ZUBIO_TOTAL_STAGES
            ? getZubioStageByNumber(zubioStageNum + 1)
            : null;
        return (
        <VictoryModal
          map={activeMap}
          clearTimeMs={victoryData.clearTimeMs}
          deaths={victoryData.deaths}
          starCoinsCollected={victoryData.starCoinsCollected}
          starCoinsTotal={victoryData.starCoinsTotal}
          isVerificationMode={isVerificationMode}
          isEditorPlaytest={isEditorPlaytest}
          checkingWorldRecord={victoryData.checkingWorldRecord}
          worldRecordResult={victoryData.worldRecordResult}
          petsEquippedBlockedWr={Boolean(victoryData.petsEquippedBlockedWr)}
          localAccountBlockedWr={Boolean(victoryData.localAccountBlockedWr)}
          party={activeParty}
          onSelectPartyWorldStage={
            activeParty && activeParty.worldData && activeParty.hostId === getPartyPlayerId()
              ? async (stageIdx) => {
                  const entry = activeParty.worldData?.levels?.[stageIdx];
                  if (!entry) return;
                  const resolved = await resolveWorldStageMap(entry);
                  setVictoryData(null);
                  await selectPartyWorldStage(activeParty.id, stageIdx, resolved, true);
                }
              : undefined
          }
          worldProgress={
            worldStageIndex !== null && activeWorld
              ? {
                  worldTitle: activeWorld.title,
                  currentStageIndex: worldStageIndex,
                  totalStages: activeWorld.levels.length,
                  hasNextStage: worldStageIndex + 1 < activeWorld.levels.length,
                }
              : null
          }
          onNextWorldStage={
            worldStageIndex !== null && activeWorld && worldStageIndex + 1 < activeWorld.levels.length
              ? () => {
                  const nextIdx = worldStageIndex + 1;
                  setVictoryData(null);
                  handlePlayWorldStage(nextIdx);
                }
              : undefined
          }
          onReturnToWorldTimeline={
            worldStageIndex !== null && activeWorld
              ? () => {
                  setVictoryData(null);
                  setWorldStageIndex(null);
                  navigateTo('world-play', `#/world/${activeWorld.id}`);
                }
              : undefined
          }
          paperWhiteInfo={
            pwLevelNum !== null
              ? {
                  levelNumber: pwLevelNum,
                  totalLevels: PAPERWHITE_TOTAL_LEVELS,
                  hasNextLevel: pwLevelNum < PAPERWHITE_TOTAL_LEVELS,
                  bestTimeMs: pwProgress?.clearedLevels[pwLevelNum]?.bestTimeMs,
                }
              : null
          }
          onNextPaperWhiteLevel={
            pwNextMap
              ? () => {
                  setVictoryData(null);
                  handlePlayMap(pwNextMap);
                }
              : undefined
          }
          newWorldInfo={
            nwLevelNum !== null && nwChapter
              ? {
                  levelNumber: nwLevelNum,
                  totalLevels: NEWWORLD_TOTAL_LEVELS,
                  chapterTitle: nwChapter.title,
                  hasNextLevel: nwLevelNum < NEWWORLD_TOTAL_LEVELS,
                  bestTimeMs: nwProgress?.clearedLevels[nwLevelNum]?.bestTimeMs,
                }
              : null
          }
          onNextNewWorldLevel={
            nwNextMap && nwLevelNum !== null
              ? () => {
                  setVictoryData(null);
                  if (nwLevelNum % 10 === 0) {
                    const nextChap = getNewWorldChapterForLevel(nwLevelNum + 1);
                    setNwCutsceneState({
                      mode: 'newworld_chapter',
                      chapterInfo: nextChap,
                      nextMap: nwNextMap,
                    });
                  } else {
                    handlePlayMap(nwNextMap);
                  }
                }
              : undefined
          }
          retroInfo={
            retroLevelNum !== null && retroWorld
              ? {
                  levelNumber: retroLevelNum,
                  stageCode: getRetroStageCode(retroLevelNum),
                  worldNumber: retroWorld.world,
                  worldTitle: retroWorld.title,
                  totalLevels: RETRO_TOTAL_LEVELS,
                  hasNextLevel: retroLevelNum < RETRO_TOTAL_LEVELS,
                  bestTimeMs: retroProgress?.clearedLevels[retroLevelNum]?.bestTimeMs,
                }
              : null
          }
          onNextRetroLevel={
            retroNextMap
              ? () => {
                  setVictoryData(null);
                  handlePlayMap(retroNextMap);
                }
              : undefined
          }
          zubioInfo={
            zubioStageNum !== null && zubioNode
              ? {
                  stageNumber: zubioStageNum,
                  totalStages: ZUBIO_TOTAL_STAGES,
                  placeTitle: zubioNode.placeTitle,
                  hasNextStage: zubioStageNum < ZUBIO_TOTAL_STAGES,
                  bestTimeMs: zubioSoloProgress?.clearedStages[zubioStageNum]?.bestTimeMs,
                }
              : null
          }
          onNextZubioStage={
            zubioNextMap
              ? () => {
                  setVictoryData(null);
                  handlePlayMap(zubioNextMap);
                }
              : undefined
          }
          onReplay={() => {
            if (activeParty && activeParty.hostId === getPartyPlayerId()) {
              setVictoryData(null);
              startPartyGame(
                activeParty.id,
                activeParty.mapData,
                activeParty.worldData ?? null,
                activeParty.worldStageIndex ?? 0
              );
            } else {
              handleReplayCurrentMap();
            }
          }}
          onPlayAnother={
            worldStageIndex === null &&
            !activeParty &&
            pwLevelNum === null &&
            nwLevelNum === null &&
            retroLevelNum === null &&
            zubioStageNum === null
              ? () => {
                  setVictoryData(null);
                  handlePlayRandomMap(activeMap.id);
                }
              : undefined
          }
          onSeeCubioMaps={
            !isVerificationMode &&
            pwLevelNum === null &&
            nwLevelNum === null &&
            retroLevelNum === null &&
            zubioStageNum === null
              ? () => {
                  setVictoryData(null);
                  setWorldStageIndex(null);
                  setCubioInitialTab('maps');
                  navigateTo('cubio', '/cubio');
                }
              : undefined
          }
          onBackToMenu={() => {
            setVictoryData(null);
            if (isEditorPlaytest) {
              setIsEditorPlaytest(false);
              const editId = editorMap?.id || activeMap.id;
              navigateTo('editor', editId ? getMapEditPath(editId) : '/edit');
            } else if (activeParty) {
              if (activeParty.hostId === getPartyPlayerId()) {
                returnPartyToLobby(activeParty.id);
              }
              setCurrentView('wifi-party');
            } else if (worldStageIndex !== null && activeWorld) {
              setWorldStageIndex(null);
              navigateTo('world-play', `#/world/${activeWorld.id}`);
            } else if (retroLevelNum !== null) {
              navigateTo('retro', '/retro');
            } else if (zubioStageNum !== null) {
              navigateTo('zubio', '/Zubio');
            } else if (pwLevelNum !== null || nwLevelNum !== null) {
              goHomeScreen();
            } else {
              navigateTo('explore', '/explore');
            }
          }}
          onContinueToPublish={() => {
            setVictoryData(null);
            setIsVerificationMode(false);
            setIsEditorPlaytest(false);
            const editId = editorMap?.id || activeMap.id;
            navigateTo('editor', editId ? getMapEditPath(editId) : '/edit');
          }}
          recommendedMaps={
            !isVerificationMode &&
            pwLevelNum === null &&
            nwLevelNum === null &&
            retroLevelNum === null &&
            zubioStageNum === null
              ? getSimilarMapsToMap(activeMap, feedPoolMaps, 3)
              : []
          }
          onPlayRecommendedMap={(m) => {
            setVictoryData(null);
            handlePlayMap(m);
          }}
        />
        );
      })()}

      {nwCutsceneState && (
        <CampaignCutsceneModal
          mode={nwCutsceneState.mode}
          chapterInfo={nwCutsceneState.chapterInfo}
          onComplete={() => {
            const nextM = nwCutsceneState.nextMap;
            setNwCutsceneState(null);
            if (nextM) {
              setVictoryData(null);
              handlePlayMap(nextM);
            }
          }}
          onClose={() => {
            const nextM = nwCutsceneState.nextMap;
            setNwCutsceneState(null);
            if (nextM) {
              setVictoryData(null);
              handlePlayMap(nextM);
            }
          }}
        />
      )}

      {/* Required Addon Intercept Modal */}
      {requiredAddonMap && (
        <AddonRequirementModal
          map={requiredAddonMap}
          onProceed={() => {
            const target = requiredAddonMap;
            const inWorld = worldStageIndex !== null && activeWorld !== null;
            setRequiredAddonMap(null);
            startPlaying(target, inWorld);
          }}
          onClose={() => setRequiredAddonMap(null)}
        />
      )}

      {/* Required Official Extension Intercept Modal */}
      {requiredExtensionMap && (
        <ExtensionRequirementModal
          map={requiredExtensionMap.map}
          onOpenExtensionsHub={() => {
            setRequiredExtensionMap(null);
            navigateTo('extensions', '/extensions');
          }}
          onProceed={() => {
            const pending = requiredExtensionMap;
            setRequiredExtensionMap(null);
            if (pending.editorPlaytest) {
              setEditorMap(pending.map);
              setActiveMap(pending.map);
              setIsVerificationMode(Boolean(pending.verification));
              setIsEditorPlaytest(true);
              setVictoryData(null);
              setGameRunId((prev) => prev + 1);
              setCurrentView('play');
              return;
            }
            if (mapNeedsAddon(pending.map)) {
              setRequiredAddonMap(pending.map);
              return;
            }
            startPlaying(pending.map, pending.preserveWorldContext);
          }}
          onClose={() => setRequiredExtensionMap(null)}
        />
      )}

      {/* First Time Login / Create Account Modal */}
      {showFirstTimeLoginModal && (
        <AuthModal
          initialMode="login"
          forcedSecure={false}
          onClose={() => {
            setShowFirstTimeLoginModal(false);
            try {
              localStorage.setItem('cag_first_login_seen', 'true');
            } catch {}
          }}
          onAuthenticated={(newAvatar) => {
            setShowFirstTimeLoginModal(false);
            try {
              localStorage.setItem('cag_first_login_seen', 'true');
            } catch {}
            if (newAvatar) {
              handleUpdateAvatar(newAvatar);
            }
          }}
        />
      )}

      {/* Immediate Skippable Tutorial on First Boot */}
      {showInitialTutorial && !showFirstTimeLoginModal && (
        <TutorialModal
          onClose={() => setShowInitialTutorial(false)}
          onStartEditorTour={() => {
            setShowInitialTutorial(false);
            setEditorMap(null);
            navigateTo('editor', '/create');
            setEditorTourActive(true);
          }}
        />
      )}

      {/* Live Spotlight Tour inside Level Editor */}
      <EditorGuidedTour
        active={editorTourActive && currentView === 'editor'}
        onComplete={() => {
          setEditorTourActive(false);
          markAchievementFlag('tutorial_complete', true);
        }}
        onCancel={() => {
          setEditorTourActive(false);
        }}
      />

      {/* Global Blurred 3-Second Achievement Celebration Overlay */}
      <AchievementUnlockOverlay
        onOpenAchievements={() => navigateTo('achievements', '/achievements')}
      />

      {/* Password Requirement with Skippable X */}
      {showForcedPasswordModal && (
        <AuthModal
          initialMode="secure"
          forcedSecure={false}
          onClose={() => {
            setShowForcedPasswordModal(false);
            sessionStorage.setItem('cag_skip_secure_account', 'true');
          }}
          onAuthenticated={(newAvatar) => {
            setShowForcedPasswordModal(false);
            if (newAvatar) {
              handleUpdateAvatar(newAvatar);
            }
          }}
        />
      )}
      {/* Console Sidebar Party Picker Modal */}
      {showConsolePartyPicker && (
        <PartyPickerModal
          onSelectOnline={() => {
            setShowConsolePartyPicker(false);
            setPartyScope('online');
            setCurrentView('wifi-party');
          }}
          onSelectWifi={() => {
            setShowConsolePartyPicker(false);
            setPartyScope('wifi');
            setCurrentView('wifi-party');
          }}
          onSelectServers={() => {
            setShowConsolePartyPicker(false);
            navigateTo('servers', '/servers');
          }}
          onSelectSplitScreen={() => {
            setShowConsolePartyPicker(false);
            setCurrentView('split-screen');
          }}
          onClose={() => setShowConsolePartyPicker(false)}
        />
      )}

      {/* Strict /edit/CAG... Access Denied / Private Map Glass Overlay */}
      {editAccessDenied && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-2xl bg-sky-900/20 dark:bg-slate-950/60">
          <div className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-white/75 dark:bg-slate-900/80 border border-white/90 dark:border-white/20 shadow-2xl p-6 space-y-5 text-slate-900 dark:text-white text-center">
            <div className="w-16 h-16 mx-auto rounded-3xl backdrop-blur-xl bg-rose-500/20 border border-rose-400/50 text-rose-600 dark:text-rose-300 flex items-center justify-center shadow-lg">
              <Lock className="w-8 h-8" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl font-black tracking-tight">
                {editAccessDenied.reason === 'not_found'
                  ? 'Map Not Found'
                  : 'Access Denied · Private Map'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {editAccessDenied.reason === 'not_found'
                  ? `Could not find an editable map for code "${editAccessDenied.mapId}". It may still be local to another device or deleted.`
                  : `You do not have collaborator access to edit ${
                      editAccessDenied.title ? `"${editAccessDenied.title}"` : editAccessDenied.mapId
                    }. Ask the owner to share it with your username or sign in to the invited account.`}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => setShowFirstTimeLoginModal(true)}
                className="flex-1 py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-md transition cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In / Switch Account</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('title', '/')}
                className="flex-1 py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white dark:border-white/20 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Home</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Global In-Tab Chat Notification Toast (outside Play screen) */}
      {globalChatToast && currentView !== 'play' && (
        <div data-foldable-toast="top" className="fixed top-4 right-4 z-[60] max-w-sm w-[calc(100vw-2rem)]">
          <div className="rounded-2xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/80 border border-sky-300/70 dark:border-sky-400/40 px-4 py-3 shadow-2xl flex items-center justify-between gap-3 text-slate-900 dark:text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl backdrop-blur-xl bg-sky-500/25 border border-sky-300/60 flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4 text-sky-600 dark:text-sky-300" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black truncate">
                  {globalChatToast.senderName} · {globalChatToast.roomName}
                </div>
                <div className="text-[11px] opacity-80 truncate">{globalChatToast.text}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const rid = globalChatToast.roomId;
                  setGlobalChatToast(null);
                  setTargetChatRoomId(rid);
                  navigateTo('chat', '/chat');
                }}
                className="px-2.5 py-1 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-[11px] font-black cursor-pointer"
              >
                Open
              </button>
              <button
                type="button"
                onClick={() => setGlobalChatToast(null)}
                className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Queued Offline Map Auto-Publish Toast */}
      {publishSyncToast && (
        <div data-foldable-toast="bottom" className="fixed bottom-4 right-4 z-[60] max-w-sm w-[calc(100vw-2rem)]">
          <div className="rounded-2xl backdrop-blur-2xl bg-emerald-500/25 dark:bg-emerald-950/75 border border-emerald-300/65 px-4 py-3 shadow-2xl flex items-center justify-between gap-3 text-slate-900 dark:text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
              <span className="text-xs font-bold">{publishSyncToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setPublishSyncToast(null)}
              className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Project Stitch 3, 2, 1 Countdown Overlay (Blurred Transparent Glass) */}
      {endlessCountdown !== null && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 backdrop-blur-2xl bg-slate-950/35">
          <div className="w-full max-w-sm rounded-3xl backdrop-blur-3xl bg-white/15 border border-white/30 shadow-2xl p-8 text-center text-white space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/25 text-xs font-black uppercase tracking-widest text-emerald-200 mx-auto">
              <InfinityIcon className="w-4 h-4 text-emerald-300" />
              <span>Project Stitch</span>
            </div>
            <div className="text-8xl font-mono font-black tracking-tight tabular-nums text-white drop-shadow-lg animate-pulse">
              {endlessCountdown}
            </div>
            <div className="space-y-1">
              <div className="text-xs font-bold text-white/75 uppercase tracking-wider">
                Starting Map
              </div>
              <div className="text-sm font-black text-white truncate px-2">
                {endlessCountdownTitle}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                endlessLaunchTokenRef.current += 1;
                endlessPreparedRef.current = null;
                setEndlessCountdown(null);
              }}
              className="px-4 py-2 rounded-2xl backdrop-blur-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white transition cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Endless Run Complete Summary Modal (Blurred Transparent Glass) */}
      {endlessSummary && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 backdrop-blur-2xl bg-slate-950/45"
          onClick={() => setEndlessSummary(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-white/20 dark:bg-slate-900/55 border border-white/30 shadow-2xl p-6 space-y-5 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl backdrop-blur-xl bg-emerald-500/25 border border-emerald-300/40 text-emerald-200">
                  <Flag className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-black tracking-tight">Project Stitch Complete</h2>
                  <p className="text-xs text-white/75">
                    All collected coins have been added to your wallet
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setEndlessSummary(null);
                }}
                className="p-2 rounded-xl backdrop-blur-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white/80 hover:text-white transition cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/20">
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                  <InfinityIcon className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Maps Reached</span>
                </div>
                <div className="text-2xl font-black font-mono tabular-nums mt-1">
                  {Math.max(1, endlessSummary.mapsSeen.length)}
                </div>
                <div className="text-[11px] text-white/70">
                  {endlessSummary.mapsCleared} checkpoints crossed
                </div>
              </div>

              <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/20">
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-amber-300" />
                  <span>Coins Earned</span>
                </div>
                <div className="text-2xl font-black font-mono tabular-nums text-amber-200 mt-1">
                  +{endlessSummary.coinsCollected}
                </div>
                <div className="text-[11px] text-white/70">Saved to wallet</div>
              </div>

              <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/20">
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5 text-white/80" />
                  <span>Run Time</span>
                </div>
                <div className="text-lg font-black font-mono tabular-nums mt-1">
                  {(() => {
                    const totalSec = Math.floor(endlessSummary.elapsedMs / 1000);
                    const m = Math.floor(totalSec / 60);
                    const s = totalSec % 60;
                    const cs = Math.floor((endlessSummary.elapsedMs % 1000) / 10);
                    return `${m > 0 ? `${m}:` : ''}${s < 10 && m > 0 ? '0' : ''}${s}.${cs < 10 ? '0' : ''}${cs}s`;
                  })()}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/20">
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                  <Skull className="w-3.5 h-3.5 text-rose-300" />
                  <span>Deaths</span>
                </div>
                <div className="text-lg font-black font-mono tabular-nums text-rose-200 mt-1">
                  {endlessSummary.deaths}
                </div>
              </div>
            </div>

            {endlessSummary.mapsSeen.length > 0 && (
              <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/20 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/75">
                  Stitched Courses ({endlessSummary.mapsSeen.length})
                </div>
                <div className="max-h-28 overflow-y-auto flex flex-wrap gap-1.5">
                  {endlessSummary.mapsSeen.map((title, idx) => (
                    <span
                      key={`${title}-${idx}`}
                      className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/10 border border-white/20 text-[11px] font-bold text-white"
                    >
                      {idx + 1}. {title}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setEndlessSummary(null);
                  handleStartEndless();
                }}
                className="flex-1 py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-emerald-500/35 hover:bg-emerald-500/50 border border-emerald-300/45 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-lg transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Project Stitch Again</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setEndlessSummary(null);
                }}
                className="flex-1 py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Community Maps</span>
              </button>
            </div>
          </div>
        </div>
      )}


      {/* Adaptable Update Notice Modal */}
      {pendingUpdates.length > 0 &&
        !showInitialTutorial &&
        !showFirstTimeLoginModal &&
        !showForcedPasswordModal &&
        !editAccessDenied &&
        !victoryData?.show &&
        currentView !== 'play' &&
        currentView !== 'embed' &&
        currentView !== 'split-screen' && (
          <WhatsNewModal items={pendingUpdates} onClose={handleDismissWhatsNew} />
        )}
      {/* Dev Status HUD Overlay (toggled with ' key) */}
      <DevOverlay currentView={currentView} />
      <ConsoleKeyboardOverlay enabled={consoleMode} />
      {updateRequired && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] max-w-lg w-[calc(100vw-2rem)]"
        >
          <div className="rounded-2xl backdrop-blur-2xl bg-white/40 dark:bg-slate-900/65 border border-white/75 dark:border-white/25 px-4 py-3 shadow-2xl flex items-center justify-between gap-3 text-slate-900 dark:text-white">
            <span className="text-xs sm:text-sm font-bold leading-snug">
              Please refresh for the best viewing experience, an update is required.
            </span>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                void refreshForLatestVersion();
              }}
              className="px-3.5 py-1.5 rounded-xl backdrop-blur-xl bg-sky-500/80 hover:bg-sky-500 border border-sky-300/60 text-white text-xs font-black inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      )}
      <CubioParentalOverlay
        status={parentalStatus}
        notice={parentalNotice}
        onDismissNotice={() => setParentalNotice(null)}
        hideLiveBadge={currentView === 'embed'}
      />
      </Suspense>
      </div>
    </div>
  );
}
