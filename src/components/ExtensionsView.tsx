import React, { useEffect, useState } from 'react';
import {
  Blocks,
  Bot,
  Car,
  Check,
  Plus,
  Power,
  Puzzle,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import {
  CloudExtensionRecord,
  OFFICIAL_EXTENSIONS,
  OfficialExtensionId,
  addOfficialExtensionSync,
  disableOfficialExtension,
  fetchCloudExtensionsCatalog,
  getInstalledExtensionsMap,
  removeOfficialExtension,
} from '../services/extensionService';
import { sounds } from '../services/sound';

interface ExtensionsViewProps {
  onBack: () => void;
  onOpenEditor?: () => void;
}

export const ExtensionsView: React.FC<ExtensionsViewProps> = ({ onBack, onOpenEditor }) => {
  const [activeTab, setActiveTab] = useState<'browse' | 'installed'>('browse');
  const [cloudRecords, setCloudRecords] = useState<CloudExtensionRecord[]>(() =>
    OFFICIAL_EXTENSIONS.map((ext) => ({
      ...ext,
      installCount: 0,
      cloudSyncedAt: new Date().toISOString(),
      payloadVersion: ext.version,
    }))
  );
  const [installedMap, setInstalledMap] = useState(() => getInstalledExtensionsMap());
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [loadingCloud, setLoadingCloud] = useState(true);

  const refreshAll = async () => {
    setLoadingCloud(true);
    try {
      const records = await fetchCloudExtensionsCatalog();
      setCloudRecords(records);
    } finally {
      setLoadingCloud(false);
    }
  };

  useEffect(() => {
    void refreshAll();
    const onChanged = () => setInstalledMap(getInstalledExtensionsMap());
    window.addEventListener('cag_extensions_changed', onChanged);
    window.addEventListener('storage', onChanged);
    return () => {
      window.removeEventListener('cag_extensions_changed', onChanged);
      window.removeEventListener('storage', onChanged);
    };
  }, []);

  const enabledCount = OFFICIAL_EXTENSIONS.filter(
    (ext) => Boolean(installedMap[ext.id]?.added && installedMap[ext.id]?.enabled)
  ).length;
  const addedCount = OFFICIAL_EXTENSIONS.filter((ext) => Boolean(installedMap[ext.id]?.added)).length;

  const handleAddAndEnable = (id: OfficialExtensionId) => {
    sounds.playClick();
    setActivatingId(id);
    try {
      const entry = addOfficialExtensionSync(id, { enableImmediately: true });
      setInstalledMap(getInstalledExtensionsMap());
      setCloudRecords((prev) =>
        prev.map((r) => (r.id === id ? { ...r, installCount: Math.max(1, r.installCount + 1) } : r))
      );
      sounds.playVictory();
      setStatusNotice(`${entry.title} added and enabled across your editor and maps.`);
      window.setTimeout(() => setStatusNotice(null), 3200);
    } catch (err: any) {
      sounds.playSpikeDeath();
      setStatusNotice(err?.message || 'Could not enable official extension.');
    } finally {
      setActivatingId(null);
    }
  };

  const handleDisable = (id: OfficialExtensionId, title: string) => {
    sounds.playClick();
    disableOfficialExtension(id);
    setInstalledMap(getInstalledExtensionsMap());
    setStatusNotice(`${title} disabled. Re-enable anytime.`);
    window.setTimeout(() => setStatusNotice(null), 2500);
  };

  const handleRemove = (id: OfficialExtensionId, title: string) => {
    sounds.playClick();
    removeOfficialExtension(id);
    setInstalledMap(getInstalledExtensionsMap());
    setStatusNotice(`${title} removed from your active packs.`);
    window.setTimeout(() => setStatusNotice(null), 2500);
  };

  const visibleRecords =
    activeTab === 'installed'
      ? cloudRecords.filter((ext) => Boolean(installedMap[ext.id]?.added))
      : cloudRecords;

  return (
    <FullScreenGlassShell
      title="Official Extensions"
      subtitle="Official built-in gameplay packs, just like Add-ons. Only official releases are available here — enable any pack directly in-app."
      icon={<Puzzle className="w-5 h-5 text-sky-600 dark:text-sky-300" />}
      onBack={onBack}
      backLabel="Back to Home"
      maxWidthClass="max-w-5xl"
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/55 dark:border-white/20">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setActiveTab('browse');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === 'browse'
                  ? 'bg-sky-500/80 text-white shadow'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/20'
              }`}
            >
              Official Packs
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setActiveTab('installed');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === 'installed'
                  ? 'bg-sky-500/80 text-white shadow'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/20'
              }`}
            >
              Added ({addedCount})
            </button>
          </div>

          {onOpenEditor && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onOpenEditor();
              }}
              className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-sky-500/75 hover:bg-sky-500 border border-white/40 text-xs font-black text-white shadow-md transition cursor-pointer"
            >
              Open Map Editor
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        {statusNotice && (
          <div className="px-4 py-3 rounded-2xl backdrop-blur-2xl bg-emerald-500/20 border border-emerald-400/45 text-xs font-bold text-slate-900 dark:text-white shadow-lg">
            {statusNotice}
          </div>
        )}

        <div className="p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-white/25 dark:bg-white/[0.07] border border-white/55 dark:border-white/15 shadow-lg flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-sky-500/20 border border-sky-400/35 text-sky-600 dark:text-sky-300">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-black text-slate-900 dark:text-white">
                Official Packs Only — Built Directly Into Cubio
              </div>
              <div className="text-xs text-slate-700 dark:text-slate-300">
                {loadingCloud
                  ? 'Checking official extensions...'
                  : `${enabledCount} of ${cloudRecords.length} official extensions active in your editor and maps.`}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
            <span className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.08] border border-white/45 dark:border-white/15">
              AI Engine: cubio-v3
            </span>
            <span className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.08] border border-white/45 dark:border-white/15">
              Creator Access: Official Only
            </span>
          </div>
        </div>

        {visibleRecords.length === 0 ? (
          <div className="p-12 rounded-3xl backdrop-blur-2xl bg-white/25 dark:bg-white/[0.07] border border-white/55 dark:border-white/15 text-center space-y-2 shadow-lg">
            <div className="text-sm font-black text-slate-900 dark:text-white">
              No Official Extensions Added Yet
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300">
              Switch to Official Packs to add and enable any expansion directly inside the app.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {visibleRecords.map((ext) => {
              const rec = installedMap[ext.id];
              const added = Boolean(rec?.added);
              const enabled = Boolean(rec?.added && rec?.enabled);
              const isBusy = activatingId === ext.id;
              const IconComp =
                ext.id === 'ext_npc' ? Bot : ext.id === 'ext_expansion' ? Sparkles : Car;

              return (
                <div
                  key={ext.id}
                  className="p-6 rounded-3xl backdrop-blur-2xl bg-white/28 dark:bg-white/[0.08] border border-white/60 dark:border-white/20 shadow-xl flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="p-3 rounded-2xl border border-white/50 text-white shadow-md"
                          style={{
                            background: `linear-gradient(135deg, ${ext.accentFrom}, ${ext.accentTo})`,
                          }}
                        >
                          <IconComp className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-black text-slate-900 dark:text-white">
                              {ext.title}
                            </h2>
                            <span className="px-2 py-0.5 rounded-lg backdrop-blur-xl bg-white/35 dark:bg-white/15 border border-white/50 dark:border-white/20 text-[10px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
                              Official
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">
                            Powered by {ext.aiModel} · v{ext.version} · {ext.installCount} active players
                          </div>
                        </div>
                      </div>

                      {enabled ? (
                        <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-800 dark:text-emerald-200 text-[11px] font-black inline-flex items-center gap-1 shrink-0">
                          <Check className="w-3.5 h-3.5" />
                          <span>Enabled</span>
                        </span>
                      ) : added ? (
                        <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-amber-500/20 border border-amber-400/45 text-amber-800 dark:text-amber-200 text-[11px] font-black shrink-0">
                          Added
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/10 border border-white/50 dark:border-white/20 text-slate-800 dark:text-slate-200 text-[11px] font-black shrink-0">
                          Official Pack
                        </span>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                      {ext.summary}
                    </p>

                    <div className="space-y-2">
                      <div className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Blocks className="w-3.5 h-3.5" />
                        <span>Included Elements ({ext.items.length})</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {ext.items.map((item) => (
                          <div
                            key={item.type}
                            className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.06] border border-white/45 dark:border-white/15 space-y-1"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                                style={{ backgroundColor: item.accentColor }}
                              />
                              <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                {item.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                              {item.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/40 dark:border-white/15">
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {!added
                        ? 'Add to unlock in Editor & Play'
                        : !enabled
                        ? 'Paused — click Enable to activate'
                        : 'Active across Editor and Maps'}
                    </div>

                    <div className="flex items-center gap-2">
                      {!added ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAddAndEnable(ext.id)}
                          className="py-2 px-4 rounded-2xl backdrop-blur-xl bg-sky-500/80 hover:bg-sky-500 disabled:opacity-60 border border-white/40 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-lg transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'Adding...' : 'Add & Enable'}</span>
                        </button>
                      ) : !enabled ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAddAndEnable(ext.id)}
                            className="py-2 px-4 rounded-2xl backdrop-blur-xl bg-emerald-500/80 hover:bg-emerald-500 disabled:opacity-60 border border-emerald-300/60 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer"
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>Enable</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemove(ext.id, ext.title)}
                            className="py-2 px-3 rounded-2xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-800 dark:text-rose-200 text-xs font-black inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDisable(ext.id, ext.title)}
                            className="py-2 px-3.5 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/10 dark:hover:bg-white/20 border border-white/55 dark:border-white/20 text-slate-900 dark:text-white text-xs font-black transition cursor-pointer"
                          >
                            Disable
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemove(ext.id, ext.title)}
                            className="py-2 px-3 rounded-2xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-800 dark:text-rose-200 text-xs font-black inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </FullScreenGlassShell>
  );
};
