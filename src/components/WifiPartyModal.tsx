import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { AvatarConfig, GameMap, GameWorld } from '../types';
import {
  PartyData,
  PartyDeviceRole,
  PartyGameMode,
  PartyScope,
  PartyTransportStatus,
  RoomVoiceState,
  WifiDiscoverRoom,
  createWifiParty,
  joinWifiParty,
  discoverWifiParties,
  updatePartySettings,
  setPartyDeviceRole,
  startPartyGame,
  shareCatalogToParty,
  suggestPartyMap,
  dismissPartySuggestion,
  selectPartyWorldStage,
  leaveParty,
  getPartyPlayerId,
  subscribeTransportStatus,
  subscribeRoomVoice,
  toggleRoomVoice,
  formatRoomCode,
} from '../services/partyService';
import { DEFAULT_MAPS } from '../services/defaultMaps';
import {
  fetchUserMaps,
  fetchAllExploreMaps,
  getCurrentUsername,
  getMyCreatorId,
  isLocalAccountMode,
} from '../services/mapStorage';
import {
  fetchAllExploreWorlds,
  getLocalWorlds,
  resolveWorldLevels,
  resolveWorldStageMap,
} from '../services/worldStorage';
import { AvatarRenderer } from './AvatarRenderer';
import { BtTag } from './OfficialTag';
import { isBtUser } from '../services/cubioService';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { MapThumbnail } from './MapThumbnail';
import { sounds } from '../services/sound';
import { isValidCubeSkinDataUrl } from '../services/avatarStyle';
import {
  Wifi,
  Globe,
  Copy,
  Check,
  RefreshCw,
  Play,
  LogOut,
  Users,
  Search,
  Radio,
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Layers,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  X,
  Tv,
  Smartphone,
  Laptop,
  Mic,
  MicOff,
  Link2,
  Server,
} from 'lucide-react';

interface WifiPartyModalProps {
  avatar: AvatarConfig;
  party: PartyData | null;
  initialScope?: PartyScope;
  initialRoomCode?: string | null;
  onEnterGame: () => void;
  onOpenServers?: () => void;
  onClose: () => void;
}

export const WifiPartyModal: React.FC<WifiPartyModalProps> = ({
  avatar,
  party,
  initialScope = 'wifi',
  initialRoomCode = null,
  onEnterGame,
  onOpenServers,
  onClose,
}) => {
  const myId = getPartyPlayerId();
  const isHost = party ? party.hostId === myId : false;
  const activeScope: PartyScope = party?.scope || initialScope;
  const isOnline = activeScope === 'online';

  const isLikelyTouchMobile =
    typeof window !== 'undefined' && window.innerWidth < 768;

  const [joinCodeInput, setJoinCodeInput] = useState(
    initialRoomCode ? formatRoomCode(initialRoomCode) : ''
  );
  const [selectedDeviceRole, setSelectedDeviceRole] = useState<PartyDeviceRole>(
    isLikelyTouchMobile ? 'phone_controller' : 'tv_host'
  );
  const [joinDeviceRole, setJoinDeviceRole] = useState<PartyDeviceRole>(
    isLikelyTouchMobile ? 'phone_controller' : 'laptop_independent'
  );
  const [discoverRooms, setDiscoverRooms] = useState<WifiDiscoverRoom[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isResolvingWorld, setIsResolvingWorld] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [suggestedBanner, setSuggestedBanner] = useState<string | null>(null);
  const [voiceState, setVoiceState] = useState<RoomVoiceState>({
    enabled: false,
    muted: true,
    error: null,
    activePeerIds: [],
  });
  const [transportStatus, setTransportStatus] = useState<PartyTransportStatus>({
    mode: 'websocket',
    p2pPeers: 0,
  });

  const [hostGameMode, setHostGameMode] = useState<PartyGameMode>('free');
  const [hostMaxPlayers, setHostMaxPlayers] = useState<number>(8);
  const [hostDiscoverable, setHostDiscoverable] = useState(true);
  const [createKind, setCreateKind] = useState<'map' | 'world'>('map');

  const [myMaps, setMyMaps] = useState<GameMap[]>([]);
  const [exploreMaps, setExploreMaps] = useState<GameMap[]>(DEFAULT_MAPS);
  const [availableMaps, setAvailableMaps] = useState<GameMap[]>(DEFAULT_MAPS);
  const [selectedMap, setSelectedMap] = useState<GameMap>(DEFAULT_MAPS[0]);

  const [myWorlds, setMyWorlds] = useState<GameWorld[]>([]);
  const [availableWorlds, setAvailableWorlds] = useState<GameWorld[]>([]);
  const [selectedStartWorld, setSelectedStartWorld] = useState<GameWorld | null>(null);

  const [selectorTab, setSelectorTab] = useState<'maps' | 'worlds'>('maps');
  const [mapSourceFilter, setMapSourceFilter] = useState<'all' | 'peers' | 'explore' | 'yours'>('all');
  const [mapSearch, setMapSearch] = useState('');

  // Load user maps & community maps + worlds into selectable pool
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const myUsername = getCurrentUsername();
        const myCreator = getMyCreatorId();
        const [mine, explore, exploreWorlds] = await Promise.all([
          fetchUserMaps(myUsername, myCreator),
          fetchAllExploreMaps(),
          fetchAllExploreWorlds(),
        ]);
        if (!active) return;

        const localAccount = isLocalAccountMode();
        const shareableMine = localAccount ? [] : mine.filter((m) => !m.localOnly);
        setMyMaps(shareableMine);
        const explorePool = Array.from(
          new Map([...DEFAULT_MAPS, ...explore].filter((m) => !m.localOnly).map((m) => [m.id, m])).values()
        );
        setExploreMaps(explorePool);

        const combinedMaps = [...shareableMine, ...explorePool];
        const dedupedMaps = Array.from(new Map(combinedMaps.map((m) => [m.id, m])).values());
        setAvailableMaps(dedupedMaps);
        if (dedupedMaps.length > 0) {
          setSelectedMap((prev) => dedupedMaps.find((m) => m.id === prev.id) || dedupedMaps[0]);
        }

        const localW = localAccount ? [] : getLocalWorlds().filter((w) => !w.localOnly);
        const mergedWorlds = Array.from(
          new Map([...localW, ...exploreWorlds].filter((w) => !w.localOnly).map((w) => [w.id, w])).values()
        );
        const ownedWorlds = mergedWorlds.filter(
          (w) =>
            w.authorId === myCreator ||
            (myUsername && w.authorName?.toLowerCase() === myUsername.toLowerCase()) ||
            localW.some((lw) => lw.id === w.id)
        );
        setMyWorlds(ownedWorlds);
        setAvailableWorlds(mergedWorlds);
        if (mergedWorlds.length > 0) {
          setSelectedStartWorld((prev) =>
            prev ? mergedWorlds.find((w) => w.id === prev.id) || mergedWorlds[0] : mergedWorlds[0]
          );
        }
      } catch {
        // Keep DEFAULT_MAPS fallback
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Broadcast local maps & worlds to the active party room so all players can see each other's maps
  useEffect(() => {
    if (!party?.id || isLocalAccountMode()) return;
    setErrorMsg(null);
    const localW = (myWorlds.length > 0 ? myWorlds : getLocalWorlds()).filter((w) => !w.localOnly);
    const shareableMyMaps = myMaps.filter((m) => !m.localOnly);
    if (shareableMyMaps.length > 0 || localW.length > 0) {
      shareCatalogToParty(party.id, shareableMyMaps, localW);
    }
  }, [party?.id, myMaps, myWorlds]);

  useEffect(() => {
    return subscribeTransportStatus(setTransportStatus);
  }, []);

  useEffect(() => {
    return subscribeRoomVoice(setVoiceState);
  }, []);

  useEffect(() => {
    if (initialRoomCode && !party) {
      setJoinCodeInput(formatRoomCode(initialRoomCode));
    }
  }, [initialRoomCode, party]);

  const runScan = useCallback(async (quiet = false) => {
    if (!quiet) setIsScanning(true);
    try {
      const rooms = await discoverWifiParties(activeScope);
      setDiscoverRooms(rooms);
    } finally {
      if (!quiet) setIsScanning(false);
    }
  }, [activeScope]);

  // Auto-scan open rooms when browsing outside a room
  useEffect(() => {
    if (party) return;
    runScan(false);
    const interval = window.setInterval(() => {
      runScan(true);
    }, 3500);
    return () => window.clearInterval(interval);
  }, [party, runScan]);

  const handleCreateParty = async () => {
    if (isBusy) return;
    if (
      (createKind === 'world' && selectedStartWorld?.localOnly) ||
      (createKind === 'map' && selectedMap?.localOnly)
    ) {
      setErrorMsg('Local-only maps cannot be played in multiplayer rooms. Make your account public in Settings first.');
      return;
    }
    setErrorMsg(null);
    setIsBusy(true);
    sounds.playClick();
    try {
      if (createKind === 'world' && selectedStartWorld && selectedStartWorld.levels.length > 0) {
        const firstEntry = selectedStartWorld.levels[0];
        const firstMap = (await resolveWorldStageMap(firstEntry)) || selectedMap;
        const fastLevels = selectedStartWorld.levels.map((lvl, idx) =>
          idx === 0 ? { ...lvl, mapSnapshot: firstMap } : lvl
        );
        const created = await createWifiParty(
          avatar,
          firstMap,
          hostGameMode,
          hostDiscoverable,
          activeScope,
          hostMaxPlayers,
          { ...selectedStartWorld, levels: fastLevels },
          0,
          isOnline ? 'laptop_independent' : selectedDeviceRole
        );
        void resolveWorldLevels(selectedStartWorld.levels)
          .then((resolvedLevels) => {
            void updatePartySettings(created.id, {
              worldData: { ...selectedStartWorld, levels: resolvedLevels },
              worldStageIndex: 0,
            });
          })
          .catch(() => {});
      } else {
        await createWifiParty(
          avatar,
          selectedMap,
          hostGameMode,
          hostDiscoverable,
          activeScope,
          hostMaxPlayers,
          null,
          0,
          isOnline ? 'laptop_independent' : selectedDeviceRole
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || `Could not create ${isOnline ? 'Online Party' : 'Room'}.`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleJoinWithCode = async (codeOverride?: string) => {
    if (isBusy) return;
    const code = (codeOverride ?? joinCodeInput).trim().toUpperCase();
    if (!code) {
      setErrorMsg(`Enter ${isOnline ? 'an Online Party' : 'a Room'} code first.`);
      return;
    }
    setErrorMsg(null);
    setIsBusy(true);
    sounds.playClick();
    try {
      await joinWifiParty(
        code,
        avatar,
        activeScope,
        isOnline ? 'laptop_independent' : joinDeviceRole
      );
    } catch (err: any) {
      setErrorMsg(err?.message || `Could not join ${isOnline ? 'Online Party' : 'Room'}.`);
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyCode = () => {
    if (!party) return;
    sounds.playClick();
    navigator.clipboard.writeText(formatRoomCode(party.id));
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleCopyRoomLink = () => {
    if (!party) return;
    sounds.playClick();
    const url = `https://cubioplay.com/#/room/${formatRoomCode(party.id)}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleHostSelectWorld = async (world: GameWorld, stageIndex = 0) => {
    if (!party || !world.levels || world.levels.length === 0) return;
    setIsResolvingWorld(true);
    setErrorMsg(null);
    sounds.playClick();
    try {
      const resolvedLevels = await resolveWorldLevels(world.levels);
      const safeIdx = Math.max(0, Math.min(resolvedLevels.length - 1, stageIndex));
      const worldSnapshot: GameWorld = { ...world, levels: resolvedLevels };
      const stageMap =
        (await resolveWorldStageMap(resolvedLevels[safeIdx])) || party.mapData;
      if (isHost) {
        await updatePartySettings(party.id, {
          mapData: stageMap,
          worldData: worldSnapshot,
          worldStageIndex: safeIdx,
        });
      } else {
        await suggestPartyMap(party.id, stageMap, worldSnapshot, safeIdx);
        setSuggestedBanner(`Suggested "${world.title}" (Stage ${safeIdx + 1}) to host`);
        window.setTimeout(() => setSuggestedBanner(null), 2600);
      }
    } catch {
      setErrorMsg('Could not load that World stage.');
    } finally {
      setIsResolvingWorld(false);
    }
  };

  const handleHostSwitchStage = async (targetIdx: number) => {
    if (!party?.worldData || !party.worldData.levels.length) return;
    const maxIdx = party.worldData.levels.length - 1;
    const nextIdx = Math.max(0, Math.min(maxIdx, targetIdx));
    const entry = party.worldData.levels[nextIdx];
    if (!entry) return;
    setIsResolvingWorld(true);
    sounds.playClick();
    try {
      const resolved = await resolveWorldStageMap(entry);
      if (isHost) {
        await selectPartyWorldStage(party.id, nextIdx, resolved, false);
      } else {
        await suggestPartyMap(party.id, resolved || undefined, party.worldData, nextIdx);
        setSuggestedBanner(`Suggested Stage ${nextIdx + 1} (${entry.title}) to host`);
        window.setTimeout(() => setSuggestedBanner(null), 2600);
      }
    } finally {
      setIsResolvingWorld(false);
    }
  };

  // Merge maps contributed by all connected party peers
  const peerContributedMaps = useMemo(() => {
    if (!party?.peerMaps) return [] as Array<{ map: GameMap; sharedBy: string; ownerId: string }>;
    const list: Array<{ map: GameMap; sharedBy: string; ownerId: string }> = [];
    const seen = new Set<string>();
    for (const [ownerId, bucket] of Object.entries(party.peerMaps)) {
      if (!bucket || !Array.isArray(bucket.maps)) continue;
      for (const m of bucket.maps) {
        if (!m || !m.id || m.localOnly || seen.has(m.id)) continue;
        seen.add(m.id);
        list.push({ map: m, sharedBy: bucket.ownerName || m.authorName || 'Player', ownerId });
      }
    }
    return list;
  }, [party?.peerMaps]);

  const peerContributedWorlds = useMemo(() => {
    if (!party?.peerWorlds) return [] as Array<{ world: GameWorld; sharedBy: string; ownerId: string }>;
    const list: Array<{ world: GameWorld; sharedBy: string; ownerId: string }> = [];
    const seen = new Set<string>();
    for (const [ownerId, bucket] of Object.entries(party.peerWorlds)) {
      if (!bucket || !Array.isArray(bucket.worlds)) continue;
      for (const w of bucket.worlds) {
        if (!w || !w.id || w.localOnly || seen.has(w.id)) continue;
        seen.add(w.id);
        list.push({ world: w, sharedBy: bucket.ownerName || w.authorName || 'Player', ownerId });
      }
    }
    return list;
  }, [party?.peerWorlds]);

  const playersList = party ? Object.values(party.players || {}) : [];

  const displayMaps = useMemo(() => {
    const sharedByMapId = new Map<string, string>();
    for (const entry of peerContributedMaps) {
      sharedByMapId.set(entry.map.id, entry.sharedBy);
    }

    let pool: GameMap[] = [];
    if (mapSourceFilter === 'peers') {
      pool = peerContributedMaps.map((p) => p.map);
    } else if (mapSourceFilter === 'yours') {
      pool = myMaps;
    } else if (mapSourceFilter === 'explore') {
      pool = exploreMaps;
    } else {
      pool = Array.from(
        new Map(
          [
            ...peerContributedMaps.map((p) => p.map),
            ...myMaps,
            ...exploreMaps,
          ].map((m) => [m.id, m])
        ).values()
      );
    }

    const q = mapSearch.trim().toLowerCase();
    const filtered = !q
      ? pool
      : pool.filter(
          (m) =>
            (m.title || '').toLowerCase().includes(q) ||
            (m.theme || '').toLowerCase().includes(q) ||
            (m.authorName || '').toLowerCase().includes(q) ||
            (sharedByMapId.get(m.id) || '').toLowerCase().includes(q)
        );
    return filtered.map((map) => ({
      map,
      sharedBy: sharedByMapId.get(map.id) || null,
    }));
  }, [mapSourceFilter, peerContributedMaps, myMaps, exploreMaps, mapSearch]);

  const displayWorlds = useMemo(() => {
    const sharedByWorldId = new Map<string, string>();
    for (const entry of peerContributedWorlds) {
      sharedByWorldId.set(entry.world.id, entry.sharedBy);
    }

    let pool: GameWorld[] = [];
    if (mapSourceFilter === 'peers') {
      pool = peerContributedWorlds.map((p) => p.world);
    } else if (mapSourceFilter === 'yours') {
      pool = myWorlds;
    } else if (mapSourceFilter === 'explore') {
      pool = availableWorlds;
    } else {
      pool = Array.from(
        new Map(
          [
            ...peerContributedWorlds.map((p) => p.world),
            ...myWorlds,
            ...availableWorlds,
          ].map((w) => [w.id, w])
        ).values()
      );
    }

    const q = mapSearch.trim().toLowerCase();
    const filtered = !q
      ? pool
      : pool.filter(
          (w) =>
            (w.title || '').toLowerCase().includes(q) ||
            (w.authorName || '').toLowerCase().includes(q) ||
            (sharedByWorldId.get(w.id) || '').toLowerCase().includes(q)
        );
    return filtered.map((world) => ({
      world,
      sharedBy: sharedByWorldId.get(world.id) || null,
    }));
  }, [mapSourceFilter, peerContributedWorlds, myWorlds, availableWorlds, mapSearch]);

  const modeLabel = (mode: string) =>
    mode === 'race' ? 'Race' : mode === 'coop' ? 'Co-op' : 'Hangout';

  const roleLabel = (role?: PartyDeviceRole) =>
    role === 'tv_host'
      ? 'TV Screen'
      : role === 'phone_controller'
      ? 'Phone Controller'
      : 'Laptop Independent';

  const myRole: PartyDeviceRole =
    party?.players?.[myId]?.deviceRole || (isHost && !isOnline ? 'tv_host' : 'laptop_independent');

  return (
    <FullScreenGlassShell
      title={isOnline ? 'Online Party' : 'Rooms (Wi-Fi Only)'}
      subtitle={
        isOnline
          ? 'Cross-distance multiplayer via WebRTC P2P + resilient relay fallback with zero cloud storage.'
          : 'Wi-Fi only · No cross networking · Phones act as controllers on cubioplay.com while TV shows the shared screen.'
      }
      icon={
        isOnline ? (
          <Globe className="w-5 h-5 text-indigo-600 dark:text-indigo-300" />
        ) : (
          <Wifi className="w-5 h-5 text-sky-600 dark:text-sky-300" />
        )
      }
      onBack={onClose}
      backLabel="Back to Home"
      maxWidthClass="max-w-5xl"
      headerRight={
        <div className="flex items-center gap-2">
          {!isOnline && onOpenServers && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onOpenServers();
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/55 text-slate-900 dark:text-white text-xs font-black transition cursor-pointer"
            >
              <Server className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
              <span>Servers</span>
            </button>
          )}
          {party && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                leaveParty(party.id);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-800 dark:text-rose-200 text-xs font-bold transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isOnline ? 'Leave Party' : 'Leave Room'}</span>
            </button>
          )}
        </div>
      }
    >
      {errorMsg && (
        <div className="mb-4 p-3.5 rounded-2xl backdrop-blur-2xl bg-rose-500/20 border border-rose-400/50 text-xs text-rose-900 dark:text-rose-100 font-bold flex items-center gap-2 shadow-sm">
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isValidCubeSkinDataUrl(avatar.customSkinImg) && (
        <div className="mb-4 p-3.5 rounded-2xl backdrop-blur-2xl bg-amber-500/15 border border-amber-400/50 text-xs text-amber-950 dark:text-amber-100 font-bold flex items-center gap-2.5 shadow-sm">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
          <span>
            Custom cube skins are local only and will not show in multiplayer rooms. You and other players will see your Cube Color instead.
          </span>
        </div>
      )}

      {!party ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Host / Share a Room Code */}
          <section className="lg:col-span-5 p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 shadow-xl flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-600 dark:text-sky-300">
                  <Radio className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    {isOnline ? 'Host an Online Party' : 'Create a Wi-Fi Room'}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {isOnline
                      ? 'Share a room code with friends anywhere online'
                      : 'Wi-Fi only · Open cubioplay.com on phones or other laptops'}
                  </p>
                </div>
              </div>

              {!isOnline && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    This Device Role
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'tv_host', label: 'TV / Shared', icon: Tv },
                        { id: 'phone_controller', label: 'Phone Pad', icon: Smartphone },
                        { id: 'laptop_independent', label: 'Laptop', icon: Laptop },
                      ] as const
                    ).map((r) => {
                      const Icon = r.icon;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            setSelectedDeviceRole(r.id);
                          }}
                          className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition cursor-pointer ${
                            selectedDeviceRole === r.id
                              ? 'bg-sky-500 text-white border-sky-400 shadow-sm'
                              : 'bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/85 dark:border-white/15 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{r.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  3 Chill Rooms
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['free', 'coop', 'race'] as PartyGameMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setHostGameMode(mode);
                      }}
                      className={`py-2 px-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        hostGameMode === mode
                          ? 'bg-sky-500 text-white border-sky-400 shadow-sm'
                          : 'bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/85 dark:border-white/15 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {modeLabel(mode)}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1.5">
                  {hostGameMode === 'free'
                    ? 'Do whatever you want together, switch maps anytime, and roam freely.'
                    : hostGameMode === 'coop'
                    ? 'Work together to reach the goal flag on each map.'
                    : '3-2-1 countdown sprint to see who reaches the goal first.'}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  <span>Lobby Size</span>
                  <span className="text-sky-600 dark:text-sky-300 font-black">
                    4 to 8 Players ({hostMaxPlayers} max)
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[4, 5, 6, 7, 8].map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setHostMaxPlayers(cap);
                      }}
                      className={`py-2 rounded-xl border text-xs font-black transition cursor-pointer ${
                        hostMaxPlayers === cap
                          ? 'bg-sky-500 text-white border-sky-400 shadow-sm'
                          : 'bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/85 dark:border-white/15 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {cap}P
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  <span>{createKind === 'world' ? 'Starting World' : 'Starting Map'}</span>
                  {availableWorlds.length > 0 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCreateKind('map')}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition cursor-pointer ${
                          createKind === 'map'
                            ? 'bg-sky-500 text-white'
                            : 'bg-white/60 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Map
                      </button>
                      <button
                        type="button"
                        onClick={() => setCreateKind('world')}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition cursor-pointer ${
                          createKind === 'world'
                            ? 'bg-indigo-500 text-white'
                            : 'bg-white/60 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        World
                      </button>
                    </div>
                  )}
                </div>
                {createKind === 'world' && availableWorlds.length > 0 ? (
                  <select
                    value={selectedStartWorld?.id || ''}
                    onChange={(e) => {
                      const found = availableWorlds.find((w) => w.id === e.target.value);
                      if (found) setSelectedStartWorld(found);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
                  >
                    {availableWorlds.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.title} ({w.levels.length} stages)
                      </option>
                    ))}
                  </select>
                ) : (
                  <>
                    <select
                      value={selectedMap.id}
                      onChange={(e) => {
                        const found = availableMaps.find((m) => m.id === e.target.value);
                        if (found) setSelectedMap(found);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-sky-400"
                    >
                      {availableMaps.slice(0, 60).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.title} ({m.theme})
                        </option>
                      ))}
                    </select>
                    <MapThumbnail
                      map={selectedMap}
                      className="w-full h-24 rounded-2xl mt-2"
                    />
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setHostDiscoverable(!hostDiscoverable);
                }}
                className="w-full p-3 rounded-2xl backdrop-blur-xl bg-white/65 hover:bg-white/90 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-white/85 dark:border-white/15 flex items-center justify-between gap-3 text-left transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {hostDiscoverable ? (
                    <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
                  ) : (
                    <EyeOff className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {hostDiscoverable
                        ? isOnline
                          ? 'Listed in Online Party'
                          : 'Visible on Wi-Fi Scan'
                        : 'Code-Only Private Room'}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {hostDiscoverable
                        ? isOnline
                          ? 'Other online players can discover and join'
                          : 'Others on your Wi-Fi can find and join'
                        : 'Only people with your code can join'}
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-black shrink-0 ${
                    hostDiscoverable
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-500/20 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {hostDiscoverable ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleCreateParty}
              disabled={isBusy}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 disabled:opacity-60 text-white text-sm font-black flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
            >
              {isOnline ? <Globe className="w-4 h-4" /> : <Wifi className="w-4 h-4" />}
              <span>
                {isBusy
                  ? 'Starting Room...'
                  : isOnline
                  ? 'Create Online Party'
                  : 'Create Room'}
              </span>
            </button>
          </section>

          {/* Join by Code or Scan Open Rooms */}
          <section className="lg:col-span-7 p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 shadow-xl flex flex-col gap-4">
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                {isOnline ? 'Join an Online Friend' : 'Join a Room on Wi-Fi'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {isOnline
                  ? 'Enter a friend’s room code from anywhere or join an open online party'
                  : 'Go to cubioplay.com on your phone or laptop and enter the Room code (e.g. NZF-826)'}
              </p>
            </div>

            {!isOnline && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
                  Join As:
                </span>
                {(
                  [
                    { id: 'phone_controller', label: 'Phone Controller', icon: Smartphone },
                    { id: 'laptop_independent', label: 'Laptop Screen', icon: Laptop },
                  ] as const
                ).map((r) => {
                  const Icon = r.icon;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setJoinDeviceRole(r.id);
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
                        joinDeviceRole === r.id
                          ? 'bg-emerald-500 text-white border-emerald-400 shadow-sm'
                          : 'bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/85 dark:border-white/15 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{r.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleJoinWithCode();
                }}
                maxLength={10}
                placeholder={isOnline ? 'Enter Code (e.g. NZF-826)' : 'Enter Room Code (e.g. NZF-826)'}
                className="flex-1 px-4 py-3 rounded-2xl backdrop-blur-xl bg-white/85 dark:bg-slate-900/60 border border-white dark:border-white/20 text-sm font-mono font-black tracking-widest uppercase text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-400"
              />
              <button
                type="button"
                onClick={() => handleJoinWithCode()}
                disabled={isBusy}
                className="px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-white text-xs sm:text-sm font-black flex items-center gap-1.5 shadow-md transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Join</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/70 dark:border-white/15">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-sky-600 dark:text-sky-300" />
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  {isOnline
                    ? `Open Online Parties (${discoverRooms.length})`
                    : `Found on Your Wi-Fi (${discoverRooms.length})`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  runScan(false);
                }}
                disabled={isScanning}
                className="px-3 py-1.5 rounded-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5 transition cursor-pointer shadow-sm"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                <span>{isScanning ? 'Scanning...' : isOnline ? 'Refresh Rooms' : 'Scan Wi-Fi'}</span>
              </button>
            </div>

            <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
              {discoverRooms.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.04] border border-white/70 dark:border-white/10 space-y-1.5">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {isOnline ? 'No open online parties listed yet' : 'No open Wi-Fi parties found yet'}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {isOnline
                      ? 'Create an Online Party on the left and send the code to a friend anywhere, or enter their code above.'
                      : 'Ask a friend on the same Wi-Fi to create a party, or enter their shared code above.'}
                  </p>
                </div>
              ) : (
                discoverRooms.map((room) => {
                  const roomCap = room.maxPlayers || 8;
                  const isRoomFull = room.playerCount >= roomCap;
                  return (
                  <div
                    key={room.id}
                    className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/75 hover:bg-white dark:bg-white/[0.09] dark:hover:bg-white/[0.15] border border-white dark:border-white/15 flex items-center justify-between gap-3 transition shadow-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarRenderer avatar={room.hostAvatar} size={32} hideSkin />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-slate-900 dark:text-white truncate">
                            {room.hostName}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-400/35 text-[11px] font-mono font-black text-sky-700 dark:text-sky-300">
                            {formatRoomCode(room.id)}
                          </span>
                          {isRoomFull && (
                            <span className="px-2 py-0.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-[10px] font-black uppercase text-rose-700 dark:text-rose-200">
                              Full
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-1.5 mt-0.5">
                          <span className="truncate max-w-[160px] font-semibold">
                            {room.worldTitle ? `${room.worldTitle} (${room.mapTitle})` : room.mapTitle}
                          </span>
                          <span>/</span>
                          <span>{modeLabel(room.gameMode)}</span>
                          <span>/</span>
                          <span className="font-bold">
                            {room.playerCount}/{roomCap} Players
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleJoinWithCode(room.id)}
                      disabled={isBusy || isRoomFull}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black transition cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                    >
                      {isRoomFull ? 'Full' : 'Join'}
                    </button>
                  </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Active Room Code, cubioplay.com Link & Voice Header */}
          <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/60 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 shadow-xl flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="px-4 py-2.5 rounded-2xl bg-sky-500/15 border border-sky-400/40">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                  {isOnline ? 'Online Code' : 'Room'}
                </div>
                <div className="text-2xl sm:text-3xl font-mono font-black tracking-widest text-slate-900 dark:text-white">
                  {formatRoomCode(party.id)}
                </div>
                <div className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-200 mt-0.5">
                  cubioplay.com/#/room/{formatRoomCode(party.id)}
                </div>
              </div>

              <div>
                <div className="text-sm font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                  <span>
                    {playersList.length} / {party.maxPlayers || 8} Players{' '}
                    {isOnline ? 'Online' : 'on Wi-Fi Only'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase border ${
                      transportStatus.mode === 'webrtc-p2p' || transportStatus.mode === 'webrtc-serverless'
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-sky-500/15 border-sky-400/40 text-sky-700 dark:text-sky-300'
                    }`}
                  >
                    {transportStatus.mode === 'cloud-room'
                      ? 'Cloud Sync'
                      : transportStatus.mode === 'webrtc-serverless'
                      ? 'Serverless P2P'
                      : transportStatus.mode === 'webrtc-p2p'
                      ? 'WebRTC P2P'
                      : isOnline
                      ? 'Relay Active'
                      : 'Wi-Fi Local'}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-1.5 mt-0.5">
                  {party.worldData ? (
                    <>
                      <span>
                        World: <span className="font-bold text-indigo-700 dark:text-indigo-300">{party.worldData.title}</span>{' '}
                        (Stage {(party.worldStageIndex || 0) + 1}/{party.worldData.levels.length})
                      </span>
                      <span>·</span>
                    </>
                  ) : null}
                  <span>
                    Map: <span className="font-bold">{party.mapData?.title}</span> ({party.mapData?.theme}) · Room:{' '}
                    <span className="font-bold">{modeLabel(party.gameMode)}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  void toggleRoomVoice(party.id);
                }}
                className={`px-3.5 py-2.5 rounded-2xl border text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer ${
                  voiceState.enabled && !voiceState.muted
                    ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-900 dark:text-emerald-100'
                    : 'bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white dark:border-white/20 text-slate-800 dark:text-white'
                }`}
              >
                {voiceState.enabled && !voiceState.muted ? (
                  <Mic className="w-4 h-4" />
                ) : (
                  <MicOff className="w-4 h-4" />
                )}
                <span>{voiceState.enabled && !voiceState.muted ? 'Voice On' : 'Voice'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyCode}
                className="px-3.5 py-2.5 rounded-2xl bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                {copiedCode ? (
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedCode ? 'Copied' : 'Code'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyRoomLink}
                className="px-3.5 py-2.5 rounded-2xl bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />
                ) : (
                  <Link2 className="w-4 h-4" />
                )}
                <span>{copiedLink ? 'Copied Link' : 'cubioplay.com Link'}</span>
              </button>

              {isHost ? (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    startPartyGame(
                      party.id,
                      party.mapData,
                      party.worldData ?? null,
                      party.worldStageIndex ?? 0
                    );
                    onEnterGame();
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{party.status === 'playing' ? 'Return to Game' : 'Play'}</span>
                </button>
              ) : party.status === 'playing' ? (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    onEnterGame();
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{myRole === 'phone_controller' ? 'Open Controller' : 'Join Screen'}</span>
                </button>
              ) : (
                <div className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/15 text-xs font-bold text-slate-600 dark:text-slate-300">
                  {myRole === 'phone_controller'
                    ? 'Controller Ready · Waiting for Host...'
                    : 'Waiting for host to press Play...'}
                </div>
              )}
            </div>
          </div>

          {voiceState.error && (
            <div className="p-3 rounded-2xl backdrop-blur-xl bg-rose-500/15 border border-rose-400/40 text-xs font-semibold text-rose-800 dark:text-rose-200">
              {voiceState.error}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Players & Mode Panel */}
            <div className="lg:col-span-5 space-y-4">
              <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 shadow-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Players in Room
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    Controllers work too!
                  </span>
                </div>

                {!isOnline && (
                  <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.05] border border-white/70 dark:border-white/15 space-y-1.5">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-300">
                      My Device Mode
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'tv_host', label: 'TV Screen', hostOnly: true },
                          { id: 'phone_controller', label: 'Phone Pad', hostOnly: false },
                          { id: 'laptop_independent', label: 'Laptop', hostOnly: false },
                        ] as const
                      )
                        .filter((opt) => !opt.hostOnly || isHost)
                        .map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              void setPartyDeviceRole(party.id, opt.id);
                            }}
                            className={`py-1.5 px-2 rounded-xl text-[10px] font-bold border transition cursor-pointer ${
                              myRole === opt.id
                                ? 'bg-indigo-600 text-white border-indigo-400'
                                : 'bg-white/65 dark:bg-white/10 border-white/75 dark:border-white/15 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  {playersList.map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-white/10 border border-white dark:border-white/15 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarRenderer avatar={p.avatar} size={28} hideSkin />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5 min-w-0">
                            <span className="truncate">
                              {p.name}
                              {p.id === myId ? ' (You)' : ''}
                            </span>
                            {isBtUser(p.name, p.id) && <BtTag size="xs" />}
                          </div>
                          {!isOnline && (
                            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-300">
                              {roleLabel(p.deviceRole)}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {p.voiceEnabled && (
                          <span className="p-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-700 dark:text-emerald-200" title="Voice active">
                            <Mic className="w-3 h-3" />
                          </span>
                        )}
                        {p.disconnectedAt && (
                          <span className="px-2 py-0.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-[10px] font-black uppercase text-amber-700 dark:text-amber-300">
                            Reconnecting
                          </span>
                        )}
                        {p.id === party.hostId && (
                          <span className="px-2.5 py-0.5 rounded-xl bg-indigo-500/15 border border-indigo-400/35 text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-300">
                            Host
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {isHost && (
                <div className="p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 shadow-xl space-y-3">
                  <div className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Host Controls
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['free', 'coop', 'race'] as PartyGameMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          updatePartySettings(party.id, { gameMode: mode });
                        }}
                        className={`py-2 px-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                          party.gameMode === mode
                            ? 'bg-sky-500 text-white border-sky-400 shadow-sm'
                            : 'bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/85 dark:border-white/15 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {modeLabel(mode)}
                      </button>
                    ))}
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                      <span>Max Players</span>
                      <span>{party.maxPlayers || 8} Slots</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[4, 5, 6, 7, 8].map((cap) => {
                        const disabled = cap < playersList.length;
                        const activeCap = (party.maxPlayers || 8) === cap;
                        return (
                          <button
                            key={cap}
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                              sounds.playClick();
                              updatePartySettings(party.id, { maxPlayers: cap });
                            }}
                            className={`py-1.5 rounded-xl border text-xs font-black transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              activeCap
                                ? 'bg-sky-500 text-white border-sky-400 shadow-sm'
                                : 'bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white/85 dark:border-white/15 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {cap}P
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      updatePartySettings(party.id, { discoverable: !(party.discoverable !== false) });
                    }}
                    className="w-full p-3 rounded-2xl bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/15 border border-white dark:border-white/15 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200 transition cursor-pointer"
                  >
                    <span>{isOnline ? 'Listed in Online Party' : 'Visible on Wi-Fi Scan'}</span>
                    <span className={party.discoverable !== false ? 'text-emerald-600 dark:text-emerald-300 font-black' : 'text-slate-500'}>
                      {party.discoverable !== false ? 'On' : 'Off'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Map & World Selector (Players' Maps, Explore, Yours, and Back-and-Forth Worlds) */}
            <div className="lg:col-span-7 p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 shadow-xl flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setSelectorTab('maps');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                      selectorTab === 'maps'
                        ? 'bg-sky-500 text-white border-sky-400 shadow-sm'
                        : 'bg-white/65 dark:bg-white/10 border-white/85 dark:border-white/15 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    Maps ({displayMaps.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setSelectorTab('worlds');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1.5 transition cursor-pointer ${
                      selectorTab === 'worlds'
                        ? 'bg-indigo-500 text-white border-indigo-400 shadow-sm'
                        : 'bg-white/65 dark:bg-white/10 border-white/85 dark:border-white/15 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Worlds ({displayWorlds.length})</span>
                  </button>
                </div>
                <span className="text-xs font-bold text-sky-700 dark:text-sky-300 truncate max-w-[220px]">
                  {party.worldData
                    ? `${party.worldData.title} · S${(party.worldStageIndex || 0) + 1}`
                    : party.mapData?.title}
                </span>
              </div>

              {/* Suggestion Toast for Host or Confirmation Banner for Guests */}
              {isHost && party.mapSuggestion && (
                <div className="p-3 rounded-2xl backdrop-blur-2xl bg-indigo-500/15 border border-indigo-400/45 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
                    <span className="font-bold text-slate-900 dark:text-white truncate">
                      {party.mapSuggestion.byPlayerName} suggested{' '}
                      {party.mapSuggestion.worldTitle
                        ? `${party.mapSuggestion.worldTitle} (Stage ${(party.mapSuggestion.stageIndex || 0) + 1})`
                        : party.mapSuggestion.mapTitle}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        const s = party.mapSuggestion;
                        if (!s) return;
                        sounds.playClick();
                        if (s.worldData) {
                          await updatePartySettings(party.id, {
                            worldData: s.worldData,
                            worldStageIndex: s.stageIndex ?? 0,
                            ...(s.mapData ? { mapData: s.mapData } : {}),
                          });
                        } else if (s.mapData) {
                          await updatePartySettings(party.id, {
                            mapData: s.mapData,
                            worldData: null,
                            worldStageIndex: 0,
                          });
                        }
                        dismissPartySuggestion(party.id);
                      }}
                      className="px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black transition cursor-pointer"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissPartySuggestion(party.id)}
                      className="p-1 rounded-xl bg-white/60 dark:bg-white/10 hover:bg-white text-slate-600 dark:text-slate-300 transition cursor-pointer"
                      aria-label="Dismiss"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {suggestedBanner && (
                <div className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
                  {suggestedBanner}
                </div>
              )}

              {/* Active World Back-and-Forth Stage Bar */}
              {party.worldData && party.worldData.levels.length > 0 && (
                <div className="p-3 rounded-2xl backdrop-blur-2xl bg-indigo-500/15 border border-indigo-400/40 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                        Active World (Back & Forth)
                      </div>
                      <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {party.worldData.title} · Stage {(party.worldStageIndex || 0) + 1} of{' '}
                        {party.worldData.levels.length}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={(party.worldStageIndex || 0) <= 0 || isResolvingWorld}
                        onClick={() => handleHostSwitchStage((party.worldStageIndex || 0) - 1)}
                        className="px-2.5 py-1 rounded-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 disabled:opacity-35 border border-white dark:border-white/20 text-[11px] font-black flex items-center gap-1 transition cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Prev</span>
                      </button>
                      <button
                        type="button"
                        disabled={
                          (party.worldStageIndex || 0) >= party.worldData.levels.length - 1 ||
                          isResolvingWorld
                        }
                        onClick={() => handleHostSwitchStage((party.worldStageIndex || 0) + 1)}
                        className="px-2.5 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-35 text-white text-[11px] font-black flex items-center gap-1 transition cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      {isHost && (
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            updatePartySettings(party.id, { worldData: null, worldStageIndex: 0 });
                          }}
                          className="p-1 rounded-xl bg-white/60 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                          title="Clear World Mode"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {party.worldData.levels.map((lvl, idx) => {
                      const activeStage = (party.worldStageIndex || 0) === idx;
                      return (
                        <button
                          key={lvl.id || idx}
                          type="button"
                          disabled={isResolvingWorld}
                          onClick={() => handleHostSwitchStage(idx)}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                            activeStage
                              ? 'bg-indigo-600 text-white border-indigo-400 shadow-sm'
                              : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white dark:border-white/15 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {idx + 1}. {lvl.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Source Filter Pills (All / Players' Maps / Explore / Yours) */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {([
                    { id: 'all', label: 'All' },
                    {
                      id: 'peers',
                      label:
                        selectorTab === 'maps'
                          ? `Players' Maps (${peerContributedMaps.length})`
                          : `Players' Worlds (${peerContributedWorlds.length})`,
                    },
                    { id: 'explore', label: 'Explore' },
                    { id: 'yours', label: 'Yours' },
                  ] as const).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setMapSourceFilter(f.id)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                        mapSourceFilter === f.id
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                          : 'bg-white/65 dark:bg-white/10 border-white/85 dark:border-white/15 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                {!isHost && (
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Click any item to suggest it to host
                  </span>
                )}
              </div>

              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={mapSearch}
                  onChange={(e) => setMapSearch(e.target.value)}
                  placeholder={
                    selectorTab === 'maps'
                      ? "Search players' maps, your maps, or Explore..."
                      : "Search players' worlds, your worlds, or Explore..."
                  }
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/50 border border-white dark:border-white/15 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {selectorTab === 'maps' ? (
                  displayMaps.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-600 dark:text-slate-300">
                      No matching maps found.
                    </div>
                  ) : (
                    displayMaps.slice(0, 50).map(({ map: m, sharedBy }) => {
                      const isSelected =
                        !party.worldData && (party.mapId === m.id || party.mapData?.id === m.id);
                      return (
                        <div
                          key={m.id}
                          data-gamepad-focusable="true"
                          onClick={async () => {
                            sounds.playClick();
                            if (isHost) {
                              updatePartySettings(party.id, {
                                mapData: m,
                                worldData: null,
                                worldStageIndex: 0,
                              });
                            } else {
                              await suggestPartyMap(party.id, m);
                              setSuggestedBanner(`Suggested "${m.title}" to host`);
                              window.setTimeout(() => setSuggestedBanner(null), 2600);
                            }
                          }}
                          className={`p-2.5 sm:p-3 rounded-2xl border flex items-center justify-between gap-3 transition cursor-pointer ${
                            isSelected
                              ? 'bg-sky-500/20 border-sky-400 shadow-sm'
                              : 'bg-white/70 hover:bg-white dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border-white dark:border-white/15'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <MapThumbnail
                              map={m}
                              compact
                              className="w-20 h-12 sm:w-24 sm:h-14 rounded-xl shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                  {m.title || 'Untitled Map'}
                                </span>
                                {sharedBy && (
                                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-black text-emerald-700 dark:text-emerald-300 shrink-0">
                                    From {sharedBy}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1 flex-wrap">
                                <span className="truncate">
                                  {m.theme} · {m.difficulty} · By {m.authorName || 'Creator'}
                                </span>
                                {isBtUser(m.authorName, m.authorId) && <BtTag size="xs" />}
                              </div>
                            </div>
                          </div>
                          {isSelected ? (
                            <span className="px-2.5 py-1 rounded-xl bg-sky-500 text-white text-[10px] font-black uppercase shrink-0">
                              Selected
                            </span>
                          ) : !isHost ? (
                            <span className="px-2.5 py-1 rounded-xl bg-indigo-500/15 border border-indigo-400/35 text-indigo-700 dark:text-indigo-200 text-[10px] font-black uppercase shrink-0">
                              Suggest
                            </span>
                          ) : null}
                        </div>
                      );
                    })
                  )
                ) : displayWorlds.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-600 dark:text-slate-300">
                    No matching worlds found.
                  </div>
                ) : (
                  displayWorlds.map(({ world: w, sharedBy }) => {
                    const isWorldSelected = party.worldData?.id === w.id;
                    return (
                      <div
                        key={w.id}
                        className={`p-3.5 rounded-2xl border space-y-2 transition ${
                          isWorldSelected
                            ? 'bg-indigo-500/20 border-indigo-400 shadow-sm'
                            : 'bg-white/70 dark:bg-white/[0.08] border-white dark:border-white/15'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                {w.title}
                              </span>
                              {sharedBy && (
                                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-black text-emerald-700 dark:text-emerald-300 shrink-0">
                                  From {sharedBy}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1 flex-wrap">
                              <span>
                                {w.levels.length} Stages · By {w.authorName || 'Creator'}
                              </span>
                              {isBtUser(w.authorName, w.authorId) && <BtTag size="xs" />}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={w.levels.length === 0 || isResolvingWorld}
                            onClick={() => handleHostSelectWorld(w, 0)}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-[11px] font-black transition cursor-pointer shrink-0"
                          >
                            {isHost ? (isWorldSelected ? 'Active' : 'Pick World') : 'Suggest'}
                          </button>
                        </div>
                        {w.levels.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {w.levels.slice(0, 12).map((lvl, idx) => (
                              <button
                                key={lvl.id || idx}
                                type="button"
                                disabled={isResolvingWorld}
                                onClick={() => handleHostSelectWorld(w, idx)}
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                  isWorldSelected && (party.worldStageIndex || 0) === idx
                                    ? 'bg-indigo-600 text-white border-indigo-400'
                                    : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white dark:border-white/15 text-slate-700 dark:text-slate-200'
                                }`}
                              >
                                {idx + 1}. {lvl.title}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </FullScreenGlassShell>
  );
};
