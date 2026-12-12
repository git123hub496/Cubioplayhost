const AVATAR_DIRTY_PREFIX = 'cag_sync_avatar_dirty_v1_';
const WALLET_DIRTY_PREFIX = 'cag_sync_wallet_dirty_v1_';
const AVATAR_WRITER_PREFIX = 'cag_sync_avatar_writer_v1_';
const WALLET_WRITER_PREFIX = 'cag_sync_wallet_writer_v1_';

export const CLIENT_WRITER_ID = `w_${Date.now().toString(36)}_${Math.random()
  .toString(36)
  .slice(2, 8)}`;

const memoryAvatarDirty = new Set<string>();
const memoryWalletDirty = new Set<string>();
const memoryLastAvatarSyncMs = new Map<string, number>();
const memoryLastWalletSyncMs = new Map<string, number>();

export function nextMonotonicTimestamp(prevIso?: string): string {
  const prevMs = prevIso ? Date.parse(prevIso) || 0 : 0;
  return new Date(Math.max(Date.now(), prevMs + 1)).toISOString();
}

export function markAvatarLocalDirty(profileId: string): void {
  if (!profileId) return;
  memoryAvatarDirty.add(profileId);
  try {
    localStorage.setItem(`${AVATAR_DIRTY_PREFIX}${profileId}`, String(Date.now()));
  } catch {}
}

export function clearAvatarLocalDirty(profileId: string): void {
  if (!profileId) return;
  memoryAvatarDirty.delete(profileId);
  try {
    localStorage.removeItem(`${AVATAR_DIRTY_PREFIX}${profileId}`);
  } catch {}
}

export function isAvatarLocalDirty(profileId: string): boolean {
  if (!profileId) return false;
  if (memoryAvatarDirty.has(profileId)) return true;
  try {
    return Boolean(localStorage.getItem(`${AVATAR_DIRTY_PREFIX}${profileId}`));
  } catch {
    return false;
  }
}

export function markWalletLocalDirty(profileId: string): void {
  if (!profileId) return;
  memoryWalletDirty.add(profileId);
  try {
    localStorage.setItem(`${WALLET_DIRTY_PREFIX}${profileId}`, String(Date.now()));
  } catch {}
}

export function clearWalletLocalDirty(profileId: string): void {
  if (!profileId) return;
  memoryWalletDirty.delete(profileId);
  try {
    localStorage.removeItem(`${WALLET_DIRTY_PREFIX}${profileId}`);
  } catch {}
}

export function isWalletLocalDirty(profileId: string): boolean {
  if (!profileId) return false;
  if (memoryWalletDirty.has(profileId)) return true;
  try {
    return Boolean(localStorage.getItem(`${WALLET_DIRTY_PREFIX}${profileId}`));
  } catch {
    return false;
  }
}

export function setLastSyncedAvatarMeta(profileId: string, ms: number, writerId?: string): void {
  if (!profileId) return;
  if (ms > 0) memoryLastAvatarSyncMs.set(profileId, ms);
  if (writerId) {
    try {
      localStorage.setItem(`${AVATAR_WRITER_PREFIX}${profileId}`, writerId);
    } catch {}
  }
}

export function setLastSyncedWalletMeta(profileId: string, ms: number, writerId?: string): void {
  if (!profileId) return;
  if (ms > 0) memoryLastWalletSyncMs.set(profileId, ms);
  if (writerId) {
    try {
      localStorage.setItem(`${WALLET_WRITER_PREFIX}${profileId}`, writerId);
    } catch {}
  }
}

export function getLastSyncedAvatarWriter(profileId: string): string {
  if (!profileId) return '';
  try {
    return localStorage.getItem(`${AVATAR_WRITER_PREFIX}${profileId}`) || '';
  } catch {
    return '';
  }
}

export function getLastSyncedWalletWriter(profileId: string): string {
  if (!profileId) return '';
  try {
    return localStorage.getItem(`${WALLET_WRITER_PREFIX}${profileId}`) || '';
  } catch {
    return '';
  }
}
