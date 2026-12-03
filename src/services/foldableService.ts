import { useEffect, useState } from 'react';

export type FoldableModeOption = 'auto' | 'on' | 'off';

export interface FoldableViewportInfo {
  mode: FoldableModeOption;
  hardwareFolded: boolean;
  isFolded: boolean;
  topHeightPx: number | null;
  hingeHeightPx: number;
  setMode: (mode: FoldableModeOption) => void;
  toggleQuick: () => void;
}

interface ViewportSegmentRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface DevicePostureLike {
  type?: string;
  addEventListener?: (type: string, listener: EventListener) => void;
  removeEventListener?: (type: string, listener: EventListener) => void;
}

const FOLDABLE_MODE_STORAGE_KEY = 'cubio_foldable_mode_v1';
const FOLDABLE_CHANGED_EVENT = 'cubio_foldable_mode_changed';

export function getFoldableMode(): FoldableModeOption {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = localStorage.getItem(FOLDABLE_MODE_STORAGE_KEY);
    if (raw === 'on' || raw === 'off' || raw === 'auto') {
      return raw;
    }
  } catch {
    // ignore storage access errors
  }
  return 'auto';
}

export function setFoldableMode(mode: FoldableModeOption): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FOLDABLE_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage access errors
  }
  syncFoldableDocumentAttributes();
  window.dispatchEvent(new CustomEvent(FOLDABLE_CHANGED_EVENT, { detail: mode }));
}

function readHardwareFoldSnapshot(): {
  hardwareFolded: boolean;
  topHeightPx: number | null;
  hingeHeightPx: number;
} {
  if (typeof window === 'undefined') {
    return { hardwareFolded: false, topHeightPx: null, hingeHeightPx: 0 };
  }

  let topHeightPx: number | null = null;
  let hingeHeightPx = 0;
  let hasStackedSegments = false;
  let hasSideBySideSegments = false;

  try {
    const winWithViewport = window as unknown as {
      viewport?: { segments?: ViewportSegmentRect[] | null };
    };
    const segments = winWithViewport.viewport?.segments;
    if (Array.isArray(segments) && segments.length === 2) {
      const sortedByTop = [...segments].sort((a, b) => a.top - b.top);
      const upper = sortedByTop[0];
      const lower = sortedByTop[1];
      if (lower.top > upper.top + Math.max(24, upper.height * 0.45)) {
        hasStackedSegments = true;
        topHeightPx = Math.max(140, Math.round(upper.height));
        hingeHeightPx = Math.max(0, Math.round(lower.top - (upper.top + upper.height)));
      } else if (Math.abs(segments[1].left - segments[0].left) > 40) {
        hasSideBySideSegments = true;
      }
    }
  } catch {
    // ignore Viewport Segments API errors
  }

  let postureFolded = false;
  try {
    const navWithPosture = navigator as unknown as {
      devicePosture?: DevicePostureLike;
    };
    if (navWithPosture.devicePosture?.type === 'folded') {
      postureFolded = true;
    }
  } catch {
    // ignore Device Posture API errors
  }

  if (!postureFolded) {
    try {
      if (window.matchMedia && window.matchMedia('(device-posture: folded)').matches) {
        postureFolded = true;
      }
    } catch {
      // ignore unsupported media query errors
    }
  }

  if (!hasStackedSegments) {
    try {
      if (
        window.matchMedia &&
        window.matchMedia('(vertical-viewport-segments: 2)').matches
      ) {
        hasStackedSegments = true;
      }
    } catch {
      // ignore unsupported media query errors
    }
  }

  // L-shape / Flex posture occurs when the device has stacked vertical segments
  // or reports folded posture without being held side-by-side like a vertical book.
  const hardwareFolded =
    hasStackedSegments || (postureFolded && !hasSideBySideSegments);

  return {
    hardwareFolded,
    topHeightPx,
    hingeHeightPx,
  };
}

export function syncFoldableDocumentAttributes(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const root = document.documentElement;
  const mode = getFoldableMode();
  const hw = readHardwareFoldSnapshot();
  const isConsoleMode = root.classList.contains('console-mode');
  const isFolded = mode === 'on' ? true : mode === 'off' ? false : hw.hardwareFolded;
  const shouldEnable = isFolded && !isConsoleMode;

  if (root.classList.contains('foldable-mode') !== shouldEnable) {
    root.classList.toggle('foldable-mode', shouldEnable);
  }

  if (shouldEnable) {
    if (hw.topHeightPx !== null) {
      root.style.setProperty('--foldable-top-h', `${hw.topHeightPx}px`);
    } else {
      root.style.removeProperty('--foldable-top-h');
    }
    root.style.setProperty('--foldable-hinge-h', `${hw.hingeHeightPx}px`);
  } else {
    root.style.removeProperty('--foldable-top-h');
    root.style.removeProperty('--foldable-hinge-h');
  }
}

export function startFoldableLayoutSync(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const refresh = () => {
    syncFoldableDocumentAttributes();
  };

  refresh();

  window.addEventListener('resize', refresh);
  window.addEventListener('orientationchange', refresh);
  window.addEventListener(FOLDABLE_CHANGED_EVENT, refresh as EventListener);

  const posture = (
    navigator as unknown as { devicePosture?: DevicePostureLike }
  ).devicePosture;
  posture?.addEventListener?.('change', refresh);

  let postureMq: MediaQueryList | null = null;
  let segmentsMq: MediaQueryList | null = null;
  try {
    postureMq = window.matchMedia('(device-posture: folded)');
    postureMq.addEventListener?.('change', refresh);
  } catch {
    postureMq = null;
  }
  try {
    segmentsMq = window.matchMedia('(vertical-viewport-segments: 2)');
    segmentsMq.addEventListener?.('change', refresh);
  } catch {
    segmentsMq = null;
  }

  let observer: MutationObserver | null = null;
  try {
    observer = new MutationObserver(() => {
      refresh();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
  } catch {
    observer = null;
  }

  return () => {
    window.removeEventListener('resize', refresh);
    window.removeEventListener('orientationchange', refresh);
    window.removeEventListener(FOLDABLE_CHANGED_EVENT, refresh as EventListener);
    posture?.removeEventListener?.('change', refresh);
    postureMq?.removeEventListener?.('change', refresh);
    segmentsMq?.removeEventListener?.('change', refresh);
    observer?.disconnect();
  };
}

export function useFoldableState(): FoldableViewportInfo {
  const [mode, setModeState] = useState<FoldableModeOption>(() => getFoldableMode());
  const [hw, setHw] = useState(() => readHardwareFoldSnapshot());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const refresh = () => {
      setModeState(getFoldableMode());
      setHw(readHardwareFoldSnapshot());
      syncFoldableDocumentAttributes();
    };

    refresh();

    window.addEventListener('resize', refresh);
    window.addEventListener('orientationchange', refresh);
    window.addEventListener(FOLDABLE_CHANGED_EVENT, refresh as EventListener);

    const posture = (
      navigator as unknown as { devicePosture?: DevicePostureLike }
    ).devicePosture;
    posture?.addEventListener?.('change', refresh);

    let postureMq: MediaQueryList | null = null;
    let segmentsMq: MediaQueryList | null = null;
    try {
      postureMq = window.matchMedia('(device-posture: folded)');
      postureMq.addEventListener?.('change', refresh);
    } catch {
      postureMq = null;
    }
    try {
      segmentsMq = window.matchMedia('(vertical-viewport-segments: 2)');
      segmentsMq.addEventListener?.('change', refresh);
    } catch {
      segmentsMq = null;
    }

    return () => {
      window.removeEventListener('resize', refresh);
      window.removeEventListener('orientationchange', refresh);
      window.removeEventListener(FOLDABLE_CHANGED_EVENT, refresh as EventListener);
      posture?.removeEventListener?.('change', refresh);
      postureMq?.removeEventListener?.('change', refresh);
      segmentsMq?.removeEventListener?.('change', refresh);
    };
  }, []);

  const isFolded = mode === 'on' ? true : mode === 'off' ? false : hw.hardwareFolded;

  const toggleQuick = () => {
    if (isFolded) {
      setFoldableMode(hw.hardwareFolded ? 'off' : 'auto');
    } else {
      setFoldableMode('on');
    }
  };

  return {
    mode,
    hardwareFolded: hw.hardwareFolded,
    isFolded,
    topHeightPx: isFolded ? hw.topHeightPx : null,
    hingeHeightPx: isFolded ? hw.hingeHeightPx : 0,
    setMode: setFoldableMode,
    toggleQuick,
  };
}
