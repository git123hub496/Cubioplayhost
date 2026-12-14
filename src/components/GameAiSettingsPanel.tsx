import React, { useState, useEffect, useCallback } from 'react';
import {
  AiProviderId,
  fetchGameAiQuotaStatus,
  fetchGameAiTrainingStats,
  GameAiQuotaStatus,
  GameAiTrainingStats,
  getSavedAiProvider,
  saveAiProvider,
} from '../services/gameAiService';
import { sounds } from '../services/sound';
import {
  Cpu,
  Database,
  HardDrive,
  Map as MapIcon,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';

interface GameAiSettingsPanelProps {
  onProviderChange?: (provider: AiProviderId) => void;
}

export const GameAiSettingsPanel: React.FC<GameAiSettingsPanelProps> = ({
  onProviderChange,
}) => {
  const [quotaStatus, setQuotaStatus] = useState<GameAiQuotaStatus | null>(null);
  const [trainingStats, setTrainingStats] = useState<GameAiTrainingStats | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadStatsAndStatus = useCallback(
    async (refresh = false) => {
      setIsRefreshing(true);
      try {
        const provider = getSavedAiProvider();
        saveAiProvider(provider);
        onProviderChange?.(provider);
        const [q, stats] = await Promise.all([
          fetchGameAiQuotaStatus(refresh, provider),
          fetchGameAiTrainingStats(refresh),
        ]);
        if (q) setQuotaStatus(q);
        if (stats) setTrainingStats(stats);
        else if (q?.trainingStats) setTrainingStats(q.trainingStats);
      } finally {
        setIsRefreshing(false);
      }
    },
    [onProviderChange]
  );

  useEffect(() => {
    void loadStatsAndStatus(false);
  }, [loadStatsAndStatus]);

  const handleRetrain = () => {
    if (isRefreshing) return;
    sounds.playClick();
    void loadStatsAndStatus(true);
  };

  const storageKb = trainingStats
    ? Math.max(1, Math.round((trainingStats.storageBytes || 0) / 1024))
    : 0;

  return (
    <div className="p-5 sm:p-6 rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-slate-900/35 border border-white/40 dark:border-white/15 shadow-xl space-y-5 text-slate-900 dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-sky-500/20 border border-sky-400/35 text-sky-600 dark:text-sky-300">
            <Cpu className="w-5 h-5 shrink-0" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              CUBIO.AI In-House Model
            </h3>
            <p className="text-xs text-slate-700 dark:text-slate-300">
              Built-in engine trained strictly on Maps, Users, and Storage.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="px-3 py-1 rounded-full backdrop-blur-md bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            {quotaStatus?.status === 'ready' || !quotaStatus ? 'Ready (In-House)' : quotaStatus.status}
          </span>

          <button
            type="button"
            onClick={handleRetrain}
            disabled={isRefreshing}
            className="px-3.5 py-2 rounded-xl backdrop-blur-xl bg-sky-500/80 hover:bg-sky-500 border border-white/35 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Training...' : 'Retrain Corpus'}</span>
          </button>
        </div>
      </div>

      {/* Model Card */}
      <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/25 dark:bg-white/[0.06] border border-white/40 dark:border-white/15 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Active Engine
          </div>
          <div className="text-sm font-black font-mono text-slate-900 dark:text-white">
            {trainingStats?.modelName || quotaStatus?.model || 'cubio-inhouse-v1'}
          </div>
        </div>
        <div className="flex flex-wrap gap-3 text-xs">
          <div className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/30 dark:bg-white/[0.08] border border-white/35 dark:border-white/15">
            <span className="text-slate-600 dark:text-slate-300">Motifs: </span>
            <span className="font-black tabular-nums">{trainingStats?.motifsLearnedCount ?? 0}</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/30 dark:bg-white/[0.08] border border-white/35 dark:border-white/15">
            <span className="text-slate-600 dark:text-slate-300">Transitions: </span>
            <span className="font-black tabular-nums">{trainingStats?.transitionsLearnedCount ?? 0}</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/30 dark:bg-white/[0.08] border border-white/35 dark:border-white/15">
            <span className="text-slate-600 dark:text-slate-300">Avg Elements: </span>
            <span className="font-black tabular-nums">{trainingStats?.avgElementCount ?? 28}</span>
          </div>
        </div>
      </div>

      {/* Strict 3-Source Training Breakdown: Maps, Users, Storage */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/25 dark:bg-white/[0.06] border border-white/40 dark:border-white/15 space-y-2">
          <div className="flex items-center gap-2 text-xs font-black text-slate-900 dark:text-white">
            <MapIcon className="w-4 h-4 text-sky-500" />
            <span>Maps Source</span>
          </div>
          <div className="text-2xl font-black tabular-nums text-slate-900 dark:text-white">
            {trainingStats?.totalMapsCount ?? 0}
          </div>
          <div className="text-[11px] text-slate-700 dark:text-slate-300 space-y-0.5">
            <div>Cloud Maps: {trainingStats?.cloudMapsCount ?? 0}</div>
            <div>Verified Maps: {trainingStats?.verifiedMapsCount ?? 0}</div>
            <div>Avg Span: {trainingStats?.avgSpanPx ?? 1480}px</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/25 dark:bg-white/[0.06] border border-white/40 dark:border-white/15 space-y-2">
          <div className="flex items-center gap-2 text-xs font-black text-slate-900 dark:text-white">
            <Users className="w-4 h-4 text-emerald-500" />
            <span>Users Source</span>
          </div>
          <div className="text-2xl font-black tabular-nums text-slate-900 dark:text-white">
            {trainingStats?.usersAnalyzedCount ?? 0}
          </div>
          <div className="text-[11px] text-slate-700 dark:text-slate-300 space-y-0.5">
            <div>Public Accounts: {trainingStats?.publicUsersCount ?? 0}</div>
            <div>Total Clears: {trainingStats?.totalUserClears ?? 0}</div>
            <div>Maps Created: {trainingStats?.totalUserMapsCreated ?? 0}</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/25 dark:bg-white/[0.06] border border-white/40 dark:border-white/15 space-y-2">
          <div className="flex items-center gap-2 text-xs font-black text-slate-900 dark:text-white">
            <HardDrive className="w-4 h-4 text-violet-500" />
            <span>Storage Source</span>
          </div>
          <div className="text-2xl font-black tabular-nums text-slate-900 dark:text-white">
            {storageKb} KB
          </div>
          <div className="text-[11px] text-slate-700 dark:text-slate-300 space-y-0.5">
            <div>Local Maps: {trainingStats?.localStorageMapsCount ?? 0}</div>
            <div>Local Worlds: {trainingStats?.localWorldsCount ?? 0}</div>
            <div>Addons / Plugins: {(trainingStats?.localAddonsCount ?? 0) + (trainingStats?.localPluginsCount ?? 0)}</div>
          </div>
        </div>
      </div>

      {/* Top Learned Mechanics */}
      {trainingStats && trainingStats.topElements.length > 0 && (
        <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/25 dark:bg-white/[0.06] border border-white/40 dark:border-white/15 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black text-slate-900 dark:text-white">
            <Database className="w-3.5 h-3.5 text-indigo-500" />
            <span>Learned Mechanics Distribution</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {trainingStats.topElements.slice(0, 10).map((item) => (
              <span
                key={item.type}
                className="px-2.5 py-1 rounded-lg backdrop-blur-md bg-white/30 dark:bg-white/[0.08] border border-white/35 dark:border-white/15 text-[11px] font-semibold text-slate-800 dark:text-slate-200"
              >
                {item.type} ({item.count})
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/20 dark:bg-white/[0.05] border border-white/35 dark:border-white/15 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
        <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-slate-900 dark:text-white">Strict Data Scope:</span>{' '}
          This in-house model trains strictly from published and local maps, non-secret user profile statistics, and your local browser storage items (maps, worlds, add-ons, plugins, and feed preferences). Chat, feedback, logs, and credentials are never used.
        </div>
      </div>
    </div>
  );
};
