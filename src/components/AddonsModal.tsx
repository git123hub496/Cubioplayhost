import React, { useState, useEffect } from 'react';
import {
  isThanksgivingAdded,
  isThanksgivingEnabled,
  addThanksgivingAddon,
  enableThanksgivingAddon,
  disableThanksgivingAddon,
} from '../services/addonService';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { sounds } from '../services/sound';
import { Package, Check, Sparkles, Power, Plus, Leaf, Lock, Snowflake } from 'lucide-react';

interface AddonsModalProps {
  onClose: () => void;
}

export const AddonsModal: React.FC<AddonsModalProps> = ({ onClose }) => {
  const [tgAdded, setTgAdded] = useState(isThanksgivingAdded());
  const [tgEnabled, setTgEnabled] = useState(isThanksgivingEnabled());

  useEffect(() => {
    const handleUpdate = () => {
      setTgAdded(isThanksgivingAdded());
      setTgEnabled(isThanksgivingEnabled());
    };
    window.addEventListener('cag_addon_update', handleUpdate);
    return () => window.removeEventListener('cag_addon_update', handleUpdate);
  }, []);

  return (
    <FullScreenGlassShell
      title="Add-ons"
      subtitle="Expand your sandbox with thematic content"
      icon={<Package className="w-5 h-5 text-orange-600 dark:text-orange-300" />}
      onBack={onClose}
      backLabel="Back"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        <div className="p-6 rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-white/[0.12] border-2 border-amber-800 dark:border-amber-700 ring-1 ring-amber-800/25 transition shadow-xl">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-800/15 border border-amber-800/40 flex items-center justify-center shrink-0">
              <Leaf className="w-7 h-7 text-amber-800 dark:text-amber-300" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-black text-slate-900 dark:text-white">Thanksgiving</h3>
                <span className="px-2 py-0.5 rounded-full bg-amber-800/15 border border-amber-800/50 text-[10px] font-bold text-amber-900 dark:text-amber-300">
                  Official
                </span>
                {tgEnabled ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/50 text-[10px] font-extrabold text-emerald-800 dark:text-emerald-200 flex items-center gap-1">
                    <Check className="w-3 h-3" /> Enabled
                  </span>
                ) : tgAdded ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/50 text-[10px] font-extrabold text-amber-800 dark:text-amber-200">
                    Added
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 mt-1.5 leading-relaxed">
                Unlocks Tom Turkey, Cornucopia, collectible Pumpkin Pie, walkable Hay Bale blocks, Thanksgiving hats, harvest colors, and the Thanksgiving sunset theme.
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              {!tgAdded ? 'Press Add, then press Enable' : !tgEnabled ? 'Press Enable to activate' : 'Active across all menus'}
            </div>
            <div className="flex items-center gap-2">
              {!tgAdded ? (
                <button
                  onClick={() => {
                    sounds.playClick();
                    addThanksgivingAddon();
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-800 hover:bg-amber-700 text-white font-black text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              ) : !tgEnabled ? (
                <button
                  onClick={() => {
                    sounds.playVictory();
                    enableThanksgivingAddon();
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>Enable</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    sounds.playClick();
                    disableThanksgivingAddon();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white/85 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-slate-200 dark:border-white/20 text-slate-700 dark:text-slate-200 font-bold text-xs transition cursor-pointer"
                >
                  Disable
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="p-6 rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-white/[0.12] border-2 border-orange-500 ring-1 ring-orange-400/25 transition shadow-xl">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-400/25 to-pink-400/25 border border-orange-300 dark:border-orange-400/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-7 h-7 text-orange-600 dark:text-orange-300" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-black text-slate-900 dark:text-white">Halloween</h3>
                <span className="px-2 py-0.5 rounded-full bg-orange-500/15 border border-orange-400/50 text-[10px] font-bold text-orange-700 dark:text-orange-300">
                  Official
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-500/15 border border-slate-400/50 text-[10px] font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Installed · Closed
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 mt-1.5 leading-relaxed">
                Archived pack with pumpkins, jack-o-lanterns, Halloween head accessories, and spooky colors. It stays installed, but can no longer be enabled or used. Existing maps keep working as saved.
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Installed (archived) — unavailable for new use
            </div>
            <button
              type="button"
              disabled
              className="px-3.5 py-2 rounded-xl bg-slate-200/80 dark:bg-white/10 border border-slate-300 dark:border-white/15 text-slate-500 dark:text-slate-400 font-bold text-xs flex items-center gap-1.5 cursor-not-allowed"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Locked</span>
            </button>
          </div>
        </div>

        <div className="p-6 rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-white/[0.12] border-2 border-red-500 ring-1 ring-red-400/25 transition shadow-xl">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-400/25 to-sky-400/25 border border-red-300 dark:border-red-400/40 flex items-center justify-center shrink-0">
              <Snowflake className="w-7 h-7 text-red-600 dark:text-red-300" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-black text-slate-900 dark:text-white">Christmas &amp; Winter Wonderland</h3>
                <span className="px-2 py-0.5 rounded-full bg-red-500/15 border border-red-400/50 text-[10px] font-bold text-red-700 dark:text-red-300">
                  Official
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-500/15 border border-slate-400/50 text-[10px] font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Installed · Closed
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 mt-1.5 leading-relaxed">
                Archived pack with snowmen, presents, Christmas trees, candy canes, winter hats, and festive colors. It stays installed, but can no longer be enabled or used. Existing maps keep working as saved.
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Installed (archived) — unavailable for new use
            </div>
            <button
              type="button"
              disabled
              className="px-3.5 py-2 rounded-xl bg-slate-200/80 dark:bg-white/10 border border-slate-300 dark:border-white/15 text-slate-500 dark:text-slate-400 font-bold text-xs flex items-center gap-1.5 cursor-not-allowed"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Locked</span>
            </button>
          </div>
        </div>

        <div className="text-center text-xs text-slate-600 dark:text-slate-300">
          Add-ons save to your storage and automatically apply to your avatar and maps.
        </div>
      </div>
    </FullScreenGlassShell>
  );
};
