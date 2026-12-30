import { useEffect, useState } from 'react';

export const MIN_AR_PLAYERS = 1;
export const MAX_AR_PLAYERS = 6;

export interface ExperimentalSettings {
  arModeEnabled: boolean;
  arPlayerCount: number; // 1..6 people sharing one device & one screen
  aiLabEnabled: boolean; // Cubio AI Lab trainer (/ai/lab)
}

const EXPERIMENTAL_STORAGE_KEY = 'cag_experimental_settings_v1';
const EXPERIMENTAL_EVENT = 'cag_experimental_settings_update';

export const DEFAULT_EXPERIMENTAL_SETTINGS: ExperimentalSettings = {
  arModeEnabled: false,
  arPlayerCount: 1,
  aiLabEnabled: false,
};

function clampPlayerCount(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.max(MIN_AR_PLAYERS, Math.min(MAX_AR_PLAYERS, Math.round(n)));
}

export function getExperimentalSettings(): ExperimentalSettings {
  try {
    const raw = localStorage.getItem(EXPERIMENTAL_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_EXPERIMENTAL_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ExperimentalSettings>;
    return {
      arModeEnabled: Boolean(parsed.arModeEnabled),
      arPlayerCount: clampPlayerCount(parsed.arPlayerCount),
      aiLabEnabled: Boolean(parsed.aiLabEnabled),
    };
  } catch {
    return { ...DEFAULT_EXPERIMENTAL_SETTINGS };
  }
}

export function setArModeEnabled(enabled: boolean): void {
  const next: ExperimentalSettings = {
    ...getExperimentalSettings(),
    arModeEnabled: Boolean(enabled),
  };
  try {
    localStorage.setItem(EXPERIMENTAL_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EXPERIMENTAL_EVENT, { detail: next }));
  } catch {}
}

export function setArPlayerCount(count: number): void {
  const next: ExperimentalSettings = {
    ...getExperimentalSettings(),
    arPlayerCount: clampPlayerCount(count),
  };
  try {
    localStorage.setItem(EXPERIMENTAL_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EXPERIMENTAL_EVENT, { detail: next }));
  } catch {}
}

export function setAiLabEnabled(enabled: boolean): void {
  const next: ExperimentalSettings = {
    ...getExperimentalSettings(),
    aiLabEnabled: Boolean(enabled),
  };
  try {
    localStorage.setItem(EXPERIMENTAL_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EXPERIMENTAL_EVENT, { detail: next }));
  } catch {}
}

export function useExperimentalSettings(): ExperimentalSettings {
  const [settings, setSettings] = useState<ExperimentalSettings>(() =>
    getExperimentalSettings()
  );

  useEffect(() => {
    const sync = () => {
      setSettings(getExperimentalSettings());
    };
    window.addEventListener(EXPERIMENTAL_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EXPERIMENTAL_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return settings;
}
