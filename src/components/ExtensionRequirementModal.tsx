import React, { useState } from 'react';
import { Bot, Car, Check, Cloud, Download, HardDriveDownload, Lock, Sparkles, X } from 'lucide-react';
import { GameMap } from '../types';
import {
  OfficialExtensionDefinition,
  downloadExtensionFromCloud,
  getMissingExtensionsForMap,
  isExtensionDownloaded,
} from '../services/extensionService';
import { sounds } from '../services/sound';

interface ExtensionRequirementModalProps {
  map: GameMap;
  onProceed: () => void;
  onClose: () => void;
  onOpenExtensionsHub?: () => void;
}

export const ExtensionRequirementModal: React.FC<ExtensionRequirementModalProps> = ({
  map,
  onProceed,
  onClose,
  onOpenExtensionsHub,
}) => {
  const [missingList, setMissingList] = useState<OfficialExtensionDefinition[]>(() =>
    getMissingExtensionsForMap(map)
  );
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);

  const refreshMissing = () => {
    const next = getMissingExtensionsForMap(map);
    setMissingList(next);
    return next;
  };

  const handleDownloadOne = async (ext: OfficialExtensionDefinition, saveFile = false) => {
    if (downloadingId || isDownloadingAll) return;
    sounds.playClick();
    setDownloadingId(ext.id);
    try {
      await downloadExtensionFromCloud(ext.id, { saveFileToComputer: saveFile });
      sounds.playCoin();
      const remaining = refreshMissing();
      if (remaining.length === 0) {
        onProceed();
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadAllAndPlay = async () => {
    if (isDownloadingAll) return;
    sounds.playClick();
    setIsDownloadingAll(true);
    try {
      for (const ext of missingList) {
        await downloadExtensionFromCloud(ext.id);
      }
      sounds.playCoin();
      const remaining = refreshMissing();
      if (remaining.length === 0) {
        onProceed();
      }
    } finally {
      setIsDownloadingAll(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 backdrop-blur-2xl bg-slate-950/45"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl backdrop-blur-3xl bg-white/35 dark:bg-slate-900/60 border border-white/60 dark:border-white/20 shadow-2xl p-6 space-y-5 text-slate-900 dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl backdrop-blur-xl bg-amber-500/25 border border-amber-400/45 text-amber-700 dark:text-amber-300">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight">Extension Pack Required</h2>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                &quot;{map.title}&quot; requires official extension{missingList.length === 1 ? '' : 's'} downloaded from the cloud to play.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="p-2 rounded-xl backdrop-blur-xl bg-white/30 hover:bg-white/50 dark:bg-white/10 dark:hover:bg-white/20 border border-white/40 dark:border-white/15 transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
          {missingList.map((ext) => {
            const downloaded = isExtensionDownloaded(ext.id);
            const IconComp = ext.id === 'ext_npc' ? Bot : ext.id === 'ext_expansion' ? Sparkles : Car;
            const busy = downloadingId === ext.id;
            return (
              <div
                key={ext.id}
                className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.08] border border-white/55 dark:border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className="p-2.5 rounded-xl text-white shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${ext.accentFrom}, ${ext.accentTo})`,
                    }}
                  >
                    <IconComp className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black truncate">{ext.title}</div>
                    <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                      {ext.description}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {downloaded ? (
                    <span className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-800 dark:text-emerald-200 text-xs font-black inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Ready</span>
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy || isDownloadingAll}
                        onClick={() => handleDownloadOne(ext, false)}
                        className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-sky-500/80 hover:bg-sky-500 disabled:opacity-60 border border-white/40 text-white text-xs font-black inline-flex items-center gap-1.5 shadow transition cursor-pointer"
                      >
                        <Cloud className="w-3.5 h-3.5" />
                        <span>{busy ? 'Getting...' : 'Get Pack'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy || isDownloadingAll}
                        onClick={() => handleDownloadOne(ext, true)}
                        title="Download pack to your computer Downloads folder too"
                        className="p-1.5 rounded-xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/10 dark:hover:bg-white/20 border border-white/45 dark:border-white/20 text-slate-800 dark:text-white transition cursor-pointer"
                      >
                        <HardDriveDownload className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            disabled={isDownloadingAll || downloadingId !== null}
            onClick={handleDownloadAllAndPlay}
            className="flex-1 py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-emerald-500/80 hover:bg-emerald-500 disabled:opacity-60 border border-emerald-300/60 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {isDownloadingAll
                ? 'Downloading from Cloud...'
                : `Download ${missingList.length > 1 ? 'All ' : ''}from Cloud & Play`}
            </span>
          </button>

          {onOpenExtensionsHub && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
                onOpenExtensionsHub();
              }}
              className="py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/10 dark:hover:bg-white/20 border border-white/55 dark:border-white/20 text-xs font-bold transition cursor-pointer"
            >
              Open /extensions
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
