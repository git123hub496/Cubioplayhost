import React, { useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  Gamepad2,
  Layers,
  Maximize2,
  Minus,
  Terminal,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AppView } from '../types';
import {
  DevGameplayTelemetry,
  getDevGameplayTelemetry,
  setDevOverlayOpen,
  useDevOverlayOpen,
} from '../services/devStatsService';
import { useFpsCap, useGameplayScale, useLowRamMode } from '../services/fpsService';
import { getPaperCacheStats } from '../services/paperStyleRenderer';
import {
  getCurrentUsername,
  isLocalAccountMode,
  isOnlineNow,
} from '../services/mapStorage';

interface PerfSnapshot {
  fps: number;
  minFps: number;
  avgFps: number;
  frameMs: number;
  history: number[];
  viewportW: number;
  viewportH: number;
  dpr: number;
  online: boolean;
  heapUsedMb: number | null;
  heapLimitMb: number | null;
  storageKb: number;
  cores: number | null;
  deviceMemGb: number | null;
  gamepadCount: number;
  paperStamps: number;
  paperMaxStamps: number;
  paperCacheMb: number;
  paperPets: number;
  gameplay: DevGameplayTelemetry | null;
}

function measureLocalStorageKb(): number {
  try {
    let bytes = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const v = localStorage.getItem(k) || '';
      bytes += (k.length + v.length) * 2;
    }
    return Math.round((bytes / 1024) * 10) / 10;
  } catch {
    return 0;
  }
}

function getMemoryStats(): { usedMb: number | null; limitMb: number | null } {
  try {
    const perf = performance as Performance & {
      memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
    };
    if (perf.memory) {
      return {
        usedMb: Math.round((perf.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10,
        limitMb: Math.round(perf.memory.jsHeapSizeLimit / (1024 * 1024)),
      };
    }
  } catch {}
  return { usedMb: null, limitMb: null };
}

function getConnectedGamepadCount(): number {
  try {
    if (typeof navigator.getGamepads !== 'function') return 0;
    const pads = navigator.getGamepads();
    let count = 0;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]?.connected) count++;
    }
    return count;
  } catch {
    return 0;
  }
}

function formatRunMs(ms: number): string {
  const sec = Math.max(0, ms) / 1000;
  return `${sec.toFixed(2)}s`;
}

export const DevOverlay: React.FC<{ currentView: AppView }> = ({ currentView }) => {
  const isOpen = useDevOverlayOpen();
  const [minimized, setMinimized] = useState(false);
  const fpsCap = useFpsCap();
  const gameplayScale = useGameplayScale();
  const lowRam = useLowRamMode();

  const [snap, setSnap] = useState<PerfSnapshot>(() => {
    const mem = getMemoryStats();
    const nav = navigator as Navigator & { deviceMemory?: number };
    const paper = getPaperCacheStats();
    return {
      fps: 60,
      minFps: 60,
      avgFps: 60,
      frameMs: 16.7,
      history: [],
      viewportW: typeof window !== 'undefined' ? window.innerWidth : 0,
      viewportH: typeof window !== 'undefined' ? window.innerHeight : 0,
      dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      online: isOnlineNow(),
      heapUsedMb: mem.usedMb,
      heapLimitMb: mem.limitMb,
      storageKb: measureLocalStorageKb(),
      cores: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null,
      deviceMemGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
      gamepadCount: getConnectedGamepadCount(),
      paperStamps: paper.stampCount,
      paperMaxStamps: paper.maxStamps,
      paperCacheMb: Math.round(((paper.stampPixels * 4) / (1024 * 1024)) * 10) / 10,
      paperPets: paper.petSpriteCount,
      gameplay: getDevGameplayTelemetry(),
    };
  });

  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    let rafId = 0;
    let lastFrameTs = performance.now();
    let sampleWindowStart = lastFrameTs;
    let framesInWindow = 0;
    let minFpsWindow = 999;
    const recentFrameTimes: number[] = [];
    const recentFpsSamples: number[] = [];

    const tick = (now: number) => {
      if (!active) return;
      const dtMs = now - lastFrameTs;
      lastFrameTs = now;

      if (dtMs > 0.5 && dtMs < 500) {
        recentFrameTimes.push(dtMs);
        if (recentFrameTimes.length > 36) recentFrameTimes.shift();
        const instFps = 1000 / dtMs;
        if (instFps < minFpsWindow) minFpsWindow = instFps;
      }

      framesInWindow += 1;
      const windowElapsed = now - sampleWindowStart;
      if (windowElapsed >= 250) {
        const currentFps = Math.round((framesInWindow * 1000) / windowElapsed);
        recentFpsSamples.push(currentFps);
        if (recentFpsSamples.length > 20) recentFpsSamples.shift();

        const avgFps = Math.round(
          recentFpsSamples.reduce((sum, v) => sum + v, 0) / Math.max(1, recentFpsSamples.length)
        );
        const avgFrameMs =
          recentFrameTimes.length > 0
            ? recentFrameTimes.reduce((sum, v) => sum + v, 0) / recentFrameTimes.length
            : windowElapsed / Math.max(1, framesInWindow);

        const mem = getMemoryStats();
        const nav = navigator as Navigator & { deviceMemory?: number };
        const paper = getPaperCacheStats();

        setSnap({
          fps: currentFps,
          minFps: minFpsWindow > 500 ? currentFps : Math.max(1, Math.round(minFpsWindow)),
          avgFps,
          frameMs: Math.round(avgFrameMs * 10) / 10,
          history: [...recentFrameTimes],
          viewportW: window.innerWidth,
          viewportH: window.innerHeight,
          dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100,
          online: isOnlineNow(),
          heapUsedMb: mem.usedMb,
          heapLimitMb: mem.limitMb,
          storageKb: measureLocalStorageKb(),
          cores: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null,
          deviceMemGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
          gamepadCount: getConnectedGamepadCount(),
          paperStamps: paper.stampCount,
          paperMaxStamps: paper.maxStamps,
          paperCacheMb: Math.round(((paper.stampPixels * 4) / (1024 * 1024)) * 10) / 10,
          paperPets: paper.petSpriteCount,
          gameplay: getDevGameplayTelemetry(),
        });

        sampleWindowStart = now;
        framesInWindow = 0;
        minFpsWindow = 999;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(rafId);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const fpsColor =
    snap.fps >= 55
      ? 'text-emerald-300'
      : snap.fps >= 40
      ? 'text-sky-300'
      : snap.fps >= 25
      ? 'text-amber-300'
      : 'text-rose-300';

  const username = getCurrentUsername() || 'Guest';
  const localMode = isLocalAccountMode();

  if (minimized) {
    return (
      <div className="fixed top-3 left-3 z-[98] max-w-[calc(100vw-1.5rem)] rounded-2xl backdrop-blur-2xl bg-slate-950/55 border border-white/25 shadow-2xl px-3 py-1.5 flex items-center gap-2.5 text-xs text-white select-none">
        <Terminal className="w-3.5 h-3.5 text-sky-300 shrink-0" />
        <span className={`font-black tabular-nums ${fpsColor}`}>{snap.fps} FPS</span>
        <span className="text-white/60 tabular-nums">{snap.frameMs.toFixed(1)} ms</span>
        <span className="text-white/40">|</span>
        <span className={snap.online ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
          {snap.online ? 'Online' : 'Offline'}
        </span>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="p-1 rounded-lg hover:bg-white/15 text-white/80 hover:text-white transition cursor-pointer"
          title="Expand Dev Status"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setDevOverlayOpen(false)}
          className="p-1 rounded-lg hover:bg-white/15 text-white/80 hover:text-white transition cursor-pointer"
          title="Close (')"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  const maxGraphMs = Math.max(33.4, ...snap.history, 20);
  const gp = snap.gameplay;

  return (
    <div className="fixed top-3 left-3 z-[98] w-[332px] max-w-[calc(100vw-1.5rem)] max-h-[82vh] overflow-y-auto rounded-2xl backdrop-blur-2xl bg-slate-950/55 border border-white/20 shadow-2xl text-white p-3 space-y-2.5 select-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/15">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg backdrop-blur-xl bg-sky-500/20 border border-sky-300/35 flex items-center justify-center shrink-0">
            <Terminal className="w-3.5 h-3.5 text-sky-300" />
          </div>
          <span className="text-xs font-black tracking-wide uppercase text-white/95">
            Dev Status
          </span>
          <span className="px-1.5 py-0.5 rounded-md backdrop-blur-xl bg-white/10 border border-white/20 text-[10px] font-mono text-white/75">
            &apos;
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="p-1 rounded-lg hover:bg-white/15 text-white/75 hover:text-white transition cursor-pointer"
            title="Minimize"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDevOverlayOpen(false)}
            className="p-1 rounded-lg hover:bg-white/15 text-white/75 hover:text-white transition cursor-pointer"
            title="Close (')"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* FPS & Frame Timing */}
      <div className="rounded-xl backdrop-blur-xl bg-white/[0.06] border border-white/15 p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/65">
            <Activity className="w-3.5 h-3.5 text-sky-300" />
            <span>Frame Rate</span>
          </div>
          <span className="text-[10px] font-bold text-white/65">
            Cap: {fpsCap === 'auto' ? 'Auto' : `${fpsCap} FPS`}
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className={`text-2xl font-black tabular-nums leading-none ${fpsColor}`}>
              {snap.fps}
            </span>
            <span className="text-[11px] font-bold text-white/70">FPS</span>
          </div>
          <div className="text-right text-[11px] font-mono text-white/80 tabular-nums">
            <div>{snap.frameMs.toFixed(1)} ms</div>
            <div className="text-[10px] text-white/55">
              min {snap.minFps} / avg {snap.avgFps}
            </div>
          </div>
        </div>

        {/* Live Frame Time Bar Sparkline */}
        <div className="h-9 w-full rounded-lg backdrop-blur-md bg-black/25 border border-white/10 px-1.5 py-1 flex items-end gap-[2px] relative overflow-hidden">
          <div
            className="absolute left-0 right-0 border-t border-dashed border-emerald-400/35 pointer-events-none"
            style={{ bottom: `${Math.min(92, (16.67 / maxGraphMs) * 100)}%` }}
          />
          {snap.history.length === 0 ? (
            <span className="text-[10px] text-white/40 m-auto">Sampling frames...</span>
          ) : (
            snap.history.map((ms, idx) => {
              const hPct = Math.max(8, Math.min(100, (ms / maxGraphMs) * 100));
              const barColor =
                ms <= 19
                  ? 'bg-emerald-400/80'
                  : ms <= 28
                  ? 'bg-sky-400/80'
                  : ms <= 40
                  ? 'bg-amber-400/85'
                  : 'bg-rose-400/90';
              return (
                <div
                  key={idx}
                  className={`flex-1 rounded-t-[2px] ${barColor}`}
                  style={{ height: `${hPct}%` }}
                />
              );
            })
          )}
        </div>
      </div>

      {/* System & Environment Status */}
      <div className="rounded-xl backdrop-blur-xl bg-white/[0.06] border border-white/15 p-2.5 space-y-1.5 text-[11px]">
        <div className="flex items-center justify-between pb-0.5">
          <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-white/65">
            <Cpu className="w-3.5 h-3.5 text-indigo-300" />
            <span>System Status</span>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md backdrop-blur-md border text-[10px] font-bold ${
              snap.online
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                : 'bg-amber-500/15 border-amber-400/35 text-amber-200'
            }`}
          >
            {snap.online ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {snap.online ? 'Online' : 'Offline'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10.5px]">
          <div className="flex justify-between gap-1">
            <span className="text-white/55">View</span>
            <span className="text-white/95 font-semibold truncate">{currentView}</span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-white/55">User</span>
            <span className="text-white/95 font-semibold truncate">
              {username} {localMode ? '(Local)' : ''}
            </span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-white/55">Screen</span>
            <span className="text-white/90 tabular-nums">
              {snap.viewportW}x{snap.viewportH}
            </span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-white/55">DPR / Scale</span>
            <span className="text-white/90 tabular-nums">
              {snap.dpr}x / {gameplayScale.toFixed(2)}x
            </span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-white/55">Hardware</span>
            <span className="text-white/90 tabular-nums">
              {snap.cores ?? '?'}C {snap.deviceMemGb ? `/ ${snap.deviceMemGb}GB` : ''}
            </span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-white/55">Low RAM</span>
            <span className={lowRam.active ? 'text-amber-300 font-semibold' : 'text-white/90'}>
              {lowRam.active ? 'Active' : 'Off'} ({lowRam.mode})
            </span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-white/55">JS Heap</span>
            <span className="text-white/90 tabular-nums">
              {snap.heapUsedMb !== null
                ? `${snap.heapUsedMb}/${snap.heapLimitMb}MB`
                : 'N/A'}
            </span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-white/55">Storage</span>
            <span className="text-white/90 tabular-nums">{snap.storageKb} KB</span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="text-white/55">Paper Cache</span>
            <span className="text-white/90 tabular-nums">
              {snap.paperStamps}/{snap.paperMaxStamps} ({snap.paperCacheMb}MB)
            </span>
          </div>
          <div className="flex justify-between gap-1 items-center">
            <span className="text-white/55 inline-flex items-center gap-1">
              <Gamepad2 className="w-3 h-3" /> Pads
            </span>
            <span className="text-white/90 tabular-nums">
              {snap.gamepadCount} · Pets {snap.paperPets}
            </span>
          </div>
        </div>
      </div>

      {/* Live Engine / Level Status */}
      <div className="rounded-xl backdrop-blur-xl bg-white/[0.06] border border-white/15 p-2.5 space-y-1.5 text-[11px]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-white/65">
            <Layers className="w-3.5 h-3.5 text-emerald-300" />
            <span>Engine State</span>
          </div>
          {gp && (
            <span
              className={`px-1.5 py-0.5 rounded-md border text-[10px] font-bold ${
                gp.isPaused
                  ? 'bg-amber-500/20 border-amber-400/35 text-amber-200'
                  : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
              }`}
            >
              {gp.isPaused ? 'Paused' : gp.isVerificationMode ? 'Verify' : 'Running'}
            </span>
          )}
        </div>

        {gp ? (
          <div className="space-y-1 font-mono text-[10.5px]">
            <div className="flex justify-between gap-2">
              <span className="text-white/55 shrink-0">Map</span>
              <span className="text-white/95 font-semibold truncate">
                {gp.mapTitle || gp.mapId} ({gp.mapId})
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1">
              <div className="flex justify-between gap-1">
                <span className="text-white/55">Theme</span>
                <span className="text-white/90 truncate">{gp.theme}</span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-white/55">Mode</span>
                <span className="text-white/90 truncate">{gp.gameMode}</span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-white/55">Player</span>
                <span className="text-white/90 tabular-nums">
                  {Math.round(gp.playerX)}, {Math.round(gp.playerY)}
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-white/55">Vel</span>
                <span className="text-white/90 tabular-nums">
                  {gp.vx.toFixed(1)}, {gp.vy.toFixed(1)}
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-white/55">Camera</span>
                <span className="text-white/90 tabular-nums">
                  {Math.round(gp.cameraX)}, {Math.round(gp.cameraY)}
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-white/55">State</span>
                <span className="text-white/90">
                  {gp.isDead ? 'Dead' : gp.isGrounded ? 'Ground' : 'Air'} (g{gp.gravityDir})
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-white/55">Blocks</span>
                <span className="text-white/90 tabular-nums">
                  {gp.elementsVisible}/{gp.elementsTotal}
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-white/55">Actors</span>
                <span className="text-white/90 tabular-nums">
                  E:{gp.enemiesActive} P:{gp.particlesCount} Pet:{gp.petsActive}
                </span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-white/55">Time</span>
                <span className="text-white/90 tabular-nums">{formatRunMs(gp.elapsedMs)}</span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-white/55">Deaths</span>
                <span className="text-white/90 tabular-nums">{gp.deaths}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-white/55 py-1">
            Idle (menu / non-canvas view)
          </div>
        )}
      </div>
    </div>
  );
};
