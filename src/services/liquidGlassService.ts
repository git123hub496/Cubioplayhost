import { useEffect, useState } from 'react';

export type AppleLiquidGlassPlatform = 'Mac' | 'iPad' | 'iPhone' | null;

const LIQUID_GLASS_STORAGE_KEY = 'cag_liquid_glass_enabled_v1';
const LIQUID_GLASS_EVENT = 'cag_liquid_glass_update';

export function getAppleLiquidGlassPlatform(): AppleLiquidGlassPlatform {
  if (typeof navigator === 'undefined') return null;
  try {
    const ua = String(navigator.userAgent || '');
    const platform = String(navigator.platform || '');
    const touchPoints = Number(navigator.maxTouchPoints || 0);
    const uaDataPlatform = String(
      (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || ''
    );

    // Strictly exclude non-Apple operating systems even if spoofed partially.
    if (/\b(Android|Windows|Win32|Win64|CrOS|Linux)\b/i.test(ua) && !/\b(iPhone|iPad|iPod)\b/i.test(ua)) {
      return null;
    }

    if (/\biPad\b/i.test(ua) || (/^MacIntel$/i.test(platform) && touchPoints > 1)) {
      return 'iPad';
    }
    if (/\biPhone\b|\biPod\b/i.test(ua)) {
      return 'iPhone';
    }
    if (uaDataPlatform === 'iOS') {
      return /\biPad\b/i.test(ua) ? 'iPad' : 'iPhone';
    }
    if (
      uaDataPlatform === 'macOS' ||
      /\bMacintosh\b|\bMac OS X\b/i.test(ua) ||
      /^Mac/i.test(platform)
    ) {
      return 'Mac';
    }
    return null;
  } catch {
    return null;
  }
}

export function isAppleLiquidGlassDevice(): boolean {
  return getAppleLiquidGlassPlatform() !== null;
}

export function getLiquidGlassPreference(): boolean {
  try {
    const raw = localStorage.getItem(LIQUID_GLASS_STORAGE_KEY);
    if (raw === 'false' || raw === '0' || raw === 'off') return false;
    return true;
  } catch {
    return true;
  }
}

export function isLiquidGlassActive(): boolean {
  return isAppleLiquidGlassDevice() && getLiquidGlassPreference();
}

export function syncLiquidGlassRootClass(): boolean {
  const active = isLiquidGlassActive();
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('cubio-liquid-glass', active);
    document.documentElement.dataset.liquidGlass = active ? 'on' : 'fallback';
  }
  return active;
}

export const syncLiquidGlassDocumentState = syncLiquidGlassRootClass;

export function setLiquidGlassPreference(enabled: boolean): void {
  try {
    localStorage.setItem(LIQUID_GLASS_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {}
  syncLiquidGlassRootClass();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LIQUID_GLASS_EVENT));
  }
}

export function useLiquidGlass(): {
  active: boolean;
  enabled: boolean;
  supported: boolean;
  platform: AppleLiquidGlassPlatform;
  setEnabled: (enabled: boolean) => void;
} {
  const platform = getAppleLiquidGlassPlatform();
  const supported = platform !== null;
  const [enabled, setEnabledState] = useState<boolean>(() => getLiquidGlassPreference());

  useEffect(() => {
    syncLiquidGlassRootClass();
    const sync = () => {
      setEnabledState(getLiquidGlassPreference());
      syncLiquidGlassRootClass();
    };
    window.addEventListener(LIQUID_GLASS_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(LIQUID_GLASS_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return {
    active: supported && enabled,
    enabled,
    supported,
    platform,
    setEnabled: setLiquidGlassPreference,
  };
}
