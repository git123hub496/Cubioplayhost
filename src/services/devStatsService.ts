import { useEffect, useState } from 'react';

export interface DevGameplayTelemetry {
  mapId: string;
  mapTitle: string;
  theme: string;
  gameMode: string;
  isVerificationMode: boolean;
  isPaused: boolean;
  playerX: number;
  playerY: number;
  vx: number;
  vy: number;
  isGrounded: boolean;
  isDead: boolean;
  gravityDir: 1 | -1;
  cameraX: number;
  cameraY: number;
  worldScale: number;
  elementsTotal: number;
  elementsVisible: number;
  enemiesActive: number;
  particlesCount: number;
  petsActive: number;
  deaths: number;
  elapsedMs: number;
  lowRamActive: boolean;
  updatedAt: number;
}

const DEV_OVERLAY_CHANGE_EVENT = 'cag_dev_overlay_toggle';

let devOverlayOpen = false;
let latestGameplayTelemetry: DevGameplayTelemetry | null = null;

export function isDevOverlayOpen(): boolean {
  return devOverlayOpen;
}

export function setDevOverlayOpen(open: boolean): void {
  if (devOverlayOpen === open) return;
  devOverlayOpen = open;
  window.dispatchEvent(new CustomEvent(DEV_OVERLAY_CHANGE_EVENT));
}

export function toggleDevOverlay(): boolean {
  setDevOverlayOpen(!devOverlayOpen);
  return devOverlayOpen;
}

export function useDevOverlayOpen(): boolean {
  const [open, setOpen] = useState<boolean>(() => devOverlayOpen);

  useEffect(() => {
    const sync = () => setOpen(devOverlayOpen);
    window.addEventListener(DEV_OVERLAY_CHANGE_EVENT, sync);
    return () => {
      window.removeEventListener(DEV_OVERLAY_CHANGE_EVENT, sync);
    };
  }, []);

  return open;
}

export function reportDevGameplayTelemetry(data: DevGameplayTelemetry): void {
  latestGameplayTelemetry = data;
}

export function clearDevGameplayTelemetry(): void {
  latestGameplayTelemetry = null;
}

export function getDevGameplayTelemetry(): DevGameplayTelemetry | null {
  return latestGameplayTelemetry;
}
