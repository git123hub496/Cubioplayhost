import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Layers,
  Pencil,
  Play,
  Radio,
  Search,
  Send,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AvatarConfig, GameMap } from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { AvatarRenderer } from './AvatarRenderer';
import { MapThumbnail } from './MapThumbnail';
import { BtTag, OfficialTag } from './OfficialTag';
import { isBtUser, isOfficialCubioUser } from '../services/cubioService';
import { DEFAULT_MAPS } from '../services/defaultMaps';
import { getLocalMaps, isLocalAccountMode } from '../services/mapStorage';
import { sounds } from '../services/sound';
import {
  CubioShareSnapshot,
  sendMapViaCubioShare,
  setCubioShareReceiveEnabled,
  subscribeCubioShare,
} from '../services/cubioShareService';

interface CubioShareViewProps {
  avatar: AvatarConfig;
  onPlayMap: (map: GameMap) => void;
  onEditMap: (map: GameMap) => void;
  onBack: () => void;
}

const glassCardClass =
  'rounded-3xl backdrop-blur-2xl bg-[#ffd9b3]/80 dark:bg-[#3b1803]/70 border border-[#ffaa55]/60 dark:border-[#9e4708]/50 shadow-lg';
const glassRowClass =
  'rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-[#291002]/70 border border-white/65 dark:border-[#9e4708]/50';
const primaryBtnClass =
  'bg-[#ff9429] hover:bg-[#ffa64d] dark:bg-[#cc5c00] dark:hover:bg-[#e06600] text-[#291002] dark:text-[#fff4e6] font-semibold shadow-sm transition cursor-pointer disabled:opacity-50';
const secondaryBtnClass =
  'backdrop-blur-xl bg-[#ffa64d]/40 hover:bg-[#ffa64d]/55 dark:bg-[#5c2705]/70 dark:hover:bg-[#733106]/85 border border-[#ff9429]/55 dark:border-[#9e4708]/50 text-[#291002] dark:text-[#fff4e6] font-semibold shadow-sm transition cursor-pointer disabled:opacity-50';

export const CubioShareView: React.FC<CubioShareViewProps> = ({
  avatar,
  onPlayMap,
  onEditMap,
  onBack,
}) => {
  const [shareState, setShareState] = useState<CubioShareSnapshot | null>(null);
  const [localMaps, setLocalMaps] = useState<GameMap[]>(() => getLocalMaps());
  const [mapSource, setMapSource] = useState<'my' | 'starter'>(() =>
    getLocalMaps().length > 0 ? 'my' : 'starter'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMapId, setSelectedMapId] = useState<string>(() => {
    const initial = getLocalMaps();
    return initial[0]?.id || DEFAULT_MAPS[0]?.id || '';
  });

  useEffect(() => {
    return subscribeCubioShare((snap) => setShareState(snap));
  }, []);

  useEffect(() => {
    const refreshLocal = () => {
      setLocalMaps(getLocalMaps());
    };
    window.addEventListener('cag_maps_updated', refreshLocal);
    window.addEventListener('storage', refreshLocal);
    return () => {
      window.removeEventListener('cag_maps_updated', refreshLocal);
      window.removeEventListener('storage', refreshLocal);
    };
  }, []);

  const poolMaps = useMemo(
    () => (mapSource === 'my' ? localMaps : DEFAULT_MAPS),
    [mapSource, localMaps]
  );

  const filteredMaps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return poolMaps;
    return poolMaps.filter(
      (m) =>
        (m.title || '').toLowerCase().includes(q) ||
        (m.theme || '').toLowerCase().includes(q) ||
        (m.difficulty || '').toLowerCase().includes(q)
    );
  }, [poolMaps, searchQuery]);

  const allAvailableMaps = useMemo(
    () => [...localMaps, ...DEFAULT_MAPS],
    [localMaps]
  );

  const selectedMap = useMemo(
    () =>
      allAvailableMaps.find((m) => m.id === selectedMapId) ||
      poolMaps[0] ||
      allAvailableMaps[0] ||
      null,
    [allAvailableMaps, poolMaps, selectedMapId]
  );

  useEffect(() => {
    if (!selectedMap && poolMaps[0]) {
      setSelectedMapId(poolMaps[0].id);
    }
  }, [selectedMap, poolMaps]);

  const receiveEnabled = shareState?.receiveEnabled ?? true;
  const connectionState = shareState?.connectionState ?? 'connecting';
  const peers = shareState?.peers ?? [];
  const outgoingByPeer = shareState?.outgoingByPeer ?? {};
  const receivedMaps = shareState?.receivedMaps ?? [];

  const isLocalMode = isLocalAccountMode();
  const sendBlockedByLocal = isLocalMode || Boolean(selectedMap?.localOnly);

  const handleToggleReceive = () => {
    sounds.playClick();
    setCubioShareReceiveEnabled(!receiveEnabled);
  };

  const handleSendToPeer = (peerId: string) => {
    if (!selectedMap || sendBlockedByLocal) return;
    sounds.playClick();
    sendMapViaCubioShare(peerId, selectedMap);
  };

  return (
    <FullScreenGlassShell
      title="CubioShare"
      subtitle="Send and receive maps with nearby players on your Wi-Fi network"
      icon={<Wifi className="w-5 h-5 text-[#b34d00] dark:text-[#ffae52]" />}
      onBack={onBack}
      backLabel="Home"
      maxWidthClass="max-w-5xl"
      headerRight={
        <button
          type="button"
          onClick={handleToggleReceive}
          className={`px-3.5 py-2 rounded-2xl text-xs flex items-center gap-1.5 ${
            receiveEnabled ? primaryBtnClass : secondaryBtnClass
          }`}
        >
          {receiveEnabled ? (
            <Wifi className="w-3.5 h-3.5" />
          ) : (
            <WifiOff className="w-3.5 h-3.5" />
          )}
          <span>{receiveEnabled ? 'Receiving: On' : 'Receiving: Off'}</span>
        </button>
      }
    >
      <div className="space-y-5 text-[#291002] dark:text-[#fff4e6]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Choose a Map to Send */}
          <section className={`lg:col-span-6 ${glassCardClass} p-4 sm:p-5 space-y-3.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-[#291002]/75 border border-white/65 dark:border-[#9e4708]/50 text-[#b34d00] dark:text-[#ffae52]">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black tracking-tight">
                    1. Pick a Map
                  </h2>
                  <p className="text-[11px] opacity-70">
                    Stored locally with zero cloud quota used
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-[#291002]/70 border border-white/60 dark:border-[#9e4708]/45">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setMapSource('my');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    mapSource === 'my'
                      ? primaryBtnClass
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  My Maps ({localMaps.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setMapSource('starter');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    mapSource === 'starter'
                      ? primaryBtnClass
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  Starter ({DEFAULT_MAPS.length})
                </button>
              </div>
            </div>

            {poolMaps.length > 3 && (
              <div className="relative flex items-center">
                <Search className="w-4 h-4 opacity-50 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search maps..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl backdrop-blur-xl bg-white/65 dark:bg-[#291002]/80 border border-white/75 dark:border-[#9e4708]/55 text-xs font-semibold placeholder:text-[#291002]/45 dark:placeholder:text-[#fff4e6]/45 outline-none focus:border-[#ff9429] transition"
                />
              </div>
            )}

            <div className="max-h-[400px] overflow-y-auto space-y-2 pr-1">
              {filteredMaps.length === 0 ? (
                <div className={`${glassRowClass} p-6 text-center space-y-2`}>
                  <p className="text-sm font-bold">
                    {mapSource === 'my' && localMaps.length === 0
                      ? 'No saved maps on this device yet.'
                      : 'No maps match that search.'}
                  </p>
                  {mapSource === 'my' && localMaps.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setMapSource('starter');
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs ${secondaryBtnClass}`}
                    >
                      Use a Starter Map
                    </button>
                  )}
                </div>
              ) : (
                filteredMaps.map((m) => {
                  const isSelected = selectedMap?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setSelectedMapId(m.id);
                      }}
                      className={`w-full p-2.5 rounded-2xl backdrop-blur-xl border text-left flex items-center gap-3 transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#ff9429]/30 dark:bg-[#cc5c00]/45 border-[#ff9429] dark:border-[#ffae52] shadow-sm'
                          : 'bg-white/50 hover:bg-white/70 dark:bg-[#291002]/65 dark:hover:bg-[#4d2004]/75 border-white/65 dark:border-[#9e4708]/45'
                      }`}
                    >
                      <div className="w-20 h-14 rounded-xl overflow-hidden shrink-0 border border-white/60 dark:border-[#9e4708]/40">
                        <MapThumbnail map={m} compact className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold truncate">
                          {m.title || 'Untitled Map'}
                        </div>
                        <div className="text-[11px] opacity-75 truncate mt-0.5">
                          {m.theme || 'Grassland'} · {m.difficulty || 'Normal'} ·{' '}
                          <span className="tabular-nums">{m.elements.length}</span> items
                        </div>
                      </div>
                      {isSelected && (
                        <div className={`w-7 h-7 rounded-xl ${primaryBtnClass} flex items-center justify-center shrink-0`}>
                          <Check className="w-4 h-4" />
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Right: Nearby Wi-Fi AirDrop Radar & Peers */}
          <section className={`lg:col-span-6 ${glassCardClass} p-4 sm:p-5 space-y-4`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-[#291002]/75 border border-white/65 dark:border-[#9e4708]/50 text-[#b34d00] dark:text-[#ffae52]">
                  <Radio className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black tracking-tight">
                    2. Tap a Nearby Player
                  </h2>
                  <p className="text-[11px] opacity-70">
                    {connectionState === 'connected'
                      ? 'Scanning your Wi-Fi network'
                      : connectionState === 'connecting'
                      ? 'Connecting to Wi-Fi relay...'
                      : 'Reconnecting to Wi-Fi relay...'}
                  </p>
                </div>
              </div>

              {selectedMap && (
                <div className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-[#291002]/75 border border-white/65 dark:border-[#9e4708]/50 text-[11px] font-bold max-w-[170px] truncate">
                  Ready: {selectedMap.title || 'Untitled Map'}
                </div>
              )}
            </div>

            {/* Glass Radar Header */}
            <div className={`${glassRowClass} p-4 flex items-center justify-between gap-3`}>
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-12 h-12 rounded-2xl backdrop-blur-xl bg-[#ffc285]/70 dark:bg-[#3b1803]/75 border border-[#ffaa55]/65 dark:border-[#9e4708]/50 flex items-center justify-center shrink-0">
                  <AvatarRenderer avatar={avatar} size={32} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black truncate">
                    {avatar.name || 'Player'}
                  </div>
                  <div className="text-[11px] opacity-75">
                    {receiveEnabled
                      ? 'Visible to other players on this Wi-Fi'
                      : 'Hidden from nearby players (Receiving Off)'}
                  </div>
                </div>
              </div>

              <div className="relative w-10 h-10 rounded-full backdrop-blur-xl bg-white/55 dark:bg-[#3b1803]/75 border border-white/70 dark:border-[#9e4708]/55 flex items-center justify-center shrink-0">
                <Wifi
                  className={`w-5 h-5 text-[#b34d00] dark:text-[#ffae52] ${
                    connectionState === 'connected' ? '' : 'opacity-45'
                  }`}
                />
              </div>
            </div>

            {sendBlockedByLocal && (
              <div className={`${glassRowClass} p-3.5 text-xs font-bold text-amber-950 dark:text-amber-100`}>
                Local Account Only · Local accounts cannot send maps to other players. Make your account public in Settings first.
              </div>
            )}

            {/* Nearby Players List */}
            <div className="space-y-2.5">
              {peers.length === 0 ? (
                <div className={`${glassRowClass} p-7 text-center space-y-2`}>
                  <Wifi className="w-7 h-7 mx-auto text-[#b34d00] dark:text-[#ffae52] opacity-75" />
                  <div className="text-sm font-bold">
                    No other players found on your Wi-Fi yet
                  </div>
                  <p className="text-xs opacity-75 max-w-sm mx-auto leading-relaxed">
                    Have another player open Cubio on the same Wi-Fi network with Receiving turned on, and they will appear right here.
                  </p>
                </div>
              ) : (
                peers.map((peer) => {
                  const transfer = outgoingByPeer[peer.peerId];
                  const isBusy =
                    transfer?.status === 'sending' || transfer?.status === 'ringing';
                  const isSameName =
                    peer.name.trim().toLowerCase() ===
                    (avatar.name || '').trim().toLowerCase();

                  return (
                    <div
                      key={peer.peerId}
                      className={`${glassRowClass} p-3.5 flex flex-wrap items-center justify-between gap-3`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-1.5 rounded-2xl backdrop-blur-xl bg-[#ffc285]/70 dark:bg-[#3b1803]/75 border border-[#ffaa55]/60 dark:border-[#9e4708]/50 shrink-0">
                          <AvatarRenderer avatar={peer.avatar} size={34} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-black truncate">{peer.name}</span>
                            {isOfficialCubioUser(peer.name) && <OfficialTag size="xs" />}
                            {isBtUser(peer.name) && <BtTag size="xs" />}
                            {isSameName && (
                              <span className="text-[11px] font-semibold opacity-70">
                                · Other device/tab
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] opacity-75 mt-0.5 flex items-center gap-1.5">
                            {!transfer && <span>Ready on same Wi-Fi</span>}
                            {transfer?.status === 'sending' && <span>Sending map...</span>}
                            {transfer?.status === 'ringing' && (
                              <span className="inline-flex items-center gap-1 font-semibold">
                                <Clock className="w-3 h-3" />
                                <span>Waiting for {peer.name} to accept...</span>
                              </span>
                            )}
                            {transfer?.status === 'accepted' && (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-800 dark:text-emerald-200">
                                <Check className="w-3 h-3" />
                                <span>Accepted &quot;{transfer.mapTitle}&quot;</span>
                              </span>
                            )}
                            {transfer?.status === 'declined' && (
                              <span className="inline-flex items-center gap-1 font-semibold opacity-80">
                                <X className="w-3 h-3" />
                                <span>Declined &quot;{transfer.mapTitle}&quot;</span>
                              </span>
                            )}
                            {transfer?.status === 'failed' && (
                              <span className="font-semibold text-rose-800 dark:text-rose-200">
                                {transfer.error || 'Transfer failed'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!selectedMap || sendBlockedByLocal || isBusy || connectionState !== 'connected'}
                        onClick={() => handleSendToPeer(peer.peerId)}
                        className={`px-4 py-2 rounded-xl ${primaryBtnClass} text-xs flex items-center gap-1.5 shrink-0`}
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{isBusy ? 'Waiting...' : 'Send Map'}</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Accepted Drops in This Session */}
        {receivedMaps.length > 0 && (
          <section className={`${glassCardClass} p-4 sm:p-5 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-black tracking-tight">
                  Received Maps
                </h2>
                <p className="text-[11px] opacity-70">
                  Saved directly to Your Maps on this device
                </p>
              </div>
              <span className="text-xs font-bold opacity-75 tabular-nums">
                {receivedMaps.length} received
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {receivedMaps.map((entry) => (
                <div
                  key={entry.transferId}
                  className={`${glassRowClass} p-3 flex items-center justify-between gap-3`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-16 h-12 rounded-xl overflow-hidden shrink-0 border border-white/60 dark:border-[#9e4708]/40">
                      <MapThumbnail map={entry.map} compact className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">
                        {entry.map.title || 'Untitled Map'}
                      </div>
                      <div className="text-[11px] opacity-75 truncate">
                        From {entry.fromName} · {entry.map.theme || 'Grassland'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onPlayMap(entry.map);
                      }}
                      className={`px-3 py-1.5 rounded-xl ${primaryBtnClass} text-xs flex items-center gap-1`}
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Play</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onEditMap(entry.map);
                      }}
                      className={`px-3 py-1.5 rounded-xl ${secondaryBtnClass} text-xs flex items-center gap-1`}
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </FullScreenGlassShell>
  );
};
