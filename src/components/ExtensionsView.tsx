import React, { useEffect, useState } from 'react';
import {
  Blocks,
  Bot,
  Car,
  Check,
  Cloud,
  Download,
  HardDriveDownload,
  Puzzle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import {
  CloudExtensionRecord,
  OFFICIAL_EXTENSIONS,
  OfficialExtensionId,
  downloadExtensionFromCloud,
  exportExtensionPackageFile,
  fetchCloudExtensionsCatalog,
  getDownloadedExtensionsMap,
  importExtensionPackageJson,
  removeDownloadedExtension,
} from '../services/extensionService';
import { sounds } from '../services/sound';

interface ExtensionsViewProps {
  onBack: () => void;
  onOpenEditor?: () => void;
}

export const ExtensionsView: React.FC<ExtensionsViewProps> = ({ onBack, onOpenEditor }) => {
  const [cloudRecords, setCloudRecords] = useState<CloudExtensionRecord[]>(() =>
    OFFICIAL_EXTENSIONS.map((ext) => ({
      ...ext,
      downloadsCount: 0,
      cloudSyncedAt: new Date().toISOString(),
      payloadVersion: ext.version,
    }))
  );
  const [downloadedMap, setDownloadedMap] = useState(() => getDownloadedExtensionsMap());
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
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
    setDownloadedMap(getDownloadedExtensionsMap());
  };

  useEffect(() => {
    void refreshAll();
    const onChanged = () => setDownloadedMap(getDownloadedExtensionsMap());
    window.addEventListener('cag_extensions_changed', onChanged);
    return () => window.removeEventListener('cag_extensions_changed', onChanged);
  }, []);

  const handleDownloadFromCloud = async (id: OfficialExtensionId, saveToFile = false) => {
    if (downloadingId) return;
    sounds.playClick();
    setDownloadingId(id);
    try {
      const entry = await downloadExtensionFromCloud(id, { saveFileToComputer: saveToFile });
      setDownloadedMap(getDownloadedExtensionsMap());
      setCloudRecords((prev) =>
        prev.map((r) => (r.id === id ? { ...r, downloadsCount: r.downloadsCount + 1 } : r))
      );
      sounds.playCoin();
      setStatusNotice(
        saveToFile
          ? `${entry.title} downloaded from cloud and saved to your computer.`
          : `${entry.title} downloaded from cloud and installed on your computer.`
      );
      window.setTimeout(() => setStatusNotice(null), 3500);
    } catch (err: any) {
      sounds.playSpikeDeath();
      setStatusNotice(err?.message || 'Could not download extension.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleUninstall = (id: OfficialExtensionId, title: string) => {
    sounds.playClick();
    removeDownloadedExtension(id);
    setDownloadedMap(getDownloadedExtensionsMap());
    setStatusNotice(`${title} removed from your computer.`);
    window.setTimeout(() => setStatusNotice(null), 2500);
  };

  const handleImportPackage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const entry = importExtensionPackageJson(text);
      setDownloadedMap(getDownloadedExtensionsMap());
      sounds.playCoin();
      setStatusNotice(`${entry.title} loaded from package file.`);
    } catch (err: any) {
      sounds.playSpikeDeath();
      setStatusNotice(err?.message || 'Could not load package file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <FullScreenGlassShell
      title="Official Extensions"
      subtitle="Expand Cubio with official cloud packs. Players must download required extensions to play maps built with them."
      icon={<Puzzle className="w-5 h-5 text-sky-600 dark:text-sky-300" />}
      onBack={onBack}
      backLabel="Back to Home"
      maxWidthClass="max-w-5xl"
      headerRight={
        <div className="flex items-center gap-2">
          <label className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/30 hover:bg-white/45 dark:bg-white/10 dark:hover:bg-white/20 border border-white/55 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 cursor-pointer transition">
            <HardDriveDownload className="w-3.5 h-3.5" />
            <span>Load .cubioext</span>
            <input
              type="file"
              accept=".cubioext,.json"
              onChange={handleImportPackage}
              className="hidden"
            />
          </label>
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
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-black text-slate-900 dark:text-white">
                Cloud Extension Sync Ready
              </div>
              <div className="text-xs text-slate-700 dark:text-slate-300">
                {loadingCloud
                  ? 'Checking cloud extension catalog...'
                  : `${Object.keys(downloadedMap).length} of ${cloudRecords.length} official extensions downloaded to this computer.`}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
            <span className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.08] border border-white/45 dark:border-white/15">
              AI Engine: cubio-v3
            </span>
            <span className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.08] border border-white/45 dark:border-white/15">
              Play Gate: Mandatory
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {cloudRecords.map((ext) => {
            const installed = downloadedMap[ext.id];
            const isBusy = downloadingId === ext.id;
            const IconComp = ext.id === 'ext_npc' ? Bot : ext.id === 'ext_expansion' ? Sparkles : Car;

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
                            Official v{ext.version}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5">
                          Powered by {ext.aiModel} · {ext.sizeKb} KB · {ext.downloadsCount} cloud downloads
                        </div>
                      </div>
                    </div>

                    {installed ? (
                      <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-800 dark:text-emerald-200 text-[11px] font-black inline-flex items-center gap-1 shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        <span>Downloaded</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-amber-500/20 border border-amber-400/45 text-amber-800 dark:text-amber-200 text-[11px] font-black shrink-0">
                        Cloud Available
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

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/40 dark:border-white/15">
                  {!installed ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDownloadFromCloud(ext.id, false)}
                      className="flex-1 py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-sky-500/80 hover:bg-sky-500 disabled:opacity-60 border border-white/40 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{isBusy ? 'Downloading from Cloud...' : 'Download from Cloud'}</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDownloadFromCloud(ext.id, true)}
                        className="flex-1 py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/10 dark:hover:bg-white/20 border border-white/55 dark:border-white/20 text-slate-900 dark:text-white text-xs font-black flex items-center justify-center gap-1.5 shadow transition cursor-pointer"
                      >
                        <HardDriveDownload className="w-4 h-4" />
                        <span>Save Pack to Computer</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUninstall(ext.id, ext.title)}
                        className="py-2.5 px-3.5 rounded-2xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-800 dark:text-rose-200 text-xs font-black inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </>
                  )}
                  {!installed && (
                    <button
                      type="button"
                      onClick={() => exportExtensionPackageFile(ext)}
                      className="py-2.5 px-3.5 rounded-2xl backdrop-blur-xl bg-white/30 hover:bg-white/50 dark:bg-white/10 dark:hover:bg-white/20 border border-white/50 dark:border-white/20 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <HardDriveDownload className="w-3.5 h-3.5" />
                      <span>.cubioext</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </FullScreenGlassShell>
  );
};
