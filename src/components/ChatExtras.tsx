import React, { useEffect, useState } from 'react';
import { Gamepad2, Loader2, Smile, X, Send } from 'lucide-react';
import { ChatMessage, GameMap } from '../types';
import { MapThumbnail } from './MapThumbnail';
import { fetchMapById, fetchUserMaps, getCurrentUsername, getMyCreatorId } from '../services/mapStorage';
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
  // Reuse the app's own router: it listens for popstate and opens /play/:id.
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
    <div className="mt-2 w-56 sm:w-64 rounded-2xl overflow-hidden border border-white/70 dark:border-white/20 bg-white/50 dark:bg-slate-900/40 shadow">
      <div className="h-28 bg-slate-900/70 flex items-center justify-center overflow-hidden">
        {map === undefined ? (
          <Loader2 className="w-5 h-5 animate-spin text-white" />
        ) : map ? (
          <MapThumbnail map={map} className="w-full h-full" compact />
        ) : (
          <span className="text-[11px] font-bold text-white/70 px-3 text-center">Preview unavailable</span>
        )}
      </div>
      <div className="p-2.5 space-y-1.5">
        <div>
          <div className="text-xs font-black truncate">{title}</div>
          {author && <div className="text-[11px] font-semibold opacity-70 truncate">by {author}</div>}
        </div>
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            openMap(mapId);
          }}
          disabled={map === null}
          className="w-full px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Gamepad2 className="w-3.5 h-3.5" /> Play
        </button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------ reactions */

const QUICK_EMOJI = ['👍', '❤️', '😂', '😮', '🎉', '🔥'];

export const ReactionBar: React.FC<{ roomId: string; message: ChatMessage; myName: string }> = ({
  roomId,
  message,
  myName,
}) => {
  const [picking, setPicking] = useState(false);
  const mine = myName.trim().toLowerCase();
  const entries = Object.entries(message.reactions || {}).filter(([, who]) => who.length > 0);

  const toggle = (emoji: string) => {
    sounds.playClick();
    setPicking(false);
    void toggleMessageReaction(roomId, message, emoji, myName);
  };

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1">
      {entries.map(([emoji, who]) => {
        const reactedByMe = who.some((n) => n.trim().toLowerCase() === mine);
        return (
          <button
            key={emoji}
            type="button"
            onClick={() => toggle(emoji)}
            title={who.join(', ')}
            className={`px-2 py-0.5 rounded-full text-[11px] font-black border cursor-pointer ${
              reactedByMe
                ? 'bg-sky-500/30 border-sky-400'
                : 'bg-white/50 dark:bg-white/10 border-white/70 dark:border-white/20'
            }`}
          >
            {emoji} {who.length}
          </button>
        );
      })}
      <div className="relative">
        <button
          type="button"
          onClick={() => setPicking((p) => !p)}
          className="p-1 rounded-full opacity-60 hover:opacity-100 hover:bg-white/40 dark:hover:bg-white/10 cursor-pointer"
          title="Add reaction"
        >
          <Smile className="w-3.5 h-3.5" />
        </button>
        {picking && (
          <div className="absolute z-20 bottom-full mb-1 left-0 flex gap-1 p-1.5 rounded-2xl bg-white dark:bg-slate-800 border border-white/80 dark:border-white/20 shadow-xl">
            {QUICK_EMOJI.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => toggle(e)}
                className="text-base hover:scale-125 transition cursor-pointer"
              >
                {e}
              </button>
            ))}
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
  const [maps, setMaps] = useState<GameMap[] | null>(null);
  const [caption, setCaption] = useState('Try my new map!');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchUserMaps(getCurrentUsername(), getMyCreatorId())
      .then((list) => {
        if (!cancelled) setMaps(list.filter((m) => m.verified));
      })
      .catch(() => {
        if (!cancelled) setMaps([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/45">
      <div className="w-full max-w-lg rounded-3xl backdrop-blur-3xl bg-white/80 dark:bg-slate-900/85 border border-white/85 dark:border-white/20 p-5 shadow-2xl space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black">Share a map</h2>
          <button type="button" onClick={onClose} className="p-2 rounded-2xl bg-white/40 dark:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="text-[11px] font-black uppercase opacity-75 block mb-1">Your message</label>
          <input
            value={caption}
            onChange={(e) => setCaption(e.target.value.slice(0, 200))}
            placeholder="Try my new map!"
            className="w-full px-3.5 py-2 rounded-2xl bg-white/70 dark:bg-white/10 border border-white/75 dark:border-white/20 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-400/60"
          />
        </div>

        <div className="max-h-[45vh] overflow-y-auto space-y-2">
          {maps === null && <Loader2 className="w-5 h-5 animate-spin" />}
          {maps && maps.length === 0 && (
            <div className="text-xs font-bold opacity-70">
              You have no published maps yet. Publish a map from the editor, then share it here. You can also
              paste any map link into the chat and it will show a preview.
            </div>
          )}
          {maps?.map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={sendingId !== null}
              onClick={async () => {
                setSendingId(m.id);
                setError(null);
                try {
                  await onSend(m, caption.trim());
                  onClose();
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Could not send.');
                  setSendingId(null);
                }
              }}
              className="w-full flex items-center gap-3 p-2 rounded-2xl bg-white/60 dark:bg-white/5 hover:bg-white/90 dark:hover:bg-white/10 border border-white/70 dark:border-white/15 text-left cursor-pointer disabled:opacity-60"
            >
              <div className="w-20 h-12 rounded-xl overflow-hidden bg-slate-900/70 shrink-0">
                <MapThumbnail map={m} className="w-full h-full" compact />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black truncate">{m.title}</div>
                <div className="text-[11px] font-semibold opacity-70 font-mono truncate">{m.id}</div>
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
