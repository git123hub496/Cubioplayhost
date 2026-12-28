import { useEffect, useState } from 'react';

export interface ExperimentalSettings {
  arModeEnabled: boolean;
}

const EXPERIMENTAL_STORAGE_KEY = 'cag_experimental_settings_v1';
const EXPERIMENTAL_EVENT = 'cag_experimental_settings_update';

export const DEFAULT_EXPERIMENTAL_SETTINGS: ExperimentalSettings = {
  arModeEnabled: false,
};

export function getExperimentalSettings(): ExperimentalSettings {
  try {
    const raw = localStorage.getItem(EXPERIMENTAL_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_EXPERIMENTAL_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ExperimentalSettings>;
    return {
      arModeEnabled: Boolean(parsed.arModeEnabled),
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
