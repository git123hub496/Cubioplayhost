import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Play, RotateCcw } from 'lucide-react';
import { GameCanvas } from './GameCanvas';
import { fetchMapById } from '../services/mapStorage';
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

  const shell =
    'fixed inset-0 flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-4 text-center';

  if (status === 'loading') {
    return (
      <div className={shell}>
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (status === 'unavailable' || !map) {
    return (
      <div className={shell}>
        <div className="space-y-3 max-w-xs">
          <div className="text-lg font-black">Map not available</div>
          <p className="text-sm opacity-80 font-semibold">
            This map could not be found, or it has not been published yet.
          </p>
          <a
            href="https://cubioplay.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-black underline"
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
      <div className={shell}>
        <div className="space-y-4 max-w-sm">
          <div className="text-2xl font-black">{map.title}</div>
          <div className="text-sm font-bold opacity-80">by {map.authorName || 'Unknown'}</div>
          <button
            type="button"
            onClick={() => setStarted(true)}
            className="px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-black inline-flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-5 h-5" /> Play
          </button>
          <div className="text-[11px] font-semibold opacity-60">Powered by Cubio</div>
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
        <div className={`${shell} z-50 bg-slate-950/85 backdrop-blur-md`}>
          <div className="space-y-5 max-w-sm">
            <div>
              <div className="text-2xl font-black">{map.title}</div>
              <div className="text-sm font-bold opacity-80">by {map.authorName || 'Unknown'}</div>
            </div>
            <div className="flex flex-col gap-2">
              <a
                href={playUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-black inline-flex items-center justify-center gap-2"
              >
                Continue to cubioplay.com <ExternalLink className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => {
                  setFinished(false);
                  setRound((r) => r + 1);
                }}
                className="px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/30 font-black inline-flex items-center justify-center gap-2 cursor-pointer"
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
