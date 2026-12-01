import React, { useEffect, useState } from 'react';
import { AlertTriangle, Home, Loader2, Radar, RotateCcw, Swords, Trophy, UserRoundSearch, Zap } from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { AvatarRenderer } from './AvatarRenderer';
import { BtTag } from './OfficialTag';
import { isBtUser } from '../services/cubioService';
import { isValidCubeSkinDataUrl } from '../services/avatarStyle';
import { AvatarConfig, GameMap } from '../types';
import { PartyData, getPartyPlayerId } from '../services/partyService';
import {
  MashupState,
  cancelOnLeaveIfSearching,
  getMashupState,
  startMashupSearch,
  subscribeMashup,
} from '../services/mashupService';
import { sounds } from '../services/sound';

export function useMashupState(): MashupState {
  const [s, setS] = useState<MashupState>(getMashupState());
  useEffect(() => subscribeMashup(setS), []);
  return s;
}

const panel =
  'rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15 p-5 sm:p-7 shadow-lg';

function formatTime(ms: number): string {
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const cs = Math.floor((total % 1000) / 10);
  return `${m > 0 ? `${m}:` : ''}${m > 0 && s < 10 ? '0' : ''}${s}.${cs < 10 ? '0' : ''}${cs}s`;
}

/** /mashups */
export const MashupsView: React.FC<{ avatar: AvatarConfig; onBack: () => void }> = ({ avatar, onBack }) => {
  const s = useMashupState();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, []);

  // Leaving this screen while still searching cancels the search. Once matched we keep going
  // (the app switches screens by itself when the race starts).
  useEffect(() => () => cancelOnLeaveIfSearching(), []);

  // Little "ding" the moment a match is found.
  const phase = s.phase;
  useEffect(() => {
    if (phase === 'connected') sounds.playCheckpoint();
  }, [phase]);

  const waited = s.searchStartedAt ? Math.floor((now - s.searchStartedAt) / 1000) : 0;

  return (
    <FullScreenGlassShell
      title="Cubio Mini Mashups"
      subtitle="Race a random player"
      badge="New"
      icon={<Zap className="w-5 h-5" />}
      onBack={onBack}
      backLabel="Home"
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {isValidCubeSkinDataUrl(avatar.customSkinImg) && (
          <div className="rounded-2xl backdrop-blur-2xl bg-amber-500/15 border border-amber-400/50 px-4 py-2.5 text-xs font-bold text-amber-950 dark:text-amber-100 flex items-center gap-2.5 shadow-sm">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
            <span>
              Custom cube skins are local only and will not show in Mashups multiplayer races. Your Cube Color is shown instead.
            </span>
          </div>
        )}
        {(s.phase === 'idle' || s.phase === 'error') && (
          <div className={panel + ' text-center space-y-4'}>
            <div className="mx-auto w-20 h-20 rounded-3xl bg-sky-500/90 text-white flex items-center justify-center shadow-lg">
              <Swords className="w-10 h-10" />
            </div>
            <h2 className="text-2xl font-black">Quick race, random rival</h2>
            <p className="text-sm font-semibold opacity-80 max-w-md mx-auto">
              We will find another player who is searching right now. When you are connected you race on a
              short map. After the race you can rematch, play someone new, or head back home.
            </p>
            {s.phase === 'error' && s.error && (
              <div className="text-sm font-black text-rose-600 dark:text-rose-300">{s.error}</div>
            )}
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                void startMashupSearch(avatar);
              }}
              className="px-8 py-3.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white text-base font-black shadow-lg inline-flex items-center gap-2 cursor-pointer"
            >
              <Zap className="w-5 h-5" /> {s.phase === 'error' ? 'Try again' : 'Find a match'}
            </button>
          </div>
        )}

        {s.phase === 'searching' && (
          <div className={panel + ' text-center space-y-5'}>
            <div className="relative mx-auto w-36 h-36 flex items-center justify-center">
              <span className="absolute inset-0 rounded-full bg-sky-500/25 animate-ping" />
              <span className="absolute inset-4 rounded-full bg-sky-500/30 animate-ping [animation-delay:350ms]" />
              <div className="relative w-20 h-20 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-xl">
                <Radar className="w-9 h-9 animate-pulse" />
              </div>
            </div>
            <div>
              <h2 className="text-2xl font-black">Looking for a player…</h2>
              <p className="text-sm font-bold opacity-70 mt-1">Searching for {waited}s</p>
            </div>
            {waited >= 25 && (
              <p className="text-xs font-semibold opacity-75 max-w-sm mx-auto">
                Nobody else is searching right now. Keep waiting, or send a friend to /mashups so you both
                search at the same time.
              </p>
            )}
            <button
              type="button"
              onClick={() => cancelOnLeaveIfSearching(true)}
              className="px-6 py-2.5 rounded-2xl bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/20 text-sm font-black cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {(s.phase === 'connected' || s.phase === 'launching' || s.phase === 'playing') && (
          <div className={panel + ' text-center space-y-5'}>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/60 text-emerald-700 dark:text-emerald-300 text-sm font-black animate-pulse">
              <span className="w-2 h-2 rounded-full bg-emerald-500" /> Connected
            </div>
            <div className="flex items-center justify-center gap-5 sm:gap-8">
              <div className="space-y-1.5">
                <AvatarRenderer avatar={avatar} size={64} hideSkin />
                <div className="text-sm font-black flex items-center justify-center gap-1 max-w-[10rem]">
                  <span className="truncate">{avatar.name || 'You'}</span>
                  {isBtUser(avatar.name) && <BtTag size="xs" />}
                </div>
              </div>
              <div className="text-3xl font-black text-sky-500">VS</div>
              <div className="space-y-1.5">
                {s.opponent?.avatar ? <AvatarRenderer avatar={s.opponent.avatar} size={64} hideSkin /> : null}
                <div className="text-sm font-black flex items-center justify-center gap-1 max-w-[10rem]">
                  <span className="truncate">{s.opponent?.name || 'Opponent'}</span>
                  {isBtUser(s.opponent?.name, s.opponent?.id) && <BtTag size="xs" />}
                </div>
              </div>
            </div>
            {s.map && (
              <p className="text-sm font-bold opacity-80">
                Map: <span className="font-black">{s.map.title}</span>
              </p>
            )}
            <p className="text-sm font-black flex items-center justify-center gap-2 opacity-80">
              <Loader2 className="w-4 h-4 animate-spin" /> Race starting…
            </p>
          </div>
        )}
      </div>
    </FullScreenGlassShell>
  );
};

/** Shown when a Mashup race ends. Replaces the normal victory screen. */
export const MashupResultsModal: React.FC<{
  map: GameMap;
  party: PartyData | null;
  mashup: MashupState;
  myClearTimeMs: number;
  onRematch: () => void;
  onNewOpponent: () => void;
  onMenu: () => void;
}> = ({ map, party, mashup, myClearTimeMs, onRematch, onNewOpponent, onMenu }) => {
  const myId = getPartyPlayerId();
  const results = party?.results;
  const iWon = results?.winnerId === myId;
  const oppName = mashup.opponent?.name || 'Opponent';
  const oppId = mashup.opponent?.id || '';
  const oppFinish = results?.playerFinishes?.[oppId]?.finishTime;
  const myFinish = results?.playerFinishes?.[myId]?.finishTime ?? myClearTimeMs;

  const rematchLabel = mashup.opponentLeft
    ? 'Opponent left'
    : mashup.rematch.me
      ? `Waiting for ${oppName}…`
      : mashup.rematch.them
        ? `Rematch (${oppName} wants one!)`
        : 'Rematch';

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/55">
      <div className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-white/85 dark:bg-slate-900/90 border border-white/85 dark:border-white/20 p-6 shadow-2xl text-center space-y-5">
        <div
          className={`mx-auto w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg text-white ${
            iWon ? 'bg-emerald-500' : 'bg-slate-500'
          }`}
        >
          <Trophy className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-3xl font-black">{iWon ? 'You won!' : `${results?.winnerName || oppName} won`}</h2>
          <p className="text-xs font-bold opacity-60 mt-1">{map.title}</p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm font-bold">
          <div className="rounded-2xl bg-white/60 dark:bg-white/10 p-3">
            <div className="text-[11px] uppercase opacity-60">You</div>
            <div className="text-lg font-black">{myFinish ? formatTime(myFinish) : '—'}</div>
          </div>
          <div className="rounded-2xl bg-white/60 dark:bg-white/10 p-3">
            <div className="text-[11px] uppercase opacity-60 inline-flex items-center justify-center gap-1 max-w-full">
              <span className="truncate">{oppName}</span>
              {isBtUser(oppName, oppId) && <BtTag size="xs" />}
            </div>
            <div className="text-lg font-black">{oppFinish ? formatTime(oppFinish) : 'Did not finish'}</div>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={onRematch}
            disabled={mashup.opponentLeft || mashup.rematch.me}
            className={`w-full px-5 py-3 rounded-2xl text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
              mashup.rematch.them && !mashup.rematch.me ? 'bg-emerald-500 hover:bg-emerald-400 animate-pulse' : 'bg-sky-500 hover:bg-sky-400'
            }`}
          >
            {mashup.rematch.me ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
            {rematchLabel}
          </button>
          <button
            type="button"
            onClick={onNewOpponent}
            className="w-full px-5 py-3 rounded-2xl bg-white/70 dark:bg-white/10 border border-white/70 dark:border-white/20 text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <UserRoundSearch className="w-4 h-4" /> Play someone new
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="w-full px-5 py-3 rounded-2xl bg-white/70 dark:bg-white/10 border border-white/70 dark:border-white/20 text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" /> Main menu
          </button>
        </div>
      </div>
    </div>
  );
};
