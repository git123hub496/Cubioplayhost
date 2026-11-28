import { getStoredAuthSession } from './authService';

/** Bump this when /terms changes in a way people must re-accept. */
export const TOS_VERSION = '2026-11-28';
const TOS_KEY = 'cubio_tos_accepted';

interface StoredAcceptance {
  version: string;
  username: string;
  acceptedAt: string;
}

function readAcceptance(): StoredAcceptance | null {
  try {
    const raw = localStorage.getItem(TOS_KEY);
    return raw ? (JSON.parse(raw) as StoredAcceptance) : null;
  } catch {
    return null;
  }
}

/** True when this signed-in account has accepted the current terms on this device. */
export function hasAcceptedTerms(): boolean {
  const a = readAcceptance();
  if (!a || a.version !== TOS_VERSION) return false;
  const session = getStoredAuthSession();
  if (!session) return false;
  return a.username.toLowerCase() === session.username.trim().toLowerCase();
}

export function acceptTerms(): void {
  const session = getStoredAuthSession();
  const record: StoredAcceptance = {
    version: TOS_VERSION,
    username: (session?.username || '').trim(),
    acceptedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(TOS_KEY, JSON.stringify(record));
    window.dispatchEvent(new CustomEvent('cubio_tos_changed'));
  } catch {}
}
