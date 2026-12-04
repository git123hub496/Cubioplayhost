import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Gamepad2,
  Map as MapIcon,
  Mic,
  MicOff,
  RotateCcw,
  ArrowUp,
  Search,
  Send,
  X,
  LogOut,
  Users,
  Check,
} from 'lucide-react';
import { AvatarConfig, GameMap, GameWorld } from '../types';
import {
  PartyData,
  formatRoomCode,
  getPartyPlayerId,
  leaveParty,
  sendControllerInput,
  setPartyDeviceRole,
  subscribeRoomVoice,
  suggestPartyMap,
  toggleRoomVoice,
  RoomVoiceState,
} from '../services/partyService';
import { getLocalMaps, fetchAllExploreMaps } from '../services/mapStorage';
import { getLocalWorlds, fetchAllExploreWorlds } from '../services/worldStorage';
import { AvatarRenderer } from './AvatarRenderer';
import { sounds } from '../services/sound';

interface RoomPhoneControllerViewProps {
  party: PartyData;
  avatar: AvatarConfig;
  onOpenLobby: () => void;
  onLeave: () => void;
}

const MODE_LABELS: Record<string, string> = {
  free: 'Hangout',
  coop: 'Co-op',
  race: 'Race',
};

export const RoomPhoneControllerView: React.FC<RoomPhoneControllerViewProps> = ({
  party,
  avatar,
  onOpenLobby,
  onLeave,
}) => {
  const myId = getPartyPlayerId();
  const [voiceState, setVoiceState] = useState<RoomVoiceState>({
    enabled: false,
    muted: true,
    error: null,
    activePeerIds: [],
  });

  // Touch joystick & buttons state
  const joyRingRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const touchAxisRef = useRef({ dx: 0, dy: 0 });
  const touchJumpRef = useRef(false);
  const touchResetRef = useRef(false);
  const [jumpActive, setJumpActive] = useState(false);
  const [resetActive, setResetActive] = useState(false);

  // Physical Gamepad indicator
  const [gamepadConnectedName, setGamepadConnectedName] = useState<string | null>(null);

  // Maps for suggestions drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [catalogMaps, setCatalogMaps] = useState<GameMap[]>([]);
  const [catalogWorlds, setCatalogWorlds] = useState<GameWorld[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestedFeedback, setSuggestedFeedback] = useState<string | null>(null);

  useEffect(() => {
    return subscribeRoomVoice(setVoiceState);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    let cancelled = false;
    void (async () => {
      const [exploreMaps, exploreWorlds] = await Promise.all([
        fetchAllExploreMaps().catch(() => [] as GameMap[]),
        fetchAllExploreWorlds().catch(() => [] as GameWorld[]),
      ]);
      const localMaps = getLocalMaps();
      const localWorlds = getLocalWorlds();
      if (cancelled) return;
      const seenMaps = new Set<string>();
      const mergedMaps: GameMap[] = [];
      for (const m of [...localMaps, ...exploreMaps]) {
        if (!seenMaps.has(m.id)) {
          seenMaps.add(m.id);
          mergedMaps.push(m);
        }
      }
      const seenWorlds = new Set<string>();
      const mergedWorlds: GameWorld[] = [];
      for (const w of [...localWorlds, ...exploreWorlds]) {
        if (!seenWorlds.has(w.id)) {
          seenWorlds.add(w.id);
          mergedWorlds.push(w);
        }
      }
      setCatalogMaps(mergedMaps);
      setCatalogWorlds(mergedWorlds);
    })();
    return () => {
      cancelled = true;
    };
  }, [drawerOpen]);

  // Combined touch + physical gamepad polling loop (~30Hz)
  useEffect(() => {
    const sendLatest = () => {
      let gpDx = 0;
      let gpDy = 0;
      let gpJump = false;
      let gpReset = false;
      let activePadLabel: string | null = null;

      if (typeof navigator !== 'undefined' && navigator.getGamepads) {
        const pads = navigator.getGamepads();
        for (const pad of pads) {
          if (!pad || !pad.connected) continue;
          activePadLabel = pad.id || 'Controller Connected';
          const ax0 = pad.axes[0] || 0;
          const ax1 = pad.axes[1] || 0;
          if (Math.abs(ax0) > 0.16) gpDx = Math.max(-1, Math.min(1, ax0));
          if (Math.abs(ax1) > 0.16) gpDy = Math.max(-1, Math.min(1, ax1));
          if (pad.buttons[14]?.pressed) gpDx = -1;
          if (pad.buttons[15]?.pressed) gpDx = 1;
          if (pad.buttons[12]?.pressed) gpDy = -1;
          if (pad.buttons[13]?.pressed) gpDy = 1;
          gpJump = Boolean(pad.buttons[0]?.pressed || pad.buttons[1]?.pressed);
          gpReset = Boolean(pad.buttons[2]?.pressed || pad.buttons[3]?.pressed);
          break;
        }
      }

      setGamepadConnectedName((prev) => (prev === activePadLabel ? prev : activePadLabel));

      const finalDx = Math.abs(touchAxisRef.current.dx) > 0.1 ? touchAxisRef.current.dx : gpDx;
      const finalDy = Math.abs(touchAxisRef.current.dy) > 0.1 ? touchAxisRef.current.dy : gpDy;
      const finalJump = touchJumpRef.current || gpJump || finalDy <= -0.58;
      const finalReset = touchResetRef.current || gpReset;

      sendControllerInput(party.id, {
        dx: Number(finalDx.toFixed(3)),
        dy: Number(finalDy.toFixed(3)),
        jump: finalJump,
        reset: finalReset,
        updatedAt: Date.now(),
      });
    };

    const interval = window.setInterval(sendLatest, 33);
    return () => {
      window.clearInterval(interval);
      sendControllerInput(party.id, {
        dx: 0,
        dy: 0,
        jump: false,
        reset: false,
        updatedAt: Date.now(),
      });
    };
  }, [party.id]);

  const updateJoystickFromPointer = (clientX: number, clientY: number) => {
    const ring = joyRingRef.current;
    if (!ring) return;
    const rect = ring.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(24, rect.width / 2 - 22);
    const rawX = clientX - cx;
    const rawY = clientY - cy;
    const dist = Math.hypot(rawX, rawY);
    const clampedDist = Math.min(maxR, dist);
    const angle = Math.atan2(rawY, rawX);
    const kx = dist > 0.5 ? Math.cos(angle) * clampedDist : 0;
    const ky = dist > 0.5 ? Math.sin(angle) * clampedDist : 0;
    setJoyKnob({ x: kx, y: ky });
    touchAxisRef.current = {
      dx: kx / maxR,
      dy: ky / maxR,
    };
  };

  const resetJoystick = () => {
    joyPointerIdRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    touchAxisRef.current = { dx: 0, dy: 0 };
  };

  const peerSuggestedEntries = useMemo(() => {
    const outMaps: Array<{ owner: string; map: GameMap }> = [];
    if (party.peerMaps) {
      for (const bucket of Object.values(party.peerMaps)) {
        for (const m of bucket.maps || []) {
          outMaps.push({ owner: bucket.ownerName, map: m });
        }
      }
    }
    return outMaps;
  }, [party.peerMaps]);

  const filteredMaps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = catalogMaps;
    if (!q) return list.slice(0, 40);
    return list
      .filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          (m.authorName || '').toLowerCase().includes(q) ||
          (m.theme || '').toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [catalogMaps, searchQuery]);

  const handleSuggestMap = async (mapItem: GameMap) => {
    sounds.playClick();
    await suggestPartyMap(party.id, mapItem);
    setSuggestedFeedback(`Suggested "${mapItem.title}" to Room Host`);
    window.setTimeout(() => setSuggestedFeedback(null), 2600);
  };

  const handleSuggestWorld = async (worldItem: GameWorld) => {
    sounds.playClick();
    await suggestPartyMap(party.id, undefined, worldItem, 0);
    setSuggestedFeedback(`Suggested world "${worldItem.title}"`);
    window.setTimeout(() => setSuggestedFeedback(null), 2600);
  };

  const formattedCode = formatRoomCode(party.id);
  const myFinish = party.results?.playerFinishes?.[myId];
  const sortedFinishes = Object.values(party.results?.playerFinishes || {}).sort((a, b) => a.rank - b.rank);
  const winnerFinish = sortedFinishes[0];
  const totalPlayers = Object.keys(party.players || {}).length;
  const voiceActive = voiceState.enabled && !voiceState.muted;

  return (
    <div className="fixed inset-0 z-50 flex flex-col select-none overflow-hidden bg-gradient-to-br from-slate-900/90 via-indigo-950/85 to-slate-950/95 backdrop-blur-2xl text-white">
      {/* Top Blurred Glass Status Bar */}
      <header className="px-3 sm:px-5 py-2.5 backdrop-blur-2xl bg-white/[0.08] border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/25 flex items-center justify-center shrink-0">
            <AvatarRenderer avatar={avatar} size={26} />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-black truncate">{avatar.name || 'Player'}</div>
            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-300">
              <span className="font-mono tracking-wider text-sky-200">Room {formattedCode}</span>
              <span className="px-1.5 py-0.5 rounded-md bg-white/10 border border-white/15">
                {MODE_LABELS[party.gameMode] || party.gameMode}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              void toggleRoomVoice(party.id);
            }}
            className={`min-h-[44px] px-3 rounded-2xl backdrop-blur-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              voiceActive
                ? 'bg-emerald-500/25 border-emerald-300/60 text-emerald-100'
                : 'bg-white/10 hover:bg-white/20 border-white/20 text-slate-200'
            }`}
            title={voiceState.error || (voiceActive ? 'Mute Voice' : 'Turn On Room Voice')}
          >
            {voiceActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span className="hidden sm:inline">{voiceActive ? 'Voice On' : 'Voice'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setDrawerOpen(true);
            }}
            className="min-h-[44px] px-3 rounded-2xl backdrop-blur-xl bg-indigo-500/30 hover:bg-indigo-500/45 border border-indigo-300/45 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <MapIcon className="w-4 h-4" />
            <span>Maps for suggestions</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onOpenLobby();
            }}
            className="min-h-[44px] px-3 rounded-2xl backdrop-blur-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            title="Room Lobby & Role"
          >
            <Users className="w-4 h-4" />
            <span className="hidden md:inline">Lobby</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              leaveParty(party.id);
              onLeave();
            }}
            className="min-h-[44px] px-3 rounded-2xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/40 text-rose-100 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            title="Leave Room"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Center Info Strip */}
      <div className="px-4 pt-2.5 flex flex-wrap items-center justify-center gap-2">
        <div className="px-3.5 py-1.5 rounded-2xl backdrop-blur-xl bg-white/[0.08] border border-white/15 text-[11px] font-bold text-slate-200 flex items-center gap-2">
          <Gamepad2 className="w-3.5 h-3.5 text-sky-300" />
          <span>
            {gamepadConnectedName
              ? `Controller connected: ${gamepadConnectedName.slice(0, 28)}`
              : 'Controllers work too! Connect Bluetooth/USB gamepad or use touch'}
          </span>
        </div>

        <div className="px-3.5 py-1.5 rounded-2xl backdrop-blur-xl bg-white/[0.08] border border-white/15 text-[11px] font-bold text-slate-200">
          Map: <span className="text-white">{party.mapData?.title || 'Untitled Map'}</span>
        </div>

        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            void setPartyDeviceRole(party.id, 'laptop_independent');
          }}
          className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/[0.08] hover:bg-white/15 border border-white/20 text-[11px] font-bold text-sky-200 transition cursor-pointer"
        >
          Switch to Independent Screen
        </button>
      </div>

      {(voiceState.error || suggestedFeedback || myFinish || party.results?.winnerId) && (
        <div className="px-4 pt-2 flex flex-col items-center gap-2">
          {voiceState.error && (
            <div className="px-3.5 py-1.5 rounded-2xl backdrop-blur-xl bg-rose-500/20 border border-rose-300/40 text-xs font-semibold text-rose-100">
              {voiceState.error}
            </div>
          )}
          {suggestedFeedback && (
            <div className="px-3.5 py-1.5 rounded-2xl backdrop-blur-xl bg-emerald-500/25 border border-emerald-300/50 text-xs font-bold text-emerald-100 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{suggestedFeedback}</span>
            </div>
          )}
          {(myFinish || party.results?.winnerId) && !suggestedFeedback && (
            <div className="w-full max-w-md px-4 py-2.5 rounded-3xl backdrop-blur-2xl bg-white/[0.12] border border-white/25 shadow-xl flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-amber-200">
                  {myFinish
                    ? `Goal Reached - Rank #${myFinish.rank}`
                    : party.gameMode === 'race' && winnerFinish
                    ? `${winnerFinish.name} Finished First`
                    : 'Level Progress'}
                </span>
                {myFinish ? (
                  <span className="text-xs font-mono font-bold text-white">
                    {(myFinish.finishTime / 1000).toFixed(2)}s
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-sky-200">Reach the goal to finish</span>
                )}
              </div>
              {sortedFinishes.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {sortedFinishes.slice(0, 4).map((entry) => (
                    <span
                      key={entry.id}
                      className={`px-2 py-0.5 rounded-xl text-[10px] font-bold backdrop-blur-md border ${
                        entry.id === myId
                          ? 'bg-emerald-500/30 border-emerald-300/50 text-emerald-100'
                          : 'bg-white/10 border-white/15 text-slate-200'
                      }`}
                    >
                      #{entry.rank} {entry.name} ({(entry.finishTime / 1000).toFixed(2)}s)
                    </span>
                  ))}
                </div>
              )}
              {myFinish && sortedFinishes.length < totalPlayers && (
                <div className="text-[10px] font-semibold text-slate-300">
                  Waiting for remaining players ({sortedFinishes.length}/{totalPlayers})...
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Analog Controller Surface */}
      <main className="flex-1 flex items-center justify-between px-5 sm:px-10 py-4 gap-4 touch-none">
        {/* Left Analog Touch Joystick */}
        <div className="flex flex-col items-center gap-2">
          <div
            ref={joyRingRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              joyPointerIdRef.current = e.pointerId;
              updateJoystickFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joyPointerIdRef.current !== e.pointerId) return;
              updateJoystickFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (joyPointerIdRef.current === e.pointerId) {
                resetJoystick();
              }
            }}
            onPointerCancel={() => resetJoystick()}
            className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-full backdrop-blur-2xl bg-white/[0.1] border-2 border-white/30 shadow-2xl flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
          >
            <div className="absolute inset-4 rounded-full border border-white/15 pointer-events-none" />
            <div
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-full backdrop-blur-xl bg-white/35 border-2 border-white/80 shadow-xl pointer-events-none transition-transform duration-75"
              style={{
                transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              }}
            />
          </div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-300">
            Joystick
          </span>
        </div>

        {/* Right Action Buttons (Jump & Reset) */}
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              touchResetRef.current = true;
              setResetActive(true);
            }}
            onPointerUp={() => {
              touchResetRef.current = false;
              setResetActive(false);
            }}
            onPointerCancel={() => {
              touchResetRef.current = false;
              setResetActive(false);
            }}
            className={`min-w-[84px] min-h-[72px] px-5 py-4 rounded-3xl backdrop-blur-2xl border-2 font-black text-xs uppercase tracking-wider flex flex-col items-center justify-center gap-1.5 shadow-xl transition touch-none cursor-pointer ${
              resetActive
                ? 'bg-amber-400/40 border-amber-200 scale-95 text-white'
                : 'bg-white/[0.12] border-white/30 text-slate-100 hover:bg-white/20'
            }`}
          >
            <RotateCcw className="w-5 h-5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              touchJumpRef.current = true;
              setJumpActive(true);
            }}
            onPointerUp={() => {
              touchJumpRef.current = false;
              setJumpActive(false);
            }}
            onPointerCancel={() => {
              touchJumpRef.current = false;
              setJumpActive(false);
            }}
            className={`min-w-[116px] min-h-[116px] sm:min-w-[132px] sm:min-h-[132px] rounded-full backdrop-blur-2xl border-2 font-black text-sm uppercase tracking-wider flex flex-col items-center justify-center gap-1.5 shadow-2xl transition touch-none cursor-pointer ${
              jumpActive
                ? 'bg-emerald-400/50 border-emerald-200 scale-95 text-white'
                : 'bg-indigo-500/35 border-indigo-200/60 text-white hover:bg-indigo-500/50'
            }`}
          >
            <ArrowUp className="w-7 h-7" />
            <span>Jump</span>
          </button>
        </div>
      </main>

      {/* Slide-over Drawer: Maps for suggestions */}
      {drawerOpen && (
        <div className="fixed inset-0 z-60 flex justify-end bg-slate-950/45 backdrop-blur-md">
          <div className="w-full max-w-md h-full backdrop-blur-2xl bg-slate-900/75 border-l border-white/20 p-4 sm:p-5 flex flex-col gap-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-white">Maps for Suggestions</h3>
                <p className="text-[11px] text-slate-300">
                  Pick a map or world to suggest to the TV / Room Host.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-w-[44px] min-h-[44px] rounded-2xl backdrop-blur-xl bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search maps by title or author..."
                className="w-full pl-9 pr-3 py-2.5 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/25 text-xs text-white placeholder-slate-400 outline-none focus:border-sky-400"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {catalogWorlds.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                    Worlds
                  </div>
                  {catalogWorlds.map((w) => (
                    <div
                      key={w.id}
                      className="p-3 rounded-2xl backdrop-blur-xl bg-white/[0.08] border border-white/15 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{w.title}</div>
                        <div className="text-[10px] text-slate-300">
                          {w.levels.length} stages · by {w.authorName || 'Builder'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleSuggestWorld(w)}
                        className="min-h-[38px] px-3 rounded-xl backdrop-blur-xl bg-indigo-500/40 hover:bg-indigo-500/60 border border-indigo-300/40 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Suggest</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {peerSuggestedEntries.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                    Room Shared Maps
                  </div>
                  {peerSuggestedEntries.map(({ owner, map }) => (
                    <div
                      key={`${owner}-${map.id}`}
                      className="p-3 rounded-2xl backdrop-blur-xl bg-white/[0.08] border border-white/15 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{map.title}</div>
                        <div className="text-[10px] text-slate-300">Shared by {owner}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleSuggestMap(map)}
                        className="min-h-[38px] px-3 rounded-xl backdrop-blur-xl bg-emerald-500/35 hover:bg-emerald-500/55 border border-emerald-300/40 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Suggest</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-300">
                  Maps
                </div>
                {filteredMaps.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-2xl backdrop-blur-xl bg-white/[0.08] border border-white/15 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{m.title}</div>
                      <div className="text-[10px] text-slate-300">
                        by {m.authorName || 'Player'} · {m.theme || 'classic'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSuggestMap(m)}
                      className="min-h-[38px] px-3 rounded-xl backdrop-blur-xl bg-indigo-500/40 hover:bg-indigo-500/60 border border-indigo-300/40 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Suggest</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
