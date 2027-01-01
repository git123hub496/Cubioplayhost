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
  <span className="inline-flex items-center justify-center min-w-[34px] px-2.5 py-1 rounded-xl bg-[#ff851b] border-2 border-[#291002] dark:border-[#ffd2a3] outline outline-1 outline-offset-1 outline-[#d96900] text-[#291002] font-black text-xs">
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
      <div className="p-5 sm:p-7 rounded-3xl bg-[#ffc285] dark:bg-[#291002] border-2 border-[#291002] dark:border-[#ffd2a3] outline outline-2 outline-offset-2 outline-[#ff851b] space-y-5 text-[#291002] dark:text-[#ffe6cc]">
        {/* Step nav strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="px-3 py-1 rounded-xl bg-[#ff851b] border-2 border-[#291002] dark:border-[#ffd2a3] text-[#291002] text-[11px] font-black uppercase tracking-wider">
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
                className={`h-2.5 rounded-full transition-all cursor-pointer border border-[#291002] dark:border-[#ffd2a3] ${
                  idx === currentStepIndex
                    ? 'w-8 bg-[#ff851b]'
                    : 'w-2.5 bg-[#f2aa63] dark:bg-[#522409] hover:bg-[#ff9b3d]'
                }`}
                aria-label={`Go to ${s.title}`}
              />
            ))}
          </div>
        </div>

        <p className="text-sm sm:text-base font-bold text-[#471f09] dark:text-[#f7cda3] leading-relaxed">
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
                  className="p-3.5 rounded-2xl bg-[#ffd8b0] dark:bg-[#3d1804] border-2 border-[#291002] dark:border-[#ffad5c]"
                >
                  <div className="text-xs font-black">{card.label}</div>
                  <div className="text-[11px] font-bold text-[#5e2a08] dark:text-[#f5c493] mt-1">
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
                className="p-3 rounded-2xl bg-[#ffd8b0] dark:bg-[#3d1804] border-2 border-[#291002] dark:border-[#ffad5c] flex items-center justify-between gap-3"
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
            <div className="rounded-2xl bg-[#ffd8b0] dark:bg-[#3d1804] border-2 border-[#291002] dark:border-[#ffad5c] p-4 space-y-3">
              <div className="text-[11px] font-black uppercase tracking-wider text-[#9c3f00] dark:text-[#ffad5c]">
                Level Editor Layout Preview
              </div>
              <div className="grid grid-cols-12 gap-2 text-[10px] font-black text-center">
                <div className="col-span-3 p-3 rounded-xl bg-[#ff9b3d] border-2 border-[#291002] text-[#291002]">
                  1. Palette
                  <div className="text-[9px] font-bold mt-1">Blocks, spikes, springs</div>
                </div>
                <div className="col-span-9 p-3 rounded-xl bg-[#ffe8cf] dark:bg-[#522409] border-2 border-[#291002] dark:border-[#ffd2a3] flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-end gap-1.5">
                    <span className="px-2 py-0.5 rounded-lg bg-[#ffd4a8] border border-[#291002] text-[#291002]">
                      3. Practice
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-[#f59e0b] border border-[#291002] text-[#291002]">
                      4. Verify
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-[#ff851b] border border-[#291002] text-[#291002]">
                      5. Publish
                    </span>
                  </div>
                  <div className="py-4 rounded-lg border-2 border-dashed border-[#8c4b1e] dark:border-[#ffad5c]">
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
                className="w-full py-3 rounded-2xl bg-[#ff851b] hover:bg-[#ff9429] border-2 border-[#291002] dark:border-[#ffd2a3] outline outline-2 outline-offset-2 outline-[#ff851b] text-[#291002] text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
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
                  className="p-4 rounded-2xl bg-[#ffd8b0] dark:bg-[#3d1804] border-2 border-[#291002] dark:border-[#ffad5c] flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#ff851b] border-2 border-[#291002] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#291002]" />
                  </div>
                  <div>
                    <div className="text-xs font-black">{item.title}</div>
                    <div className="text-[11px] font-bold text-[#5e2a08] dark:text-[#f5c493] mt-0.5">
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
          <div className="rounded-2xl bg-[#ffd8b0] dark:bg-[#3d1804] border-2 border-[#291002] dark:border-[#ffad5c] p-4 space-y-3">
            <div className="flex items-center justify-between border-b-2 border-[#8c4b1e]/40 pb-2">
              <div className="flex items-center gap-2 text-xs font-black">
                <Users className="w-4 h-4 text-[#c85a00] dark:text-[#ff9429]" />
                <span>Direct Messages & Group Rooms (/chat)</span>
              </div>
              <span className="px-2 py-0.5 rounded-lg bg-[#ff851b] border border-[#291002] text-[#291002] text-[10px] font-black">
                Pause Menu Ready
              </span>
            </div>
            <div className="space-y-2 text-xs font-bold">
              <div className="max-w-[80%] p-2.5 rounded-2xl bg-[#ffe8cf] dark:bg-[#522409] border-2 border-[#291002] dark:border-[#ffad5c]">
                Check out my new volcano map — just verified it!
              </div>
              <div className="max-w-[80%] ml-auto p-2.5 rounded-2xl bg-[#ff851b] border-2 border-[#291002] text-[#291002]">
                Joining your Quick Party right now!
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-[#ffe8cf] dark:bg-[#522409] border-2 border-[#291002] dark:border-[#ffad5c] px-3 py-2 text-[11px] font-bold text-[#6e3512] dark:text-[#f5c493]">
              <span className="flex-1">Send a message to unlock the Say Hello! badge...</span>
              <Send className="w-3.5 h-3.5 text-[#c85a00] dark:text-[#ff9429]" />
            </div>
          </div>
        )}

        {/* Footer buttons */}
        <div className="pt-2 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentStepIndex === 0}
            className={`px-5 py-2.5 rounded-2xl bg-[#ffb066] dark:bg-[#5c2608] border-2 border-[#291002] dark:border-[#ffd2a3] outline outline-2 outline-offset-1 outline-[#c85a00] dark:outline-[#ff851b] text-xs font-black text-[#291002] dark:text-[#ffe6cc] transition flex items-center gap-1.5 ${
              currentStepIndex === 0 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer hover:bg-[#ffbf80]'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="px-6 py-2.5 rounded-2xl bg-[#ff851b] hover:bg-[#ff9429] border-2 border-[#291002] dark:border-[#ffd2a3] outline outline-2 outline-offset-2 outline-[#ff851b] text-xs font-black text-[#291002] transition flex items-center gap-1.5 cursor-pointer"
          >
            <span>{isLast ? 'Finish Tutorial' : 'Next Step'}</span>
            {isLast ? <Check className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </FullScreenGlassShell>
  );
};
