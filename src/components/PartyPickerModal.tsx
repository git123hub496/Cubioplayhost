import React from 'react';
import { Wifi, Globe, X, ArrowRight, Columns2, Server } from 'lucide-react';
import { sounds } from '../services/sound';
import {
  getThemeModalOverlayClass,
  getThemeModalSurfaceClass,
  useAppTheme,
} from '../services/appTheme';

interface PartyPickerModalProps {
  onSelectWifi: () => void;
  onSelectServers?: () => void;
  onSelectOnline: () => void;
  onSelectSplitScreen?: () => void;
  onClose: () => void;
}

export const PartyPickerModal: React.FC<PartyPickerModalProps> = ({
  onSelectWifi,
  onSelectServers,
  onSelectOnline,
  onSelectSplitScreen,
  onClose,
}) => {
  const appTheme = useAppTheme();
  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${getThemeModalOverlayClass(
        appTheme.active
      )}`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md rounded-3xl ${getThemeModalSurfaceClass(
          appTheme.active
        )} p-6 space-y-4 text-slate-900 dark:text-white`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black tracking-tight">Party</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Choose how you want to play together
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="p-2 rounded-xl backdrop-blur-xl bg-white/50 dark:bg-white/10 hover:bg-white/75 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-slate-600 dark:text-slate-200 transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
              onSelectOnline();
            }}
            className="w-full p-4 rounded-2xl backdrop-blur-xl bg-gradient-to-r from-indigo-600/85 to-sky-600/85 hover:from-indigo-500/90 hover:to-sky-500/90 border border-white/30 text-white flex items-center justify-between gap-3 shadow-md transition cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-white/20">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-black">Online Party</div>
                <div className="text-[11px] text-white/85">
                  Play across any distance via WebRTC P2P + resilient relay fallback
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
              onSelectWifi();
            }}
            className="w-full p-4 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 flex items-center justify-between gap-3 shadow-sm transition cursor-pointer text-left"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-600 dark:text-sky-300">
                <Wifi className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  Rooms (Wi-Fi Only)
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  Wi-Fi only, no cross networking · TV shared screen, phone controllers & laptops
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" />
          </button>

          {onSelectServers && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
                onSelectServers();
              }}
              className="w-full p-4 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 flex items-center justify-between gap-3 shadow-sm transition cursor-pointer text-left"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-600 dark:text-amber-300">
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    Servers (Wi-Fi)
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Host from this tab or join Wi-Fi maps, active users & server chat (/servers)
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" />
            </button>
          )}

          {onSelectSplitScreen && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
                onSelectSplitScreen();
              }}
              className="w-full p-4 rounded-2xl backdrop-blur-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white dark:border-white/20 flex items-center justify-between gap-3 shadow-sm transition cursor-pointer text-left"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-600 dark:text-emerald-300">
                  <Columns2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    Split Screen (2P Same Device)
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    Left player uses WASD · Right player uses Arrow keys
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
