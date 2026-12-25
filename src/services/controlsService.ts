import { useEffect, useState } from 'react';

export type KeyboardAction =
  | 'moveLeft'
  | 'moveRight'
  | 'jump'
  | 'moveDown'
  | 'restart'
  | 'pause'
  | 'mute'
  | 'nextMap';

export type ControllerAction =
  | 'jump'
  | 'moveLeft'
  | 'moveRight'
  | 'moveDown'
  | 'restart'
  | 'pause'
  | 'mute'
  | 'nextMap';

export type MobileControlsDefault = 'off' | 'auto' | 'on';
export type MobileControlStyle = 'joystick' | 'side_by_side';
export type DeathAnimationStyle = 'mario' | 'classic';

export interface ControlBindings {
  keyboard: Record<KeyboardAction, string[]>;
  controller: Record<ControllerAction, number | null>;
  stickDeadzone: number;
  controllerDpadMovesPlayer: boolean;
}

export interface GameplayPreferences {
  mobileControlsDefault: MobileControlsDefault;
  mobileControlStyle: MobileControlStyle;
  deathAnimationStyle: DeathAnimationStyle;
  screenShakeEnabled: boolean;
  showControlHints: boolean;
  reducedParticles: boolean;
}

const BINDINGS_STORAGE_KEY = 'cag_control_bindings_v1';
const GAMEPLAY_PREFS_STORAGE_KEY = 'cag_gameplay_prefs_v1';
const BINDINGS_EVENT = 'cag_control_bindings_update';
const PREFS_EVENT = 'cag_gameplay_prefs_update';

export const DEFAULT_CONTROL_BINDINGS: ControlBindings = {
  keyboard: {
    moveLeft: ['KeyA', 'ArrowLeft'],
    moveRight: ['KeyD', 'ArrowRight'],
    jump: ['Space', 'KeyW', 'ArrowUp'],
    moveDown: ['KeyS', 'ArrowDown'],
    restart: ['KeyR'],
    pause: ['KeyP'],
    mute: ['KeyM'],
    nextMap: ['KeyK'],
  },
  controller: {
    jump: 0,
    moveLeft: 14,
    moveRight: 15,
    moveDown: 13,
    restart: 2,
    pause: 9,
    mute: null,
    nextMap: null,
  },
  stickDeadzone: 0.24,
  controllerDpadMovesPlayer: true,
};

export const DEFAULT_GAMEPLAY_PREFERENCES: GameplayPreferences = {
  mobileControlsDefault: 'off',
  mobileControlStyle: 'joystick',
  deathAnimationStyle: 'mario',
  screenShakeEnabled: true,
  showControlHints: true,
  reducedParticles: false,
};

export const KEYBOARD_ACTION_LIST: Array<{
  id: KeyboardAction;
  label: string;
  description: string;
}> = [
  { id: 'moveLeft', label: 'Move Left', description: 'Walk or steer left' },
  { id: 'moveRight', label: 'Move Right', description: 'Walk or steer right' },
  { id: 'jump', label: 'Jump', description: 'Jump or swim upward' },
  { id: 'moveDown', label: 'Crouch / Down', description: 'Dive in water or drop faster' },
  { id: 'restart', label: 'Restart Level', description: 'Reset back to the start of the map' },
  { id: 'pause', label: 'Pause Menu', description: 'Open or close the pause menu' },
  { id: 'mute', label: 'Toggle Sound', description: 'Mute or unmute game audio' },
  { id: 'nextMap', label: 'Play Another Map', description: 'Load another random map' },
];

export const CONTROLLER_ACTION_LIST: Array<{
  id: ControllerAction;
  label: string;
  description: string;
}> = [
  { id: 'jump', label: 'Jump', description: 'Jump or swim upward' },
  { id: 'moveLeft', label: 'Move Left', description: 'Digital button to move left' },
  { id: 'moveRight', label: 'Move Right', description: 'Digital button to move right' },
  { id: 'moveDown', label: 'Crouch / Down', description: 'Digital button to dive down' },
  { id: 'restart', label: 'Restart Level', description: 'Reset back to spawn' },
  { id: 'pause', label: 'Pause Menu', description: 'Open or close the pause menu' },
  { id: 'mute', label: 'Toggle Sound', description: 'Mute or unmute game audio' },
  { id: 'nextMap', label: 'Play Another Map', description: 'Load another random map' },
];

let inputCaptureActive = false;

export function isInputCaptureActive(): boolean {
  return inputCaptureActive;
}

export function setInputCaptureActive(active: boolean): void {
  inputCaptureActive = active;
}

export function formatKeyCode(code: string): string {
  if (!code) return 'Unbound';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'Space';
  if (code === 'ArrowLeft') return 'Left Arrow';
  if (code === 'ArrowRight') return 'Right Arrow';
  if (code === 'ArrowUp') return 'Up Arrow';
  if (code === 'ArrowDown') return 'Down Arrow';
  if (code === 'ShiftLeft') return 'Left Shift';
  if (code === 'ShiftRight') return 'Right Shift';
  if (code === 'ControlLeft') return 'Left Ctrl';
  if (code === 'ControlRight') return 'Right Ctrl';
  if (code === 'AltLeft') return 'Left Alt';
  if (code === 'AltRight') return 'Right Alt';
  if (code === 'Enter') return 'Enter';
  if (code === 'Tab') return 'Tab';
  if (code === 'Backspace') return 'Backspace';
  if (code === 'Slash') return '/';
  if (code === 'Period') return '.';
  if (code === 'Comma') return ',';
  return code;
}

export function formatKeyList(codes: string[]): string {
  if (!codes || codes.length === 0) return 'Unbound';
  return codes.map(formatKeyCode).join(' / ');
}

export function formatGamepadButton(index: number | null): string {
  if (index === null || index === undefined || !Number.isFinite(index)) return 'Unbound';
  switch (index) {
    case 0:
      return 'A / Cross';
    case 1:
      return 'B / Circle';
    case 2:
      return 'X / Square';
    case 3:
      return 'Y / Triangle';
    case 4:
      return 'LB / L1';
    case 5:
      return 'RB / R1';
    case 6:
      return 'LT / L2';
    case 7:
      return 'RT / R2';
    case 8:
      return 'Back / Select';
    case 9:
      return 'Start / Menu';
    case 10:
      return 'L3 (Stick)';
    case 11:
      return 'R3 (Stick)';
    case 12:
      return 'D-Pad Up';
    case 13:
      return 'D-Pad Down';
    case 14:
      return 'D-Pad Left';
    case 15:
      return 'D-Pad Right';
    case 16:
      return 'Home / Guide';
    default:
      return `Button ${index + 1}`;
  }
}

function cloneDefaultBindings(): ControlBindings {
  return {
    keyboard: {
      moveLeft: [...DEFAULT_CONTROL_BINDINGS.keyboard.moveLeft],
      moveRight: [...DEFAULT_CONTROL_BINDINGS.keyboard.moveRight],
      jump: [...DEFAULT_CONTROL_BINDINGS.keyboard.jump],
      moveDown: [...DEFAULT_CONTROL_BINDINGS.keyboard.moveDown],
      restart: [...DEFAULT_CONTROL_BINDINGS.keyboard.restart],
      pause: [...DEFAULT_CONTROL_BINDINGS.keyboard.pause],
      mute: [...DEFAULT_CONTROL_BINDINGS.keyboard.mute],
      nextMap: [...DEFAULT_CONTROL_BINDINGS.keyboard.nextMap],
    },
    controller: { ...DEFAULT_CONTROL_BINDINGS.controller },
    stickDeadzone: DEFAULT_CONTROL_BINDINGS.stickDeadzone,
    controllerDpadMovesPlayer: DEFAULT_CONTROL_BINDINGS.controllerDpadMovesPlayer,
  };
}

export function getControlBindings(): ControlBindings {
  const base = cloneDefaultBindings();
  try {
    const raw = localStorage.getItem(BINDINGS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<ControlBindings>;
    if (parsed.keyboard && typeof parsed.keyboard === 'object') {
      for (const item of KEYBOARD_ACTION_LIST) {
        const val = parsed.keyboard[item.id];
        if (Array.isArray(val)) {
          base.keyboard[item.id] = val.filter((k): k is string => typeof k === 'string' && k.length > 0);
        }
      }
    }
    if (parsed.controller && typeof parsed.controller === 'object') {
      for (const item of CONTROLLER_ACTION_LIST) {
        const val = parsed.controller[item.id];
        if (val === null) {
          base.controller[item.id] = null;
        } else if (typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= 31) {
          base.controller[item.id] = val;
        }
      }
    }
    if (typeof parsed.stickDeadzone === 'number' && Number.isFinite(parsed.stickDeadzone)) {
      base.stickDeadzone = Math.max(0.1, Math.min(0.45, Math.round(parsed.stickDeadzone * 100) / 100));
    }
    if (typeof parsed.controllerDpadMovesPlayer === 'boolean') {
      base.controllerDpadMovesPlayer = parsed.controllerDpadMovesPlayer;
    }
    return base;
  } catch {
    return base;
  }
}

function saveControlBindings(next: ControlBindings): void {
  try {
    localStorage.setItem(BINDINGS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(BINDINGS_EVENT));
  } catch {}
}

export function setKeyboardBinding(action: KeyboardAction, code: string | null): void {
  const current = getControlBindings();
  if (!code) {
    current.keyboard[action] = [];
    saveControlBindings(current);
    return;
  }
  // Remove code from other actions to avoid accidental conflicting triggers
  for (const item of KEYBOARD_ACTION_LIST) {
    if (item.id !== action) {
      current.keyboard[item.id] = current.keyboard[item.id].filter((c) => c !== code);
    }
  }
  current.keyboard[action] = [code];
  saveControlBindings(current);
}

export function resetKeyboardAction(action: KeyboardAction): void {
  const current = getControlBindings();
  const defaults = DEFAULT_CONTROL_BINDINGS.keyboard[action];
  for (const code of defaults) {
    for (const item of KEYBOARD_ACTION_LIST) {
      if (item.id !== action) {
        current.keyboard[item.id] = current.keyboard[item.id].filter((c) => c !== code);
      }
    }
  }
  current.keyboard[action] = [...defaults];
  saveControlBindings(current);
}

export function setControllerBinding(action: ControllerAction, buttonIndex: number | null): void {
  const current = getControlBindings();
  if (buttonIndex !== null) {
    for (const item of CONTROLLER_ACTION_LIST) {
      if (item.id !== action && current.controller[item.id] === buttonIndex) {
        current.controller[item.id] = null;
      }
    }
  }
  current.controller[action] = buttonIndex;
  saveControlBindings(current);
}

export function resetControllerAction(action: ControllerAction): void {
  const current = getControlBindings();
  const defBtn = DEFAULT_CONTROL_BINDINGS.controller[action];
  if (defBtn !== null) {
    for (const item of CONTROLLER_ACTION_LIST) {
      if (item.id !== action && current.controller[item.id] === defBtn) {
        current.controller[item.id] = null;
      }
    }
  }
  current.controller[action] = defBtn;
  saveControlBindings(current);
}

export function setStickDeadzone(deadzone: number): void {
  const current = getControlBindings();
  current.stickDeadzone = Math.max(0.1, Math.min(0.45, Math.round(deadzone * 100) / 100));
  saveControlBindings(current);
}

export function setControllerDpadMovesPlayer(enabled: boolean): void {
  const current = getControlBindings();
  current.controllerDpadMovesPlayer = enabled;
  saveControlBindings(current);
}

export function resetAllControlBindings(): void {
  saveControlBindings(cloneDefaultBindings());
}

export function useControlBindings(): ControlBindings {
  const [bindings, setBindings] = useState<ControlBindings>(() => getControlBindings());

  useEffect(() => {
    const sync = () => setBindings(getControlBindings());
    window.addEventListener(BINDINGS_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(BINDINGS_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return bindings;
}

export function getGameplayPreferences(): GameplayPreferences {
  const base = { ...DEFAULT_GAMEPLAY_PREFERENCES };
  try {
    const raw = localStorage.getItem(GAMEPLAY_PREFS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<GameplayPreferences>;
    if (
      parsed.mobileControlsDefault === 'off' ||
      parsed.mobileControlsDefault === 'auto' ||
      parsed.mobileControlsDefault === 'on'
    ) {
      base.mobileControlsDefault = parsed.mobileControlsDefault;
    }
    if (
      parsed.mobileControlStyle === 'joystick' ||
      parsed.mobileControlStyle === 'side_by_side'
    ) {
      base.mobileControlStyle = parsed.mobileControlStyle;
    }
    if (
      parsed.deathAnimationStyle === 'mario' ||
      parsed.deathAnimationStyle === 'classic'
    ) {
      base.deathAnimationStyle = parsed.deathAnimationStyle;
    }
    if (typeof parsed.screenShakeEnabled === 'boolean') {
      base.screenShakeEnabled = parsed.screenShakeEnabled;
    }
    if (typeof parsed.showControlHints === 'boolean') {
      base.showControlHints = parsed.showControlHints;
    }
    if (typeof parsed.reducedParticles === 'boolean') {
      base.reducedParticles = parsed.reducedParticles;
    }
    return base;
  } catch {
    return base;
  }
}

export function updateGameplayPreferences(partial: Partial<GameplayPreferences>): void {
  const next = { ...getGameplayPreferences(), ...partial };
  try {
    localStorage.setItem(GAMEPLAY_PREFS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PREFS_EVENT));
  } catch {}
}

export function useGameplayPreferences(): GameplayPreferences {
  const [prefs, setPrefs] = useState<GameplayPreferences>(() => getGameplayPreferences());

  useEffect(() => {
    const sync = () => setPrefs(getGameplayPreferences());
    window.addEventListener(PREFS_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PREFS_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return prefs;
}

export function shouldEnableTouchByDefault(): boolean {
  const prefs = getGameplayPreferences();
  if (prefs.mobileControlsDefault === 'on') return true;
  if (prefs.mobileControlsDefault === 'off') return false;
  try {
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints ?? 0) > 0
    );
  } catch {
    return false;
  }
}
