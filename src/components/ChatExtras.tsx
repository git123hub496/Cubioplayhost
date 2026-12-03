import React, { useEffect, useMemo, useState } from 'react';
import {
  Crown,
  Flame,
  Gamepad2,
  Heart,
  Loader2,
  Plus,
  Search,
  Send,
  Sparkles,
  Star,
  ThumbsUp,
  X,
} from 'lucide-react';
import { ChatMessage, GameMap } from '../types';
import { MapThumbnail } from './MapThumbnail';
import {
  fetchAllExploreMaps,
  fetchMapById,
  fetchUserMaps,
  getCurrentUsername,
  getMyCreatorId,
  isLocalAccountMode,
} from '../services/mapStorage';
import { toggleMessageReaction } from '../services/chatService';
import { sounds } from '../services/sound';

/* ------------------------------------------------------------ link detection */

const KNOWN_HOSTS = new Set(['cubioplay.com', 'www.cubioplay.com']);

/** Finds map ids in pasted links like https://cubioplay.com/play/CAG-ABC123 (max 2 per message). */
export function extractMapIds(text: string): string[] {
  const found: string[] = [];
  const re = /(?:https?:\/\/([^\s/]+))?\/(?:play|embed)\/([A-Za-z0-9_-]{4,40})/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text || '')) && found.length < 2) {
    const host = (m[1] || '').toLowerCase();
    const okHost = !host || KNOWN_HOSTS.has(host) || host === window.location.host.toLowerCase();
    if (okHost && !found.includes(m[2])) found.push(m[2]);
  }
  return found;
}

function openMap(mapId: string) {
  window.history.pushState(null, '', `/play/${encodeURIComponent(mapId)}`);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/* ------------------------------------------------------------ map preview card */

const mapCache = new Map<string, GameMap | null>();

export const MapPreviewCard: React.FC<{
  mapId: string;
  fallbackTitle?: string;
  fallbackAuthor?: string;
}> = ({ mapId, fallbackTitle, fallbackAuthor }) => {
  const [map, setMap] = useState<GameMap | null | undefined>(mapCache.get(mapId));

  useEffect(() => {
    if (mapCache.has(mapId)) {
      setMap(mapCache.get(mapId));
      return;
    }
    let cancelled = false;
    fetchMapById(mapId)
      .then((m) => {
        mapCache.set(mapId, m);
        if (!cancelled) setMap(m);
      })
      .catch(() => {
        if (!cancelled) setMap(null);
      });
    return () => {
      cancelled = true;
    };
  }, [mapId]);

  const title = map?.title || fallbackTitle || 'Cubio map';
  const author = map?.authorName || fallbackAuthor;

  return (
    <div className="mt-2 w-56 sm:w-64 rounded-2xl overflow-hidden backdrop-blur-xl border border-white/70 dark:border-white/20 bg-white/45 dark:bg-slate-900/45 shadow-lg">
      <div className="h-28 bg-slate-950/60 flex items-center justify-center overflow-hidden">
        {map === undefined ? (
          <Loader2 className="w-5 h-5 animate-spin text-white" />
        ) : map ? (
          <MapThumbnail map={map} className="w-full h-full" compact />
        ) : (
          <span className="text-[11px] font-bold text-white/75 px-3 text-center">Preview unavailable</span>
        )}
      </div>
      <div className="p-2.5 space-y-1.5">
        <div>
          <div className="text-xs font-black truncate">{title}</div>
          {author && <div className="text-[11px] font-semibold opacity-75 truncate">by {author}</div>}
        </div>
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            openMap(mapId);
          }}
          disabled={map === null}
          className="w-full px-3 py-1.5 rounded-xl backdrop-blur-md bg-emerald-500/90 hover:bg-emerald-400 disabled:opacity-50 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
        >
          <Gamepad2 className="w-3.5 h-3.5" /> Play
        </button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------ zero-emoji reactions */

interface ReactionOption {
  id: string;
  label: string;
  Icon: React.FC<{ className?: string }>;
}

const REACTION_OPTIONS: ReactionOption[] = [
  { id: 'like', label: 'Like', Icon: ThumbsUp },
  { id: 'love', label: 'Love', Icon: Heart },
  { id: 'star', label: 'Star', Icon: Star },
  { id: 'fire', label: 'Fire', Icon: Flame },
  { id: 'gg', label: 'GG', Icon: Sparkles },
  { id: 'crown', label: 'Crown', Icon: Crown },
];

const LEGACY_KEY_MAP: Record<string, string> = {
  '\u{1F44D}': 'like',
  '\u{2764}\u{FE0F}': 'love',
  '\u{2764}': 'love',
  '\u{1F602}': 'gg',
  '\u{1F62E}': 'star',
  '\u{1F389}': 'crown',
  '\u{1F525}': 'fire',
};

function resolveReactionMeta(key: string): ReactionOption {
  const mappedId = LEGACY_KEY_MAP[key] || key.toLowerCase();
  const found = REACTION_OPTIONS.find((r) => r.id === mappedId);
  if (found) return found;
  const cleanLabel = key.replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').trim() || 'Like';
  return { id: key, label: cleanLabel.slice(0, 12), Icon: ThumbsUp };
}

export const ReactionBar: React.FC<{ roomId: string; message: ChatMessage; myName: string }> = ({
  roomId,
  message,
  myName,
}) => {
  const [picking, setPicking] = useState(false);
  const mine = myName.trim().toLowerCase();
  const entries = Object.entries(message.reactions || {}).filter(([, who]) => who.length > 0);

  const toggle = (reactionKey: string) => {
    sounds.playClick();
    setPicking(false);
    void toggleMessageReaction(roomId, message, reactionKey, myName);
  };

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1">
      {entries.map(([key, who]) => {
        const meta = resolveReactionMeta(key);
        const Icon = meta.Icon;
        const reactedByMe = who.some((n) => n.trim().toLowerCase() === mine);
        return (
          <button
            key={key}
            type="button"
            onClick={() => toggle(key)}
            title={`${meta.label}: ${who.join(', ')}`}
            className={`px-2 py-0.5 rounded-full text-[11px] font-black border inline-flex items-center gap-1 cursor-pointer backdrop-blur-md transition ${
              reactedByMe
                ? 'bg-sky-500/35 border-sky-300/75 text-slate-950 dark:text-white'
                : 'bg-white/45 dark:bg-white/10 border-white/70 dark:border-white/20 hover:bg-white/65 dark:hover:bg-white/20'
            }`}
          >
            <Icon className="w-3 h-3" />
            <span>{meta.label}</span>
            <span className="opacity-80">{who.length}</span>
          </button>
        );
      })}
      <div className="relative">
        <button
          type="button"
          onClick={() => setPicking((p) => !p)}
          className="px-1.5 py-0.5 rounded-full text-[10px] font-bold opacity-70 hover:opacity-100 backdrop-blur-md bg-white/35 dark:bg-white/10 hover:bg-white/60 dark:hover:bg-white/20 border border-white/60 dark:border-white/15 inline-flex items-center gap-0.5 cursor-pointer transition"
          title="Add reaction"
        >
          <Plus className="w-3 h-3" />
          <span>React</span>
        </button>
        {picking && (
          <div className="absolute z-20 bottom-full mb-1.5 left-0 flex flex-wrap gap-1 p-1.5 rounded-2xl backdrop-blur-2xl bg-white/70 dark:bg-slate-900/65 border border-white/80 dark:border-white/20 shadow-xl min-w-[220px]">
            {REACTION_OPTIONS.map((opt) => {
              const Icon = opt.Icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggle(opt.id)}
                  className="px-2 py-1 rounded-xl backdrop-blur-md bg-white/60 hover:bg-sky-500 hover:text-white dark:bg-white/10 dark:hover:bg-sky-500 border border-white/70 dark:border-white/15 text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                >
                  <Icon className="w-3 h-3" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------ share-a-map picker */

export const ShareMapModal: React.FC<{
  onClose: () => void;
  onSend: (map: GameMap, caption: string) => Promise<void>;
}> = ({ onClose, onSend }) => {
  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const [myMaps, setMyMaps] = useState<GameMap[] | null>(null);
  const [allMaps, setAllMaps] = useState<GameMap[] | null>(null);
  const [search, setSearch] = useState('');
  const [caption, setCaption] = useState('Try my new map!');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const isLocal = isLocalAccountMode();
    fetchUserMaps(getCurrentUsername(), getMyCreatorId())
      .then((list) => {
        if (!cancelled) {
          setMyMaps(isLocal ? [] : list.filter((m) => m.verified && !m.localOnly));
        }
      })
      .catch(() => {
        if (!cancelled) setMyMaps([]);
      });
    fetchAllExploreMaps(false)
      .then((list) => {
        if (!cancelled) setAllMaps(list.filter((m) => m.verified && !m.localOnly));
      })
      .catch(() => {
        if (!cancelled) setAllMaps([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleMaps = useMemo(() => {
    const source = scope === 'mine' ? myMaps : allMaps;
    if (!source) return null;
    const q = search.trim().toLowerCase();
    if (!q) return source;
    return source.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        (m.authorName || '').toLowerCase().includes(q)
    );
  }, [scope, myMaps, allMaps, search]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/45">
      <div className="w-full max-w-lg rounded-3xl backdrop-blur-3xl bg-white/60 dark:bg-slate-900/55 border border-white/85 dark:border-white/20 p-5 shadow-2xl space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black">Share a map</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-2xl backdrop-blur-md bg-white/45 dark:bg-white/10 hover:bg-white/75 dark:hover:bg-white/20 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="text-[11px] font-black uppercase opacity-75 block mb-1">Your message</label>
          <input
            value={caption}
            onChange={(e) => setCaption(e.target.value.slice(0, 200))}
            placeholder="Try my new map!"
            className="w-full px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/75 dark:border-white/20 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-400/60"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex p-1 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/70 dark:border-white/15 shrink-0">
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`px-3 py-1 rounded-xl text-xs font-black cursor-pointer transition ${
                scope === 'mine' ? 'bg-sky-500 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
              }`}
            >
              My Maps
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1 rounded-xl text-xs font-black cursor-pointer transition ${
                scope === 'all' ? 'bg-sky-500 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
              }`}
            >
              All Maps
            </button>
          </div>
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 opacity-55" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search map..."
              className="w-full pl-8 pr-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/10 border border-white/75 dark:border-white/20 text-xs font-semibold outline-none"
            />
          </div>
        </div>

        <div className="max-h-[42vh] overflow-y-auto space-y-2 pr-1">
          {visibleMaps === null && <Loader2 className="w-5 h-5 animate-spin mx-auto my-4" />}
          {visibleMaps && visibleMaps.length === 0 && (
            <div className="text-xs font-bold opacity-75 p-2">
              {scope === 'mine'
                ? 'You have no published maps yet. Publish a map from the editor, switch to All Maps, or paste any map link directly in chat.'
                : 'No matching published maps found.'}
            </div>
          )}
          {visibleMaps?.map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={sendingId !== null}
              onClick={async () => {
                setSendingId(m.id);
                setError(null);
                try {
                  await onSend(m, caption.trim() || 'Try my new map!');
                  onClose();
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Could not send.');
                  setSendingId(null);
                }
              }}
              className="w-full flex items-center gap-3 p-2 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/20 border border-white/70 dark:border-white/15 text-left cursor-pointer disabled:opacity-60 transition"
            >
              <div className="w-20 h-12 rounded-xl overflow-hidden bg-slate-900/70 shrink-0">
                <MapThumbnail map={m} className="w-full h-full" compact />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black truncate">{m.title}</div>
                <div className="text-[11px] font-semibold opacity-75 font-mono truncate">
                  by {m.authorName || 'Unknown'} · {m.id}
                </div>
              </div>
              {sendingId === m.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 opacity-70" />}
            </button>
          ))}
        </div>
        {error && <div className="text-xs font-black text-rose-600 dark:text-rose-300">{error}</div>}
      </div>
    </div>
  );
};
