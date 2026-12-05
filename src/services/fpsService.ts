import { useEffect, useState } from 'react';

export type FpsCapOption = 'auto' | 30 | 60 | 120;
export type LowRamModeOption = 'auto' | 'on' | 'off';

const FPS_STORAGE_KEY = 'cag_fps_cap';
const LOW_RAM_STORAGE_KEY = 'cag_low_ram_mode';

export function getFpsCap(): FpsCapOption {
  try {
    const raw = localStorage.getItem(FPS_STORAGE_KEY);
    if (raw === '30') return 30;
    if (raw === '60') return 60;
    if (raw === '120') return 120;
    return 'auto';
  } catch {
    return 'auto';
  }
}

export function setFpsCap(cap: FpsCapOption): void {
  try {
    localStorage.setItem(FPS_STORAGE_KEY, String(cap));
    window.dispatchEvent(new CustomEvent('cag_fps_update'));
  } catch {}
}

export function useFpsCap(): FpsCapOption {
  const [fpsCap, setFpsCapState] = useState<FpsCapOption>(() => getFpsCap());

  useEffect(() => {
    const sync = () => setFpsCapState(getFpsCap());
    window.addEventListener('cag_fps_update', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('cag_fps_update', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return fpsCap;
}

export function getLowRamMode(): LowRamModeOption {
  try {
    const raw = localStorage.getItem(LOW_RAM_STORAGE_KEY);
    if (raw === 'on' || raw === 'off') return raw;
    return 'auto';
  } catch {
    return 'auto';
  }
}

export function setLowRamMode(mode: LowRamModeOption): void {
  try {
    localStorage.setItem(LOW_RAM_STORAGE_KEY, mode);
    window.dispatchEvent(new CustomEvent('cag_low_ram_update'));
  } catch {}
}

export function isDeviceLowRamHardware(): boolean {
  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined;
    const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined;
    const ua = String(nav.userAgent || '');
    const isChromebook = /\bCrOS\b/i.test(ua);
    if (mem !== undefined && mem <= 4) return true;
    if (isChromebook && (cores === undefined || cores <= 4)) return true;
    if (cores !== undefined && cores <= 2) return true;
    return false;
  } catch {
    return false;
  }
}

export function isLowRamModeActive(): boolean {
  const pref = getLowRamMode();
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  return isDeviceLowRamHardware();
}

export function useLowRamMode(): {
  mode: LowRamModeOption;
  active: boolean;
  hardwareDetected: boolean;
} {
  const [mode, setModeState] = useState<LowRamModeOption>(() => getLowRamMode());
  const hardwareDetected = isDeviceLowRamHardware();

  useEffect(() => {
    const sync = () => setModeState(getLowRamMode());
    window.addEventListener('cag_low_ram_update', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('cag_low_ram_update', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const active = mode === 'on' ? true : mode === 'off' ? false : hardwareDetected;
  return { mode, active, hardwareDetected };
}

export const MIN_GAMEPLAY_SCALE = 0.6;
export const MAX_GAMEPLAY_SCALE = 1.6;
export const DEFAULT_GAMEPLAY_SCALE = 1.0;
const GAMEPLAY_SCALE_STORAGE_KEY = 'cag_gameplay_scale';

export function clampGameplayScale(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_GAMEPLAY_SCALE;
  const clamped = Math.max(MIN_GAMEPLAY_SCALE, Math.min(MAX_GAMEPLAY_SCALE, value));
  return Math.round(clamped * 100) / 100;
}

export function getGameplayScale(): number {
  try {
    const raw = localStorage.getItem(GAMEPLAY_SCALE_STORAGE_KEY);
    if (!raw) return DEFAULT_GAMEPLAY_SCALE;
    const parsed = Number(raw);
    return clampGameplayScale(parsed);
  } catch {
    return DEFAULT_GAMEPLAY_SCALE;
  }
}

export function setGameplayScale(scale: number): void {
  try {
    const next = clampGameplayScale(scale);
    localStorage.setItem(GAMEPLAY_SCALE_STORAGE_KEY, String(next));
    window.dispatchEvent(new CustomEvent('cag_gameplay_scale_update'));
  } catch {}
}

export function useGameplayScale(): number {
  const [scale, setScaleState] = useState<number>(() => getGameplayScale());

  useEffect(() => {
    const sync = () => setScaleState(getGameplayScale());
    window.addEventListener('cag_gameplay_scale_update', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('cag_gameplay_scale_update', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return scale;
}

