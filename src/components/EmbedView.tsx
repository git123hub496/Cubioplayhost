import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Gamepad2,
  Loader2,
  Play,
  RotateCcw,
  Search,
} from 'lucide-react';
import { GameCanvas } from './GameCanvas';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { MapThumbnail } from './MapThumbnail';
import { fetchAllExploreMaps, fetchMapById } from '../services/mapStorage';
import { DEFAULT_MAPS } from '../services/defaultMaps';
import { GlobalSeasonalBackdrop, getThemeBackgroundClass, useAppTheme } from '../services/appTheme';
import { sounds } from '../services/sound';
import { GameMap, AvatarConfig } from '../types';

const EMBED_AVATAR: AvatarConfig = {
  name: 'Guest',
  color: '#ffffff',
  eyeStyle: 'normal',
  hat: 'none',
  trail: 'none',
};

export function getEmbedMapCode(pathname: string = window.location.pathname): string | null {
  const m = pathname.match(/^\/embed\/([^/?#]+)\/?$/i);
  return m ? decodeURIComponent(m[1]).trim() : null;
}

/**
 * /embed/{map code}: a bare player for one published map, meant for <iframe>.
 * No sign-in needed. When the map is cleared it shows "{name} by {creator}",
 * then "Continue to cubioplay.com" and "Play again".
 */
export const EmbedView: React.FC<{ code: string }> = ({ code }) => {
  const theme = useAppTheme();
  const [map, setMap] = useState<GameMap | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const found = await fetchMapById(code);
        if (cancelled) return;
        // Only published (verified) maps may be embedded.
        if (found && found.verified) {
          setMap(found);
          setStatus('ready');
        } else {
          setStatus('unavailable');
        }
      } catch {
        if (!cancelled) setStatus('unavailable');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  const backdropShell = `fixed inset-0 flex items-center justify-center p-4 text-center ${getThemeBackgroundClass(
    theme.active
  )} text-slate-900 dark:text-white`;

  if (status === 'loading') {
    return (
      <div className={backdropShell}>
        <GlobalSeasonalBackdrop withParticles={false} fixed={true} />
        <div className="relative z-10 p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 shadow-2xl">
          <Loader2 className="w-8 h-8 animate-spin text-sky-600 dark:text-sky-300" />
        </div>
      </div>
    );
  }

  if (status === 'unavailable' || !map) {
    return (
      <div className={backdropShell}>
        <GlobalSeasonalBackdrop withParticles={false} fixed={true} />
        <div className="relative z-10 w-full max-w-sm rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 p-6 shadow-2xl space-y-3">
          <div className="text-lg font-black">Map not available</div>
          <p className="text-sm text-slate-700 dark:text-slate-200 font-semibold">
            This map could not be found, or it has not been published yet.
          </p>
          <a
            href="https://cubioplay.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl backdrop-blur-xl bg-sky-500/90 hover:bg-sky-400 text-white text-sm font-black shadow transition"
          >
            Go to cubioplay.com <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    );
  }

  const playUrl = `https://cubioplay.com/play/${encodeURIComponent(map.id)}`;

  if (!started) {
    return (
      <div className={backdropShell}>
        <GlobalSeasonalBackdrop withParticles={false} fixed={true} />
        <div className="relative z-10 w-full max-w-sm rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 p-6 shadow-2xl space-y-4">
          <div className="space-y-1">
            <div className="text-2xl font-black tracking-tight">{map.title}</div>
            <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
              by {map.authorName || 'Unknown'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setStarted(true);
            }}
            className="w-full px-6 py-3 rounded-2xl backdrop-blur-xl bg-emerald-500/90 hover:bg-emerald-400 border border-emerald-300/60 text-white font-black inline-flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
          >
            <Play className="w-5 h-5" /> Play
          </button>
          <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Powered by Cubio</div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black">
      <GameCanvas
        key={round}
        map={map}
        avatar={EMBED_AVATAR}
        onVictory={() => setFinished(true)}
        onExit={() => {
          setFinished(false);
          setRound((r) => r + 1);
        }}
      />
      {finished && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 text-center backdrop-blur-xl bg-slate-950/45 text-white">
          <div className="w-full max-w-sm rounded-3xl backdrop-blur-2xl bg-white/15 border border-white/30 p-6 shadow-2xl space-y-5">
            <div className="space-y-1">
              <div className="text-2xl font-black tracking-tight">
                {map.title} by {map.authorName || 'Unknown'}
              </div>
            </div>
            <div className="flex flex-col gap-2.5">
              <a
                href={playUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 rounded-2xl backdrop-blur-xl bg-sky-500/90 hover:bg-sky-400 border border-sky-300/60 text-white font-black inline-flex items-center justify-center gap-2 shadow-lg transition"
              >
                Continue to cubioplay.com <ExternalLink className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setFinished(false);
                  setRound((r) => r + 1);
                }}
                className="px-5 py-3 rounded-2xl backdrop-blur-xl bg-white/15 hover:bg-white/25 border border-white/35 text-white font-black inline-flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <RotateCcw className="w-4 h-4" /> Play again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * /embed (without a map code): Lets players choose or enter any published map
 * and copy its embed URL or ready-to-paste <iframe> HTML snippet.
 */
export const EmbedPortalView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [maps, setMaps] = useState<GameMap[]>(DEFAULT_MAPS);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMap, setSelectedMap] = useState<GameMap>(DEFAULT_MAPS[0]);
  const [customCode, setCustomCode] = useState(DEFAULT_MAPS[0].id);
  const [copiedType, setCopiedType] = useState<'url' | 'html' | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchAllExploreMaps(false)
      .then((list) => {
        if (cancelled) return;
        const verified = list.filter((m) => m.verified);
        const byId = new Map<string, GameMap>();
        DEFAULT_MAPS.forEach((m) => byId.set(m.id, m));
        verified.forEach((m) => byId.set(m.id, m));
        const merged = Array.from(byId.values());
        setMaps(merged);
        if (merged.length > 0) {
          setSelectedMap(merged[0]);
          setCustomCode(merged[0].id);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredMaps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return maps;
    return maps.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        (m.authorName || '').toLowerCase().includes(q)
    );
  }, [maps, searchQuery]);

  const activeId = (selectedMap?.id || customCode || DEFAULT_MAPS[0].id).trim();
  const embedUrl = `https://cubioplay.com/embed/${encodeURIComponent(activeId)}`;
  const iframeSnippet = `<iframe src="${embedUrl}" title="${(selectedMap?.title || 'Cubio Map').replace(/"/g, '&quot;')}" width="800" height="450" style="border:0;border-radius:16px;overflow:hidden;" allow="autoplay; fullscreen" allowfullscreen loading="lazy"></iframe>`;

  const handleCopy = async (text: string, type: 'url' | 'html') => {
    sounds.playClick();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 2000);
    } catch {}
  };

  const handleLookupCustomCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = customCode.trim();
    if (!raw) return;
    setLookupError(null);
    setLookingUp(true);
    try {
      const found = await fetchMapById(raw);
      if (found && found.verified) {
        setSelectedMap(found);
        setCustomCode(found.id);
      } else {
        setLookupError('Map not found or not published yet. Only verified maps can be embedded.');
      }
    } catch {
      setLookupError('Could not look up that map code.');
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <FullScreenGlassShell
      title="Embed a Map"
      subtitle="Generate an embed link or iframe snippet to put any published Cubio map on another website."
      icon={<Code2 className="w-5 h-5 text-sky-600 dark:text-sky-300" />}
      onBack={onBack}
      backLabel="Back to Home"
      maxWidthClass="max-w-5xl"
    >
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Left: Map Picker */}
        <div className="lg:col-span-2 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/75 dark:border-white/20 p-4 shadow-lg space-y-3">
          <form onSubmit={handleLookupCustomCode} className="flex gap-2">
            <input
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value)}
              placeholder="Map code (e.g. CAG-...)"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/20 text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-sky-400"
            />
            <button
              type="submit"
              disabled={lookingUp || !customCode.trim()}
              className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-black cursor-pointer disabled:opacity-50"
            >
              {lookingUp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Load'}
            </button>
          </form>
          {lookupError && (
            <div className="text-[11px] font-bold text-rose-600 dark:text-rose-300">{lookupError}</div>
          )}

          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 opacity-55" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search published maps..."
              className="w-full pl-9 pr-3 py-2 rounded-xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/20 text-xs font-semibold outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>

          <div className="max-h-[48vh] overflow-y-auto space-y-1.5 pr-1">
            {loading && <Loader2 className="w-5 h-5 animate-spin my-4 mx-auto" />}
            {filteredMaps.map((m) => {
              const isSelected = selectedMap?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setSelectedMap(m);
                    setCustomCode(m.id);
                    setLookupError(null);
                  }}
                  className={`w-full flex items-center gap-2.5 p-2 rounded-2xl border text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-sky-500/25 border-sky-400 shadow-sm'
                      : 'bg-white/45 dark:bg-white/5 hover:bg-white/75 dark:hover:bg-white/15 border-white/60 dark:border-white/15'
                  }`}
                >
                  <div className="w-16 h-10 rounded-xl overflow-hidden bg-slate-900/60 shrink-0">
                    <MapThumbnail map={m} className="w-full h-full" compact />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black truncate">{m.title}</div>
                    <div className="text-[10px] font-semibold opacity-75 truncate">
                      by {m.authorName || 'Unknown'} · {m.id}
                    </div>
                  </div>
                </button>
              );
            })}
            {!loading && filteredMaps.length === 0 && (
              <div className="text-xs font-bold opacity-65 text-center py-6">No matching published maps.</div>
            )}
          </div>
        </div>

        {/* Right: Embed Code & Preview */}
        <div className="lg:col-span-3 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/75 dark:border-white/20 p-5 shadow-lg space-y-4">
          {selectedMap && (
            <div className="flex items-center gap-3">
              <div className="w-24 h-14 rounded-2xl overflow-hidden bg-slate-900/60 shrink-0 border border-white/60 dark:border-white/20">
                <MapThumbnail map={selectedMap} className="w-full h-full" compact />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-base font-black truncate">{selectedMap.title}</div>
                <div className="text-xs font-bold opacity-75 truncate">
                  by {selectedMap.authorName || 'Unknown'} · {selectedMap.id}
                </div>
              </div>
              <a
                href={`/embed/${encodeURIComponent(activeId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black inline-flex items-center gap-1.5 shadow shrink-0"
              >
                <Gamepad2 className="w-4 h-4" />
                <span>Test Embed</span>
              </a>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[11px] font-black uppercase tracking-wider opacity-75 block">
              Embed URL
            </label>
            <div className="flex gap-2">
              <input
                readOnly
                value={embedUrl}
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/20 text-xs font-mono font-bold outline-none"
              />
              <button
                type="button"
                onClick={() => handleCopy(embedUrl, 'url')}
                className="px-4 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow"
              >
                {copiedType === 'url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedType === 'url' ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-black uppercase tracking-wider opacity-75 block">
              HTML Iframe Code
            </label>
            <textarea
              readOnly
              value={iframeSnippet}
              rows={3}
              className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/20 text-xs font-mono outline-none resize-none"
            />
            <button
              type="button"
              onClick={() => handleCopy(iframeSnippet, 'html')}
              className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow"
            >
              {copiedType === 'html' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedType === 'html' ? 'Iframe Copied' : 'Copy Iframe Code'}</span>
            </button>
          </div>

          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/5 border border-white/65 dark:border-white/15 text-xs font-semibold opacity-85">
            Only /embed/{activeId} routes can be placed inside an external iframe. All other Cubio pages automatically block framing.
          </div>
        </div>
      </div>
    </FullScreenGlassShell>
  );
};
