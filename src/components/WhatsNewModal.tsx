import React, { useState } from 'react';
import {
  Sparkles,
  Info,
  X,
  Globe,
  MessageSquare,
  Layers,
  Music,
  Package,
  ShieldCheck,
  SlidersHorizontal,
  Gamepad2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { ElementThumbnail } from './ElementThumbnail';
import { UpdateCatalogItem, UpdateIconKey } from '../services/whatsNewService';
import { sounds } from '../services/sound';

interface WhatsNewModalProps {
  items: UpdateCatalogItem[];
  onClose: () => void;
}

const FeatureVectorIcon: React.FC<{ iconKey?: UpdateIconKey }> = ({ iconKey }) => {
  const cls = 'w-5 h-5 text-sky-600 dark:text-sky-300';
  switch (iconKey) {
    case 'globe':
      return <Globe className={cls} />;
    case 'message':
      return <MessageSquare className={cls} />;
    case 'layers':
      return <Layers className={cls} />;
    case 'music':
      return <Music className={cls} />;
    case 'package':
      return <Package className={cls} />;
    case 'shield':
      return <ShieldCheck className={cls} />;
    case 'sliders':
      return <SlidersHorizontal className={cls} />;
    case 'gamepad':
      return <Gamepad2 className={cls} />;
    case 'sparkles':
    default:
      return <Sparkles className={cls} />;
  }
};

const UpdateItemIcon: React.FC<{ item: UpdateCatalogItem }> = ({ item }) => {
  if (item.elementType) {
    return (
      <div className="w-11 h-11 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 flex items-center justify-center shrink-0 shadow-sm">
        <ElementThumbnail type={item.elementType} size={34} />
      </div>
    );
  }

  if (item.eggColors) {
    return (
      <div className="w-11 h-11 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 flex items-center justify-center shrink-0 shadow-sm">
        <svg viewBox="0 0 24 24" className="w-7 h-7" aria-hidden="true">
          <path
            d="M12 2.5 C7.5 2.5 5 9 5 14.2 C5 18.8 8 21.5 12 21.5 C16 21.5 19 18.8 19 14.2 C19 9 16.5 2.5 12 2.5 Z"
            fill={item.eggColors.primary}
            stroke={item.eggColors.secondary}
            strokeWidth="1.5"
          />
          <circle cx="9.5" cy="11" r="1.8" fill={item.eggColors.accent} fillOpacity="0.9" />
          <circle cx="14.2" cy="15.2" r="2.1" fill={item.eggColors.secondary} fillOpacity="0.45" />
        </svg>
      </div>
    );
  }

  return (
    <div className="w-11 h-11 rounded-2xl backdrop-blur-xl bg-sky-500/15 dark:bg-sky-400/15 border border-sky-300/60 dark:border-sky-400/30 flex items-center justify-center shrink-0 shadow-sm">
      <FeatureVectorIcon iconKey={item.iconKey} />
    </div>
  );
};

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({ items, onClose }) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const toggleInfo = (id: string) => {
    sounds.playClick();
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleDismiss = () => {
    sounds.playClick();
    onClose();
  };

  const countLabel =
    items.length === 1
      ? '1 new addition ready in Cubio'
      : `${items.length} new additions ready in Cubio`;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whats-new-heading"
    >
      <div className="w-full max-w-xl max-h-[86vh] flex flex-col rounded-3xl backdrop-blur-3xl bg-white/65 dark:bg-slate-900/65 border border-white/85 dark:border-white/20 shadow-2xl text-slate-900 dark:text-white overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5 border-b border-slate-900/10 dark:border-white/10 backdrop-blur-xl bg-white/30 dark:bg-white/[0.04]">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl backdrop-blur-xl bg-sky-500/20 border border-sky-300/70 dark:border-sky-400/40 flex items-center justify-center shrink-0 text-sky-600 dark:text-sky-300 shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="whats-new-heading"
                className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-white leading-snug text-balance"
              >
                Since you were gone, the Cubio Team added
              </h2>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                {countLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close update notice"
            className="w-10 h-10 rounded-xl backdrop-blur-xl bg-white/45 hover:bg-white/75 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/15 flex items-center justify-center shrink-0 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dynamic list of added items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 divide-y divide-slate-900/10 dark:divide-white/10">
          {items.map((item) => {
            const isExpanded = expandedIds.has(item.id);
            return (
              <div key={item.id} className="py-3.5 first:pt-1 last:pb-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <UpdateItemIcon item={item} />
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-tight">
                        {item.label}
                      </h3>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.kindLabel}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 mt-1 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleInfo(item.id)}
                    aria-expanded={isExpanded}
                    aria-label={`More info about ${item.label}`}
                    className={`min-h-[40px] px-3 py-2 rounded-xl backdrop-blur-xl border text-xs font-bold flex items-center gap-1.5 transition shrink-0 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      isExpanded
                        ? 'bg-sky-500/25 border-sky-400/70 text-sky-900 dark:text-sky-100 shadow-sm'
                        : 'bg-white/55 hover:bg-white/85 dark:bg-white/10 dark:hover:bg-white/20 border-white/80 dark:border-white/20 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>Info</span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5 opacity-75" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-3 ml-0 sm:ml-14 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.06] border border-white/70 dark:border-white/15 p-3.5 space-y-1.5 text-xs">
                    <div className="font-bold text-slate-900 dark:text-white">
                      What it does
                    </div>
                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                      {item.details}
                    </p>
                    {item.whereToFind && (
                      <div className="pt-1 text-slate-500 dark:text-slate-400 font-medium">
                        Find it in: {item.whereToFind}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 sm:px-6 border-t border-slate-900/10 dark:border-white/10 backdrop-blur-xl bg-white/30 dark:bg-white/[0.04] flex items-center justify-end">
          <button
            type="button"
            onClick={handleDismiss}
            className="w-full sm:w-auto px-6 py-2.5 min-h-[44px] rounded-2xl backdrop-blur-xl bg-sky-500/90 hover:bg-sky-500 border border-sky-300/60 text-white font-black text-sm shadow-lg transition cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
