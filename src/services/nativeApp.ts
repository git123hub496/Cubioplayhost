import { useEffect, useState } from 'react';

interface CapacitorLike {
  isNativePlatform?: () => boolean;
}

export function isNativeApk(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (document.documentElement.classList.contains('cubio-native-apk')) return true;
  if (document.querySelector('meta[name="ctat-build"]')) return true;
  const cap = (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
  if (cap && typeof cap.isNativePlatform === 'function') {
    try {
      return Boolean(cap.isNativePlatform());
    } catch {
      return false;
    }
  }
  return false;
}

export function useIsMobileOrNative(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return isNativeApk() || window.innerWidth < 768;
  });

  useEffect(() => {
    if (isNativeApk()) {
      setIsMobile(true);
      return;
    }
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  return isMobile;
}
