import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Hammer, X } from 'lucide-react';
import { sounds } from '../services/sound';

interface TourStep {
  selector: string;
  title: string;
  description: string;
  shortcut?: string;
}

const EDITOR_TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour="editor-palette"]',
    title: '1. Block & Item Palette',
    description:
      'Pick terrain, moving platforms, spikes, springs, enemies, coins, and add-on blocks from here. Switch tabs for Inspector properties and map Settings.',
    shortcut: 'Click any item to select it',
  },
  {
    selector: '[data-tour="editor-canvas"]',
    title: '2. Level Canvas',
    description:
      'Click or drag directly on the canvas to place blocks. Drag existing blocks to move them, scroll to zoom, and keep a fair path from Spawn to Flag.',
    shortcut: 'Ctrl+Z Undo · Del Remove',
  },
  {
    selector: '[data-tour="editor-practice"]',
    title: '3. Practice Playtest',
    description:
      'Test any jump or mechanic instantly in Practice mode without needing to finish the whole level.',
    shortcut: 'F5 or Ctrl+Enter',
  },
  {
    selector: '[data-tour="editor-verify"]',
    title: '4. Verify Your Map',
    description:
      'Before publishing, beat your own map from start to finish in Verify mode so everyone knows it is 100% beatable.',
    shortcut: 'Shift+Enter',
  },
  {
    selector: '[data-tour="editor-publish"]',
    title: '5. Publish to Community',
    description:
      'Once verified, hit Publish to share your map on Explore, earn likes toward the 100 Likes badge, and let players chase the world record.',
  },
];

interface EditorGuidedTourProps {
  active: boolean;
  onComplete: () => void;
  onCancel: () => void;
}

export const EditorGuidedTour: React.FC<EditorGuidedTourProps> = ({
  active,
  onComplete,
  onCancel,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const step = EDITOR_TOUR_STEPS[stepIdx];

  useEffect(() => {
    if (!active) {
      setStepIdx(0);
      return;
    }

    const measure = () => {
      const el = document.querySelector(step.selector);
      if (el instanceof HTMLElement) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          setRect(r);
          return;
        }
      }
      setRect(null);
    };

    measure();
    const timer = window.setInterval(measure, 250);
    window.addEventListener('resize', measure);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', measure);
    };
  }, [active, step.selector]);

  if (!active) return null;

  const isLast = stepIdx === EDITOR_TOUR_STEPS.length - 1;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  // Compute safe floating callout card position near target element
  const cardWidth = Math.min(340, vw - 32);
  let cardLeft = Math.round((vw - cardWidth) / 2);
  let cardTop = Math.round(vh / 2 - 110);

  if (rect) {
    if (step.selector.includes('palette')) {
      cardLeft = Math.min(vw - cardWidth - 16, Math.max(16, Math.round(rect.right + 18)));
      cardTop = Math.min(vh - 230, Math.max(76, Math.round(rect.top + 40)));
    } else if (step.selector.includes('canvas')) {
      cardLeft = Math.min(vw - cardWidth - 16, Math.max(16, Math.round(rect.left + rect.width / 2 - cardWidth / 2)));
      cardTop = Math.min(vh - 240, Math.max(80, Math.round(rect.bottom - 230)));
    } else {
      cardLeft = Math.min(vw - cardWidth - 16, Math.max(16, Math.round(rect.left + rect.width / 2 - cardWidth / 2)));
      cardTop = Math.min(vh - 230, Math.max(16, Math.round(rect.bottom + 18)));
    }
  }

  return (
    <div className="fixed inset-0 z-[150] pointer-events-none">
      {/* Subtle dark backdrop frame around target */}
      {rect ? (
        <>
          <div
            className="fixed border-4 border-[#ff851b] outline outline-2 outline-offset-2 outline-[#ffd2a3] rounded-xl transition-all duration-200 pointer-events-none"
            style={{
              left: Math.max(2, rect.left - 4),
              top: Math.max(2, rect.top - 4),
              width: Math.min(vw - 4, rect.width + 8),
              height: Math.min(vh - 4, rect.height + 8),
              boxShadow: '0 0 0 9999px rgba(41, 16, 2, 0.58)',
            }}
          />
        </>
      ) : (
        <div className="fixed inset-0 bg-[#291002]/60 pointer-events-auto" />
      )}

      {/* Floating callout card */}
      <div
        className="fixed pointer-events-auto rounded-3xl backdrop-blur-2xl bg-[#ffc285]/85 dark:bg-[#291002]/80 border border-white/60 dark:border-white/20 shadow-2xl p-5 space-y-3 text-[#291002] dark:text-[#ffe6cc]"
        style={{
          left: cardLeft,
          top: cardTop,
          width: cardWidth,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#b34d00] dark:text-[#ffae52]">
            <Hammer className="w-3.5 h-3.5" />
            <span>Editor Tour {stepIdx + 1}/{EDITOR_TOUR_STEPS.length}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onCancel();
            }}
            aria-label="Exit editor tour"
            className="w-7 h-7 rounded-xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 flex items-center justify-center shadow-sm transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <h3 className="text-base font-black leading-tight">{step.title}</h3>
        <p className="text-xs font-bold opacity-80 leading-relaxed">
          {step.description}
        </p>

        {step.shortcut && (
          <div className="inline-block px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/20 text-[10px] font-black">
            {step.shortcut}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => {
              sounds.playClick();
              setStepIdx((i) => Math.max(0, i - 1));
            }}
            className="px-3 py-1.5 rounded-xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 shadow-sm text-xs font-black flex items-center gap-1 transition cursor-pointer disabled:opacity-40"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              if (isLast) {
                onComplete();
              } else {
                setStepIdx((i) => i + 1);
              }
            }}
            className="px-4 py-1.5 rounded-xl backdrop-blur-2xl bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] shadow-md text-xs font-black flex items-center gap-1 transition cursor-pointer"
          >
            <span>{isLast ? 'Finish Tour' : 'Next'}</span>
            {isLast ? <Check className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
