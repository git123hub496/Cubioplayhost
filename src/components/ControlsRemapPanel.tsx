import React, { useEffect, useState } from 'react';
import {
  CONTROLLER_ACTION_LIST,
  ControllerAction,
  DEFAULT_CONTROL_BINDINGS,
  KEYBOARD_ACTION_LIST,
  KeyboardAction,
  formatGamepadButton,
  formatKeyList,
  resetAllControlBindings,
  resetControllerAction,
  resetKeyboardAction,
  setControllerBinding,
  setControllerDpadMovesPlayer,
  setInputCaptureActive,
  setKeyboardBinding,
  setStickDeadzone,
  useControlBindings,
} from '../services/controlsService';
import { useConsoleMode } from '../services/gamepadService';
import { sounds } from '../services/sound';
import { Gamepad2, Keyboard, RotateCcw, SlidersHorizontal } from 'lucide-react';

interface ControlsRemapPanelProps {
  variant?: 'shell' | 'pause';
}

type CaptureTarget =
  | { kind: 'keyboard'; action: KeyboardAction }
  | { kind: 'controller'; action: ControllerAction }
  | null;

function readConnectedGamepadName(): string | null {
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (!pads) return null;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected) {
        return (p.id || 'Game Controller').trim();
      }
    }
  } catch {}
  return null;
}

export const ControlsRemapPanel: React.FC<ControlsRemapPanelProps> = ({
  variant = 'shell',
}) => {
  const bindings = useControlBindings();
  const controllerConnected = useConsoleMode();
  const [gamepadName, setGamepadName] = useState<string | null>(() => readConnectedGamepadName());
  const [capturing, setCapturing] = useState<CaptureTarget>(null);

  const isPause = variant === 'pause';

  useEffect(() => {
    const refreshName = () => setGamepadName(readConnectedGamepadName());
    refreshName();
    window.addEventListener('gamepadconnected', refreshName);
    window.addEventListener('gamepaddisconnected', refreshName);
    return () => {
      window.removeEventListener('gamepadconnected', refreshName);
      window.removeEventListener('gamepaddisconnected', refreshName);
    };
  }, [controllerConnected]);

  // Sync global capture flag so gamepad navigator & gameplay don't react while binding
  useEffect(() => {
    setInputCaptureActive(capturing !== null);
    return () => {
      setInputCaptureActive(false);
    };
  }, [capturing]);

  // Keyboard capture listener
  useEffect(() => {
    if (!capturing || capturing.kind !== 'keyboard') return;
    const action = capturing.action;

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        sounds.playClick();
        setCapturing(null);
        return;
      }
      sounds.playClick();
      setKeyboardBinding(action, e.code);
      setCapturing(null);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [capturing]);

  // Controller button capture loop
  useEffect(() => {
    if (!capturing || capturing.kind !== 'controller') return;
    const action = capturing.action;
    let rafId = 0;
    let initialized = false;
    const prevPressed: boolean[] = [];

    const poll = () => {
      try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const current: boolean[] = new Array(24).fill(false);
        if (pads) {
          for (let i = 0; i < pads.length; i++) {
            const pad = pads[i];
            if (!pad || !pad.connected) continue;
            for (let b = 0; b < Math.min(24, pad.buttons.length); b++) {
              const btn = pad.buttons[b];
              if (btn && (btn.pressed || btn.value > 0.5)) {
                current[b] = true;
              }
            }
          }
        }

        if (!initialized) {
          for (let b = 0; b < current.length; b++) {
            prevPressed[b] = current[b];
          }
          initialized = true;
        } else {
          for (let b = 0; b < current.length; b++) {
            if (current[b] && !prevPressed[b]) {
              sounds.playClick();
              setControllerBinding(action, b);
              setCapturing(null);
              return;
            }
            prevPressed[b] = current[b];
          }
        }
      } catch {}
      rafId = window.requestAnimationFrame(poll);
    };

    const onKeyCancel = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        sounds.playClick();
        setCapturing(null);
      }
    };

    window.addEventListener('keydown', onKeyCancel, true);
    rafId = window.requestAnimationFrame(poll);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyCancel, true);
    };
  }, [capturing]);

  const cardClass = isPause
    ? 'rounded-2xl backdrop-blur-xl bg-white/[0.07] border border-white/15 shadow-lg overflow-hidden'
    : 'rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg overflow-hidden';

  const headerRowClass = isPause
    ? 'px-4 py-3 border-b border-white/15 flex items-center justify-between gap-3 bg-white/[0.04]'
    : 'px-5 py-3.5 border-b border-white/60 dark:border-white/15 flex items-center justify-between gap-3 bg-white/30 dark:bg-white/[0.04]';

  const dividerClass = isPause
    ? 'divide-y divide-white/12'
    : 'divide-y divide-white/50 dark:divide-white/12';

  const titleText = isPause ? 'text-white' : 'text-slate-900 dark:text-white';
  const mutedText = isPause ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300';
  const pillBtnBase = isPause
    ? 'bg-white/12 hover:bg-white/22 border-white/20 text-white'
    : 'bg-white/75 hover:bg-white dark:bg-white/12 dark:hover:bg-white/22 border-white/90 dark:border-white/20 text-slate-900 dark:text-white';

  return (
    <div className="space-y-4">
      {/* Controller Status & General Controller Options */}
      <div className={cardClass}>
        <div className={headerRowClass}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-indigo-500/20 border border-indigo-400/35 text-indigo-500 dark:text-indigo-300 shrink-0">
              <Gamepad2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className={`text-sm font-black flex flex-wrap items-center gap-2 ${titleText}`}>
                <span>Controller</span>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                    controllerConnected
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-200'
                      : isPause
                      ? 'bg-white/10 text-slate-300'
                      : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {controllerConnected ? 'Connected' : 'Not Connected'}
                </span>
              </div>
              <div className={`text-[11px] truncate ${mutedText}`}>
                {controllerConnected
                  ? gamepadName || 'Controller active and ready to remap'
                  : 'Connect a controller or press any button on it to activate'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setCapturing(null);
              resetAllControlBindings();
            }}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${pillBtnBase}`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All</span>
          </button>
        </div>

        <div className={dividerClass}>
          {/* Stick Deadzone */}
          <div className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className={`text-xs sm:text-sm font-bold flex items-center gap-2 ${titleText}`}>
                <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>Stick Deadzone</span>
                <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-sky-500/20 text-sky-700 dark:text-sky-200 tabular-nums">
                  {Math.round(bindings.stickDeadzone * 100)}%
                </span>
              </div>
              <div className={`text-[11px] mt-0.5 ${mutedText}`}>
                Ignore small stick drift below this threshold
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={`text-[10px] font-bold tabular-nums ${mutedText}`}>10%</span>
              <input
                type="range"
                aria-label="Controller Stick Deadzone"
                min={0.1}
                max={0.45}
                step={0.02}
                value={bindings.stickDeadzone}
                onChange={(e) => setStickDeadzone(Number(e.target.value))}
                className="w-28 sm:w-32 accent-indigo-500 cursor-pointer"
              />
              <span className={`text-[10px] font-bold tabular-nums ${mutedText}`}>45%</span>
            </div>
          </div>

          {/* D-Pad Gameplay Movement Toggle */}
          <div className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className={`text-xs sm:text-sm font-bold ${titleText}`}>
                D-Pad Moves Player in Maps
              </div>
              <div className={`text-[11px] mt-0.5 ${mutedText}`}>
                When on, D-Pad steers your cube cleanly without jumping to HUD buttons
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setControllerDpadMovesPlayer(!bindings.controllerDpadMovesPlayer);
              }}
              className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                bindings.controllerDpadMovesPlayer
                  ? 'bg-indigo-600 hover:bg-indigo-500 border-indigo-400 text-white'
                  : pillBtnBase
              }`}
            >
              {bindings.controllerDpadMovesPlayer ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        </div>
      </div>

      {/* Controller Button Remap List */}
      <div className={cardClass}>
        <div className={headerRowClass}>
          <div className="flex items-center gap-2.5 min-w-0">
            <Gamepad2 className="w-4 h-4 text-indigo-400 shrink-0" />
            <div>
              <div className={`text-sm font-black ${titleText}`}>Controller Button Mapping</div>
              <div className={`text-[11px] ${mutedText}`}>
                Click any button pill, then press the button on your controller to bind it
              </div>
            </div>
          </div>
        </div>

        <div className={dividerClass}>
          {CONTROLLER_ACTION_LIST.map((item) => {
            const bound = bindings.controller[item.id];
            const isDefault = bound === DEFAULT_CONTROL_BINDINGS.controller[item.id];
            const isListening =
              capturing?.kind === 'controller' && capturing.action === item.id;

            return (
              <div
                key={item.id}
                className="px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className={`text-xs sm:text-sm font-bold ${titleText}`}>{item.label}</div>
                  <div className={`text-[11px] ${mutedText}`}>{item.description}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isListening ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setControllerBinding(item.id, null);
                          setCapturing(null);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition cursor-pointer ${pillBtnBase}`}
                      >
                        Unbind
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setCapturing(null);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-amber-400/60 bg-amber-500/25 text-amber-200 text-xs font-black animate-pulse cursor-pointer"
                      >
                        Press controller button...
                      </button>
                    </>
                  ) : (
                    <>
                      {!isDefault && (
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            resetControllerAction(item.id);
                          }}
                          title="Reset to default"
                          className={`p-1.5 rounded-xl border transition cursor-pointer ${pillBtnBase}`}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setCapturing({ kind: 'controller', action: item.id });
                        }}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-black min-w-[104px] text-center transition cursor-pointer ${
                          bound !== null
                            ? pillBtnBase
                            : isPause
                            ? 'bg-white/5 border-white/15 text-slate-400 hover:bg-white/12'
                            : 'bg-white/40 dark:bg-white/5 border-white/60 dark:border-white/15 text-slate-500 dark:text-slate-400 hover:bg-white/70'
                        }`}
                      >
                        {formatGamepadButton(bound)}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Keyboard Remap List */}
      <div className={cardClass}>
        <div className={headerRowClass}>
          <div className="flex items-center gap-2.5 min-w-0">
            <Keyboard className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <div className={`text-sm font-black ${titleText}`}>Keyboard Mapping</div>
              <div className={`text-[11px] ${mutedText}`}>
                Click a key pill and press any key to remap (Esc cancels)
              </div>
            </div>
          </div>
        </div>

        <div className={dividerClass}>
          {KEYBOARD_ACTION_LIST.map((item) => {
            const boundCodes = bindings.keyboard[item.id] || [];
            const defCodes = DEFAULT_CONTROL_BINDINGS.keyboard[item.id];
            const isDefault =
              boundCodes.length === defCodes.length &&
              boundCodes.every((c, idx) => c === defCodes[idx]);
            const isListening =
              capturing?.kind === 'keyboard' && capturing.action === item.id;

            return (
              <div
                key={item.id}
                className="px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className={`text-xs sm:text-sm font-bold ${titleText}`}>{item.label}</div>
                  <div className={`text-[11px] ${mutedText}`}>{item.description}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isListening ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setKeyboardBinding(item.id, null);
                          setCapturing(null);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition cursor-pointer ${pillBtnBase}`}
                      >
                        Unbind
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setCapturing(null);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-sky-400/60 bg-sky-500/25 text-sky-200 text-xs font-black animate-pulse cursor-pointer"
                      >
                        Press any key...
                      </button>
                    </>
                  ) : (
                    <>
                      {!isDefault && (
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            resetKeyboardAction(item.id);
                          }}
                          title="Reset to default"
                          className={`p-1.5 rounded-xl border transition cursor-pointer ${pillBtnBase}`}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setCapturing({ kind: 'keyboard', action: item.id });
                        }}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-black min-w-[104px] text-center transition cursor-pointer ${pillBtnBase}`}
                      >
                        {formatKeyList(boundCodes)}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
