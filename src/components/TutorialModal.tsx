import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Gamepad2,
  Hammer,
  Keyboard,
  Lock,
  MessageSquare,
  Play,
  Send,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import { sounds } from '../services/sound';
import {
  DeathAnimationStyle,
  updateGameplayPreferences,
  useGameplayPreferences,
} from '../services/controlsService';
import { markAchievementFlag } from '../services/achievementsService';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { CubioTrailerCard } from './CubioTrailerCard';
import { DeathAnimationPreview } from './DeathAnimationPreview';

interface TutorialModalProps {
  onClose: () => void;
  onStartEditorTour?: () => void;
}

interface TutorialStep {
  id: string;
  title: string;
  tag: string;
  description: string;
  icon: React.ElementType;
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to CubioWorkshop',
    tag: 'How to Play',
    description:
      'Jump across obstacles, dodge hazards, beat community maps for world records, and build your own levels for everyone to play.',
    icon: Gamepad2,
  },
  {
    id: 'death',
    title: 'Death Animation Style',
    tag: 'Setup Preference',
    description:
      'Pick how defeats look while playing. Preview both styles below and switch anytime in Settings.',
    icon: Sparkles,
  },
  {
    id: 'shortcuts',
    title: 'Controls & Shortcuts',
    tag: 'Play Faster',
    description:
      'Use these key bindings while playing or creating maps to jump, restart, explore, and test faster.',
    icon: Keyboard,
  },
  {
    id: 'editor',
    title: 'Creating Maps',
    tag: 'Level Editor',
    description:
      'Build courses with terrain, moving platforms, spikes, springs, enemies, and add-ons — then beat your map once to verify and publish it.',
    icon: Hammer,
  },
  {
    id: 'parental',
    title: 'Parental Controls',
    tag: 'Safety & Limits',
    description:
      'Guardians can protect young players with a PIN lock, daily screen-time budgets, bedtime lock hours, and Kid-Safe filters inside Settings.',
    icon: Shield,
  },
  {
    id: 'chat',
    title: 'Cubio Chat & Parties',
    tag: 'Social',
    description:
      'Stay connected with direct messages, group chat rooms, map sharing, and live multiplayer party invites right inside Cubio.',
    icon: MessageSquare,
  },
];

const Keycap: React.FC<{ label: string }> = ({ label }) => (
  <span className="inline-flex items-center justify-center min-w-[34px] px-2.5 py-1 rounded-xl backdrop-blur-xl bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] font-black text-xs shadow-sm">
    {label}
  </span>
);

export const TutorialModal: React.FC<TutorialModalProps> = ({
  onClose,
  onStartEditorTour,
}) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const gameplayPrefs = useGameplayPreferences();

  const handleSelectDeathStyle = (style: DeathAnimationStyle) => {
    sounds.playClick();
    updateGameplayPreferences({ deathAnimationStyle: style });
  };

  const step = TUTORIAL_STEPS[currentStepIndex];
  const StepIcon = step.icon;
  const isLast = currentStepIndex === TUTORIAL_STEPS.length - 1;

  const markComplete = () => {
    try {
      localStorage.setItem('cag_tutorial_seen', 'true');
    } catch {}
    markAchievementFlag('tutorial_complete', true);
  };

  const handleNext = () => {
    sounds.playClick();
    if (isLast) {
      markComplete();
      onClose();
    } else {
      setCurrentStepIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    sounds.playClick();
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  const handleSkip = () => {
    sounds.playClick();
    try {
      localStorage.setItem('cag_tutorial_seen', 'true');
    } catch {}
    onClose();
  };

  return (
    <FullScreenGlassShell
      title={step.title}
      subtitle={`Tutorial - Step ${currentStepIndex + 1} of ${TUTORIAL_STEPS.length}`}
      icon={<StepIcon className="w-5 h-5 text-[#c85a00] dark:text-[#ff9429]" />}
      onBack={handleSkip}
      backLabel="Skip Tutorial"
      zIndexClass="z-65"
      maxWidthClass="max-w-3xl"
    >
      <div className="p-5 sm:p-7 rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 shadow-xl space-y-5 text-[#291002] dark:text-[#ffe6cc]">
        {/* Step nav strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="px-3 py-1 rounded-xl backdrop-blur-xl bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] text-[11px] font-black uppercase tracking-wider">
            {step.tag}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {TUTORIAL_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setCurrentStepIndex(idx);
                }}
                className={`h-2.5 rounded-full transition-all cursor-pointer border ${
                  idx === currentStepIndex
                    ? 'w-8 bg-[#ff9429]/85 dark:bg-[#cc5c00]/90 border-white/60'
                    : 'w-2.5 bg-white/40 dark:bg-white/15 border-white/50 hover:bg-white/65'
                }`}
                aria-label={`Go to ${s.title}`}
              />
            ))}
          </div>
        </div>

        <p className="text-sm sm:text-base font-bold opacity-85 leading-relaxed">
          {step.description}
        </p>

        {/* Step 0: Welcome + Trailer */}
        {step.id === 'welcome' && (
          <div className="space-y-4">
            <CubioTrailerCard variant="settings" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'Play Maps', desc: 'Beat community stages & claim World Records.' },
                { label: 'Build Levels', desc: 'Design, verify, and publish your own courses.' },
                { label: 'Earn Badges', desc: 'Unlock achievements at /achievements.' },
              ].map((card) => (
                <div
                  key={card.label}
                  className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.08] border border-white/55 dark:border-white/20"
                >
                  <div className="text-xs font-black">{card.label}</div>
                  <div className="text-[11px] font-bold opacity-75 mt-1">
                    {card.desc}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 1: Death animation style */}
        {step.id === 'death' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <DeathAnimationPreview
              style="mario"
              selected={gameplayPrefs.deathAnimationStyle === 'mario'}
              onSelect={() => handleSelectDeathStyle('mario')}
            />
            <DeathAnimationPreview
              style="classic"
              selected={gameplayPrefs.deathAnimationStyle === 'classic'}
              onSelect={() => handleSelectDeathStyle('classic')}
            />
          </div>
        )}

        {/* Step 2: Keyboard Shortcuts */}
        {step.id === 'shortcuts' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { keys: ['A', 'D'], alt: 'or Left / Right', desc: 'Run left and right' },
              { keys: ['W', 'Space'], alt: 'or Up Arrow', desc: 'Jump across gaps' },
              { keys: ['R'], alt: 'In play mode', desc: 'Instant restart at spawn' },
              { keys: ['K'], alt: 'On home screen', desc: 'Jump into a random map' },
              { keys: ['F5'], alt: 'or Ctrl+Enter', desc: 'Practice playtest in editor' },
              { keys: ['Shift', 'Enter'], alt: 'In editor', desc: 'Verify run to unlock Publish' },
              { keys: ['Ctrl', 'Z'], alt: 'In editor', desc: 'Undo last block placement' },
              { keys: ['Esc'], alt: 'Anywhere', desc: 'Pause or go back' },
            ].map((row) => (
              <div
                key={row.desc}
                className="p-3 rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-black">{row.desc}</div>
                  <div className="text-[10px] font-bold text-[#6e3512] dark:text-[#f5c493]">
                    {row.alt}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {row.keys.map((k) => (
                    <Keycap key={k} label={k} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Step 3: Creating Maps + Interactive Editor Tour launcher */}
        {step.id === 'editor' && (
          <div className="space-y-4">
            <div className="rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 p-4 space-y-3">
              <div className="text-[11px] font-black uppercase tracking-wider text-[#b34d00] dark:text-[#ffae52]">
                Level Editor Layout Preview
              </div>
              <div className="grid grid-cols-12 gap-2 text-[10px] font-black text-center">
                <div className="col-span-3 p-3 rounded-xl backdrop-blur-xl bg-[#ff9429]/65 dark:bg-[#cc5c00]/65 border border-white/50 text-white dark:text-[#fff4e8]">
                  1. Palette
                  <div className="text-[9px] font-bold mt-1 opacity-90">Blocks, spikes, springs</div>
                </div>
                <div className="col-span-9 p-3 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/20 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-end gap-1.5">
                    <span className="px-2 py-0.5 rounded-lg bg-white/45 dark:bg-white/15 border border-white/55">
                      3. Practice
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/70 border border-white/45 text-white">
                      4. Verify
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border border-white/45 text-white">
                      5. Publish
                    </span>
                  </div>
                  <div className="py-4 rounded-lg border border-dashed border-white/60 dark:border-white/30">
                    2. Build Canvas (click or drag to place tiles)
                  </div>
                </div>
              </div>
            </div>

            {onStartEditorTour && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onStartEditorTour();
                }}
                className="w-full py-3 rounded-2xl backdrop-blur-2xl bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] shadow-md text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Take the Interactive Tour Inside the Level Editor</span>
              </button>
            )}
          </div>
        )}

        {/* Step 4: Parental Controls visual preview */}
        {step.id === 'parental' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { icon: Lock, title: 'PIN Protection', desc: 'Lock safety settings behind a 4-digit parent PIN.' },
              { icon: Clock, title: 'Daily Screen-Time Limit', desc: 'Set daily play budgets and optional bonus minutes.' },
              { icon: Shield, title: 'Kid-Safe Map Filter', desc: 'Limit Explore feeds and block chat or forums if needed.' },
              { icon: Check, title: 'Bedtime Curfew', desc: 'Automatically pause gameplay during chosen night hours.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-4 rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-xl backdrop-blur-xl bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border border-white/50 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-white dark:text-[#fff4e8]" />
                  </div>
                  <div>
                    <div className="text-xs font-black">{item.title}</div>
                    <div className="text-[11px] font-bold opacity-75 mt-0.5">
                      {item.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Step 5: Cubio Chat visual preview */}
        {step.id === 'chat' && (
          <div className="rounded-2xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-white/40 dark:border-white/15 pb-2">
              <div className="flex items-center gap-2 text-xs font-black">
                <Users className="w-4 h-4 text-[#b34d00] dark:text-[#ffae52]" />
                <span>Direct Messages & Group Rooms (/chat)</span>
              </div>
              <span className="px-2 py-0.5 rounded-lg backdrop-blur-xl bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border border-white/50 text-white dark:text-[#fff4e8] text-[10px] font-black">
                Pause Menu Ready
              </span>
            </div>
            <div className="space-y-2 text-xs font-bold">
              <div className="max-w-[80%] p-2.5 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/55 dark:border-white/20">
                Check out my new volcano map — just verified it!
              </div>
              <div className="max-w-[80%] ml-auto p-2.5 rounded-2xl backdrop-blur-xl bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border border-white/50 text-white dark:text-[#fff4e8]">
                Joining your Quick Party right now!
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/55 dark:border-white/20 px-3 py-2 text-[11px] font-bold opacity-80">
              <span className="flex-1">Send a message to unlock the Say Hello! badge...</span>
              <Send className="w-3.5 h-3.5 text-[#b34d00] dark:text-[#ffae52]" />
            </div>
          </div>
        )}

        {/* Footer buttons */}
        <div className="pt-2 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentStepIndex === 0}
            className={`px-5 py-2.5 rounded-2xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.1] border border-white/60 dark:border-white/20 shadow-sm text-xs font-black text-[#291002] dark:text-[#fff4e8] transition flex items-center gap-1.5 ${
              currentStepIndex === 0 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer hover:bg-white/50 dark:hover:bg-white/[0.18]'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="px-6 py-2.5 rounded-2xl backdrop-blur-2xl bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 border border-white/55 dark:border-[#ffae52]/40 shadow-md text-xs font-black text-white dark:text-[#fff4e8] transition flex items-center gap-1.5 cursor-pointer"
          >
            <span>{isLast ? 'Finish Tutorial' : 'Next Step'}</span>
            {isLast ? <Check className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </FullScreenGlassShell>
  );
};
