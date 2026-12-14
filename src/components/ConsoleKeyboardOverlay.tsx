import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Delete, CornerDownLeft, ArrowUp, X } from 'lucide-react';
import { readGamepadSnapshot, setConsoleKeyboardOpen } from '../services/gamepadService';
import { sounds } from '../services/sound';

interface ConsoleKeyboardOverlayProps {
  enabled: boolean;
}

type EditableTarget = HTMLInputElement | HTMLTextAreaElement;

interface KeyDef {
  id: string;
  label: string;
  action: 'char' | 'shift' | 'symbols' | 'space' | 'backspace' | 'clear' | 'done';
  value?: string;
  flexClass?: string;
}

const EDITABLE_INPUT_TYPES = new Set([
  '',
  'text',
  'search',
  'url',
  'email',
  'password',
  'number',
  'tel',
]);

const ROW_NUMBERS: string[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '_'];
const ROW_ALPHA_1: string[] = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
const ROW_ALPHA_2: string[] = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', "'"];
const ROW_ALPHA_3: string[] = ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '?'];

const ROW_SYM_1: string[] = ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')'];
const ROW_SYM_2: string[] = ['+', '=', '/', '\\', ':', ';', '"', '<', '>', '_'];
const ROW_SYM_3: string[] = ['[', ']', '{', '}', '~', '`', '|', ',', '.', '?'];

function isEditableTarget(node: EventTarget | null): node is EditableTarget {
  if (!(node instanceof HTMLElement)) return false;
  if (node.closest('[data-console-keyboard="true"]')) return false;
  if (node instanceof HTMLTextAreaElement) {
    return !node.disabled && !node.readOnly;
  }
  if (node instanceof HTMLInputElement) {
    if (node.disabled || node.readOnly) return false;
    const type = (node.getAttribute('type') || 'text').toLowerCase();
    return EDITABLE_INPUT_TYPES.has(type);
  }
  return false;
}

function getTargetLabel(el: EditableTarget): string {
  const placeholder = el.getAttribute('placeholder')?.trim();
  const aria = el.getAttribute('aria-label')?.trim();
  if (aria) return aria;
  if (placeholder) return placeholder;
  if (el instanceof HTMLTextAreaElement) return 'Text Area';
  const type = (el.getAttribute('type') || 'text').toLowerCase();
  if (type === 'password') return 'Password Input';
  if (type === 'number') return 'Number Input';
  return 'Text Input';
}

function setNativeInputValue(el: EditableTarget, nextValue: string, nextCursor?: number) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor?.set) {
    descriptor.set.call(el, nextValue);
  } else {
    el.value = nextValue;
  }
  if (typeof nextCursor === 'number') {
    try {
      el.setSelectionRange(nextCursor, nextCursor);
    } catch {}
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

export const ConsoleKeyboardOverlay: React.FC<ConsoleKeyboardOverlayProps> = ({ enabled }) => {
  const [targetEl, setTargetEl] = useState<EditableTarget | null>(null);
  const [previewText, setPreviewText] = useState('');
  const [isPassword, setIsPassword] = useState(false);
  const [targetLabel, setTargetLabel] = useState('Text Input');
  const [shiftActive, setShiftActive] = useState(false);
  const [symbolsActive, setSymbolsActive] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ row: number; col: number }>({ row: 1, col: 0 });

  const targetRef = useRef<EditableTarget | null>(null);
  targetRef.current = targetEl;

  const openForElement = useCallback((el: EditableTarget) => {
    setTargetEl(el);
    setPreviewText(el.value || '');
    setIsPassword(el instanceof HTMLInputElement && el.type.toLowerCase() === 'password');
    setTargetLabel(getTargetLabel(el));
    setCursorPos({ row: 1, col: 0 });
  }, []);

  const closeKeyboard = useCallback(() => {
    const el = targetRef.current;
    if (el && document.body.contains(el)) {
      try {
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } catch {}
      try {
        el.blur();
      } catch {}
    }
    setTargetEl(null);
    setShiftActive(false);
    setSymbolsActive(false);
  }, []);

  useEffect(() => {
    setConsoleKeyboardOpen(Boolean(enabled && targetEl));
    return () => {
      setConsoleKeyboardOpen(false);
    };
  }, [enabled, targetEl]);

  useEffect(() => {
    if (!enabled) {
      setTargetEl(null);
      return;
    }

    const handleActivate = (e: Event) => {
      const target = e.target;
      if (isEditableTarget(target)) {
        openForElement(target);
      }
    };

    document.addEventListener('click', handleActivate, true);
    document.addEventListener('focusin', handleActivate, true);
    return () => {
      document.removeEventListener('click', handleActivate, true);
      document.removeEventListener('focusin', handleActivate, true);
    };
  }, [enabled, openForElement]);

  // Close cleanly if target disconnects or Escape key is pressed
  useEffect(() => {
    if (!targetEl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeKeyboard();
      }
    };
    const checkConnected = window.setInterval(() => {
      if (targetRef.current && !document.body.contains(targetRef.current)) {
        setTargetEl(null);
      }
    }, 400);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearInterval(checkConnected);
    };
  }, [targetEl, closeKeyboard]);

  const rows: KeyDef[][] = useMemo(() => {
    const toCharKeys = (chars: string[], uppercase: boolean): KeyDef[] =>
      chars.map((ch) => {
        const out = uppercase ? ch.toUpperCase() : ch;
        return {
          id: `char-${out}`,
          label: out,
          action: 'char',
          value: out,
        };
      });

    const row1 = symbolsActive ? ROW_SYM_1 : ROW_ALPHA_1;
    const row2 = symbolsActive ? ROW_SYM_2 : ROW_ALPHA_2;
    const row3 = symbolsActive ? ROW_SYM_3 : ROW_ALPHA_3;

    return [
      toCharKeys(ROW_NUMBERS, false),
      toCharKeys(row1, !symbolsActive && shiftActive),
      toCharKeys(row2, !symbolsActive && shiftActive),
      toCharKeys(row3, !symbolsActive && shiftActive),
      [
        {
          id: 'act-shift',
          label: shiftActive ? 'Shift On' : 'Shift',
          action: 'shift',
          flexClass: 'px-3',
        },
        {
          id: 'act-sym',
          label: symbolsActive ? 'ABC' : 'Symbols',
          action: 'symbols',
          flexClass: 'px-3',
        },
        {
          id: 'act-space',
          label: 'Space',
          action: 'space',
          flexClass: 'flex-1 min-w-[110px]',
        },
        {
          id: 'act-back',
          label: 'Back',
          action: 'backspace',
          flexClass: 'px-3',
        },
        {
          id: 'act-clear',
          label: 'Clear',
          action: 'clear',
          flexClass: 'px-3',
        },
        {
          id: 'act-done',
          label: 'Done',
          action: 'done',
          flexClass: 'px-4',
        },
      ],
    ];
  }, [shiftActive, symbolsActive]);

  const handleBackspace = useCallback(() => {
    const el = targetRef.current;
    if (!el) return;
    const val = el.value || '';
    if (!val) return;
    let start = val.length;
    let end = val.length;
    try {
      if (typeof el.selectionStart === 'number') start = el.selectionStart;
      if (typeof el.selectionEnd === 'number') end = el.selectionEnd;
    } catch {}
    let next = val;
    let nextCursor = val.length;
    if (start !== end) {
      next = val.slice(0, start) + val.slice(end);
      nextCursor = start;
    } else if (start > 0) {
      next = val.slice(0, start - 1) + val.slice(start);
      nextCursor = start - 1;
    }
    setNativeInputValue(el, next, nextCursor);
    setPreviewText(el.value);
  }, []);

  const activateKey = useCallback(
    (key: KeyDef) => {
      const el = targetRef.current;
      if (!el) return;
      sounds.playClick();

      if (key.action === 'done') {
        closeKeyboard();
        return;
      }
      if (key.action === 'shift') {
        setShiftActive((s) => !s);
        return;
      }
      if (key.action === 'symbols') {
        setSymbolsActive((s) => !s);
        return;
      }
      if (key.action === 'clear') {
        setNativeInputValue(el, '', 0);
        setPreviewText(el.value);
        return;
      }
      if (key.action === 'backspace') {
        handleBackspace();
        return;
      }

      const charToInsert = key.action === 'space' ? ' ' : key.value || '';
      if (!charToInsert) return;

      const val = el.value || '';
      let start = val.length;
      let end = val.length;
      try {
        if (typeof el.selectionStart === 'number') start = el.selectionStart;
        if (typeof el.selectionEnd === 'number') end = el.selectionEnd;
      } catch {}

      const next = val.slice(0, start) + charToInsert + val.slice(end);
      setNativeInputValue(el, next, start + charToInsert.length);
      setPreviewText(el.value);
    },
    [closeKeyboard, handleBackspace]
  );

  // Refs for gamepad loop so we don't restart RAF every keystroke
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const cursorRef = useRef(cursorPos);
  cursorRef.current = cursorPos;
  const activateKeyRef = useRef(activateKey);
  activateKeyRef.current = activateKey;
  const handleBackspaceRef = useRef(handleBackspace);
  handleBackspaceRef.current = handleBackspace;
  const closeKeyboardRef = useRef(closeKeyboard);
  closeKeyboardRef.current = closeKeyboard;

  useEffect(() => {
    if (!enabled || !targetEl) return;

    let rafId = 0;
    let armedA = false;
    let armedB = false;
    let armedX = false;
    let prevA = true;
    let prevB = true;
    let prevX = true;
    let activeDir: 'up' | 'down' | 'left' | 'right' | null = null;
    let dirHeldSince = 0;
    let lastRepeatAt = 0;

    const moveCursor = (dir: 'up' | 'down' | 'left' | 'right') => {
      const grid = rowsRef.current;
      const cur = cursorRef.current;
      const curRow = Math.max(0, Math.min(grid.length - 1, cur.row));
      const curCol = Math.max(0, Math.min(grid[curRow].length - 1, cur.col));

      let nextRow = curRow;
      let nextCol = curCol;

      if (dir === 'left') {
        nextCol = curCol > 0 ? curCol - 1 : grid[curRow].length - 1;
      } else if (dir === 'right') {
        nextCol = curCol < grid[curRow].length - 1 ? curCol + 1 : 0;
      } else if (dir === 'up') {
        nextRow = curRow > 0 ? curRow - 1 : grid.length - 1;
        const fromDen = Math.max(1, grid[curRow].length - 1);
        const toDen = Math.max(1, grid[nextRow].length - 1);
        nextCol = Math.min(
          grid[nextRow].length - 1,
          Math.max(0, Math.round((curCol / fromDen) * toDen))
        );
      } else if (dir === 'down') {
        nextRow = curRow < grid.length - 1 ? curRow + 1 : 0;
        const fromDen = Math.max(1, grid[curRow].length - 1);
        const toDen = Math.max(1, grid[nextRow].length - 1);
        nextCol = Math.min(
          grid[nextRow].length - 1,
          Math.max(0, Math.round((curCol / fromDen) * toDen))
        );
      }

      setCursorPos({ row: nextRow, col: nextCol });
    };

    const tick = (now: number) => {
      const snap = readGamepadSnapshot();
      if (!snap.connected) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      if (!snap.jumpA) armedA = true;
      if (!snap.backB) armedB = true;
      if (!snap.buttonX) armedX = true;

      let nextDir: 'up' | 'down' | 'left' | 'right' | null = null;
      if (snap.dpadUp) nextDir = 'up';
      else if (snap.dpadDown) nextDir = 'down';
      else if (snap.dpadLeft) nextDir = 'left';
      else if (snap.dpadRight) nextDir = 'right';
      else if (snap.moveY < -0.55) nextDir = 'up';
      else if (snap.moveY > 0.55) nextDir = 'down';
      else if (snap.moveX < -0.55) nextDir = 'left';
      else if (snap.moveX > 0.55) nextDir = 'right';

      if (nextDir) {
        if (nextDir !== activeDir) {
          activeDir = nextDir;
          dirHeldSince = now;
          lastRepeatAt = now;
          moveCursor(nextDir);
        } else if (now - dirHeldSince >= 310 && now - lastRepeatAt >= 105) {
          lastRepeatAt = now;
          moveCursor(nextDir);
        }
      } else {
        activeDir = null;
      }

      if (armedA && snap.jumpA && !prevA) {
        const grid = rowsRef.current;
        const r = Math.max(0, Math.min(grid.length - 1, cursorRef.current.row));
        const c = Math.max(0, Math.min(grid[r].length - 1, cursorRef.current.col));
        const key = grid[r][c];
        if (key) {
          activateKeyRef.current(key);
        }
      }

      if (armedX && snap.buttonX && !prevX) {
        sounds.playClick();
        handleBackspaceRef.current();
      }

      if (armedB && snap.backB && !prevB) {
        sounds.playClick();
        closeKeyboardRef.current();
        return;
      }

      prevA = snap.jumpA;
      prevB = snap.backB;
      prevX = snap.buttonX;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [enabled, targetEl]);

  if (!enabled || !targetEl) return null;

  const maskedPreview = isPassword ? '*'.repeat(previewText.length) : previewText;

  return (
    <div
      data-console-keyboard="true"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[110] w-[min(96vw,580px)] rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-slate-950/60 border border-white/70 dark:border-white/20 shadow-2xl p-3 sm:p-3.5 text-slate-900 dark:text-white space-y-2.5 select-none"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="min-w-0 flex-1 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/[0.08] border border-white/55 dark:border-white/15 px-3 py-1.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider opacity-70 shrink-0">
            {targetLabel}
          </span>
          <span className="text-xs font-mono font-bold truncate">
            {maskedPreview || 'Empty'}
          </span>
        </div>
        <button
          type="button"
          onClick={closeKeyboard}
          className="p-2 rounded-xl backdrop-blur-xl bg-white/35 hover:bg-white/55 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border border-white/55 dark:border-white/15 cursor-pointer shrink-0 transition"
          title="Close keyboard (B)"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-1.5">
        {rows.map((rowKeys, rIdx) => (
          <div key={rIdx} className="flex items-center justify-center gap-1">
            {rowKeys.map((key, cIdx) => {
              const selected = cursorPos.row === rIdx && cursorPos.col === cIdx;
              const isActionDone = key.action === 'done';
              const isShiftOn = key.action === 'shift' && shiftActive;
              const isSymOn = key.action === 'symbols' && symbolsActive;
              return (
                <button
                  key={key.id}
                  type="button"
                  onMouseEnter={() => setCursorPos({ row: rIdx, col: cIdx })}
                  onClick={() => activateKey(key)}
                  className={`h-9 ${
                    key.flexClass || 'flex-1 min-w-0'
                  } rounded-xl backdrop-blur-xl border text-xs font-black inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                    selected
                      ? 'bg-sky-500/80 text-white border-sky-200 ring-2 ring-sky-300 shadow-md scale-[1.03]'
                      : isActionDone
                        ? 'bg-emerald-500/40 hover:bg-emerald-500/55 border-emerald-300/55 text-slate-950 dark:text-white'
                        : isShiftOn || isSymOn
                          ? 'bg-indigo-500/40 hover:bg-indigo-500/55 border-indigo-300/55'
                          : 'bg-white/35 hover:bg-white/55 dark:bg-white/[0.09] dark:hover:bg-white/[0.18] border-white/60 dark:border-white/20'
                  }`}
                >
                  {key.action === 'shift' && <ArrowUp className="w-3.5 h-3.5" />}
                  {key.action === 'backspace' && <Delete className="w-3.5 h-3.5" />}
                  {key.action === 'done' && <CornerDownLeft className="w-3.5 h-3.5" />}
                  <span className="truncate">{key.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] font-bold opacity-75">
        <span>D-Pad: Move</span>
        <span>A: Select Key</span>
        <span>X: Backspace</span>
        <span>B: Close</span>
      </div>
    </div>
  );
};
