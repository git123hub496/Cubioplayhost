export interface VersionStatus {
  updateRequired: boolean;
  currentVersion: string;
  currentBuildId: string;
  latestVersion?: string;
  latestBuildId?: string;
}

export const CURRENT_APP_VERSION =
  typeof __CUBIO_APP_VERSION__ !== 'undefined' ? __CUBIO_APP_VERSION__ : '7.0.0';
export const CURRENT_BUILD_ID =
  typeof __CUBIO_BUILD_ID__ !== 'undefined' ? __CUBIO_BUILD_ID__ : 'dev';

export async function checkLatestAppVersion(): Promise<VersionStatus> {
  let swWaiting = false;
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        if (reg.waiting) swWaiting = true;
        reg.update().catch(() => {});
      }
    }
  } catch {}

  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache',
      },
    });
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json') || contentType.includes('text/plain') || !contentType) {
        const data = (await res.json()) as { version?: unknown; buildId?: unknown };
        const latestVersion = typeof data?.version === 'string' ? data.version.trim() : '';
        const latestBuildId = typeof data?.buildId === 'string' ? data.buildId.trim() : '';
        if (latestBuildId && latestVersion) {
          const mismatch =
            latestBuildId !== CURRENT_BUILD_ID || latestVersion !== CURRENT_APP_VERSION;
          return {
            updateRequired: mismatch || swWaiting,
            currentVersion: CURRENT_APP_VERSION,
            currentBuildId: CURRENT_BUILD_ID,
            latestVersion,
            latestBuildId,
          };
        }
      }
    }
  } catch {}

  return {
    updateRequired: swWaiting,
    currentVersion: CURRENT_APP_VERSION,
    currentBuildId: CURRENT_BUILD_ID,
  };
}

export function subscribeAppVersionUpdates(onUpdateRequired: (status: VersionStatus) => void): () => void {
  let cancelled = false;
  let lastNotified = false;

  const runCheck = async () => {
    const status = await checkLatestAppVersion();
    if (!cancelled && status.updateRequired && !lastNotified) {
      lastNotified = true;
      onUpdateRequired(status);
    }
  };

  const initialTimer = window.setTimeout(() => {
    void runCheck();
  }, 4000);

  const intervalId = window.setInterval(() => {
    void runCheck();
  }, 60_000);

  const onFocus = () => {
    void runCheck();
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      void runCheck();
    }
  };

  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onVisibilityChange);

  let swControllerListener: (() => void) | null = null;
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    swControllerListener = () => {
      if (!cancelled && !lastNotified) {
        lastNotified = true;
        onUpdateRequired({
          updateRequired: true,
          currentVersion: CURRENT_APP_VERSION,
          currentBuildId: CURRENT_BUILD_ID,
        });
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', swControllerListener);
  }

  return () => {
    cancelled = true;
    window.clearTimeout(initialTimer);
    window.clearInterval(intervalId);
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (swControllerListener && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.removeEventListener('controllerchange', swControllerListener);
    }
  };
}

export async function refreshForLatestVersion(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
    }
  } catch {}
  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.includes('workbox') || k.includes('precache'))
          .map((k) => caches.delete(k).catch(() => false))
      );
    }
  } catch {}
  window.location.reload();
}
