import { useEffect, useState } from 'react';

export type FpsCapOption = 'auto' | 30 | 60 | 120;

const FPS_STORAGE_KEY = 'cag_fps_cap';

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
