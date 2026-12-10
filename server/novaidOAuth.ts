import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const NOVAID_BASE_URL = 'https://novaid.ai.studio';
export const NOVAID_APP_NAME = 'Cubio';
export const NOVAID_SCOPES = 'NovaID Username,Display Name';
export const NOVAID_STATE_COOKIE_NAME = 'novaid_state_nonce';
export const NOVAID_CLIENT_STATE_COOKIE_NAME = 'novaid_client_state';
export const NOVAID_SESSION_COOKIE_NAME = 'novaid_session';

const STATE_TTL_MS = 10 * 60 * 1000;
const EXCHANGE_TTL_MS = 2 * 60 * 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const MAX_EXCHANGE_CODES = 1000;
const MAX_SESSIONS = 5000;

export interface VerifiedNovaIdUser {
  username: string;
  displayName: string;
  grantId: string;
  scopes: string;
  verifiedAt: number;
}

interface PendingStateEntry {
  nonceHash: string;
  appUrl: string;
  expiresAt: number;
}

interface ExchangeEntry {
  user: VerifiedNovaIdUser;
  expiresAt: number;
}

interface SessionEntry {
  user: VerifiedNovaIdUser;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __novaidPendingStates?: Map<string, PendingStateEntry>;
  __novaidExchangeCodes?: Map<string, ExchangeEntry>;
  __novaidSessions?: Map<string, SessionEntry>;
};

const pendingStates = (globalStore.__novaidPendingStates ??= new Map());
const exchangeCodes = (globalStore.__novaidExchangeCodes ??= new Map());
const sessions = (globalStore.__novaidSessions ??= new Map());

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function getNovaIdRedirectUri(baseAppUrl = getAppUrl()): string {
  return `${baseAppUrl.replace(/\/+$/, '')}/auth/novaid-callback`;
}

export function isAllowedNovaIdRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  if (originHeader === getExpectedOrigin()) return true;
  if (
    originHeader === 'https://cubioplay.com' ||
    originHeader === 'https://www.cubioplay.com' ||
    originHeader === 'http://localhost:3000' ||
    originHeader === 'http://127.0.0.1:3000'
  ) {
    return true;
  }
  return false;
}

export function resolveAllowlistedAppUrl(requestOrigin?: string): string {
  const candidate = (requestOrigin || '').trim().replace(/\/+$/, '');
  if (candidate && isAllowedNovaIdRequestOrigin(candidate)) {
    return candidate;
  }
  return getAppUrl();
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  return aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);
}

export function createNovaIdAuthorizeState(requestOrigin?: string): {
  url: string;
  state: string;
  nonce: string;
  appUrl: string;
  redirectUri: string;
} {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const appUrl = resolveAllowlistedAppUrl(requestOrigin);
  const redirectUri = getNovaIdRedirectUri(appUrl);
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    appUrl,
    expiresAt: now + STATE_TTL_MS,
  });

  const authorizeUrl =
    `${NOVAID_BASE_URL}/?mode=authorize` +
    `&appName=${encodeURIComponent(NOVAID_APP_NAME)}` +
    `&appUrl=${encodeURIComponent(appUrl)}` +
    `&scopes=NovaID%20Username,Display%20Name` +
    `&redirectUri=${encodeURIComponent(redirectUri)}` +
    `&state=${encodeURIComponent(state)}`;

  return {
    url: authorizeUrl,
    state,
    nonce,
    appUrl,
    redirectUri,
  };
}

export function consumeNovaIdStateOrNonce(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { valid: true; appUrl: string } | { valid: false } {
  if (!cookieNonce) return { valid: false };
  const cookieHash = sha256Hex(cookieNonce);
  const now = Date.now();

  if (incomingState && incomingState.trim()) {
    const entry = pendingStates.get(incomingState.trim());
    if (!entry) return { valid: false };
    pendingStates.delete(incomingState.trim());
    if (entry.expiresAt <= now) return { valid: false };
    if (!constantTimeHexEqual(entry.nonceHash, cookieHash)) {
      return { valid: false };
    }
    return { valid: true, appUrl: entry.appUrl };
  }

  // Fallback when NovaID omits optional state query parameter: bind exclusively via HttpOnly cookie nonce
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) {
      pendingStates.delete(key);
      continue;
    }
    if (constantTimeHexEqual(entry.nonceHash, cookieHash)) {
      pendingStates.delete(key);
      return { valid: true, appUrl: entry.appUrl };
    }
  }
  return { valid: false };
}

export function verifyNovaIdCallbackState(params: {
  incomingState: string | undefined;
  serverNonceCookie: string | undefined;
  clientStateCookie: string | undefined;
}): { valid: true; appUrl?: string } | { valid: false; reason: string } {
  const incomingState = (params.incomingState || '').trim();

  if (params.serverNonceCookie) {
    const res = consumeNovaIdStateOrNonce(incomingState, params.serverNonceCookie);
    if (!res.valid) {
      return { valid: false, reason: 'Invalid or expired NovaID sign-in state. Please try again.' };
    }
    return { valid: true, appUrl: res.appUrl };
  }

  if (params.clientStateCookie) {
    if (!incomingState || !constantTimeHexEqual(incomingState, params.clientStateCookie.trim())) {
      return { valid: false, reason: 'NovaID state parameter did not match. Please try again.' };
    }
    return { valid: true };
  }

  // When started via direct <a href> / top-level navigation inside a partitioned iframe,
  // no pre-set cookie may be visible on return; enforce non-empty URL-safe state and
  // verify the signed grant upstream via /api/oauth/verify plus client-side state check.
  if (!incomingState || !/^[A-Za-z0-9_-]{12,256}$/.test(incomingState)) {
    return { valid: false, reason: 'Missing or invalid NovaID state parameter. Please try again.' };
  }
  return { valid: true };
}

export function createNovaIdExchangeCode(user: VerifiedNovaIdUser): string {
  const now = Date.now();
  for (const [key, entry] of exchangeCodes.entries()) {
    if (entry.expiresAt <= now) exchangeCodes.delete(key);
  }
  while (exchangeCodes.size >= MAX_EXCHANGE_CODES) {
    const oldestKey = exchangeCodes.keys().next().value;
    if (!oldestKey) break;
    exchangeCodes.delete(oldestKey);
  }
  const code = crypto.randomBytes(24).toString('hex');
  exchangeCodes.set(code, { user, expiresAt: now + EXCHANGE_TTL_MS });
  return code;
}

export function consumeNovaIdExchangeCode(code: string | undefined): VerifiedNovaIdUser | null {
  if (!code) return null;
  const entry = exchangeCodes.get(code);
  if (!entry) return null;
  exchangeCodes.delete(code);
  if (entry.expiresAt <= Date.now()) return null;
  return entry.user;
}

export function saveNovaIdSession(user: VerifiedNovaIdUser): string {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  const sessionId = crypto.randomBytes(32).toString('hex');
  sessions.set(sessionId, { user, expiresAt: now + SESSION_TTL_MS });
  return sessionId;
}

export function getNovaIdSession(sessionId: string | undefined): VerifiedNovaIdUser | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry.user;
}

export function deleteNovaIdSession(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function resolveNovaIdVerificationToken(rootDir: string): string {
  const envToken = (process.env['NOVAID_VERIFICATION_TOKEN'] || '').trim();
  if (envToken) return envToken;

  const candidatePaths = [
    path.join(rootDir, 'public', 'NOVAID'),
    path.join(rootDir, 'dist', 'NOVAID'),
  ];
  for (const filePath of candidatePaths) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8').trim();
        if (raw) return raw;
      }
    } catch {}
  }
  return '';
}

export async function verifyNovaIdGrantWithUpstream(params: {
  grantId: string;
  username: string;
  signature: string;
  appUrl?: string;
  issuedAt?: string;
  scopes?: string;
  displayName?: string;
}): Promise<{ ok: true; user: VerifiedNovaIdUser } | { ok: false; error: string }> {
  const scopes = (params.scopes || '').trim() || NOVAID_SCOPES;

  const payload = {
    signature: params.signature,
    grantId: params.grantId,
    username: params.username,
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const resp = await fetch(`${NOVAID_BASE_URL}/api/oauth/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const rawText = await resp.text().catch(() => '');
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
    } catch {
      parsed = null;
    }

    if (!resp.ok) {
      const upstreamMsg =
        (parsed && typeof parsed['error'] === 'string' && parsed['error']) ||
        (parsed && typeof parsed['message'] === 'string' && parsed['message']) ||
        `NovaID verification failed (${resp.status}).`;
      return { ok: false, error: upstreamMsg };
    }

    if (
      parsed &&
      (parsed['valid'] === false ||
        parsed['verified'] === false ||
        parsed['ok'] === false ||
        typeof parsed['error'] === 'string')
    ) {
      const errMsg =
        (typeof parsed['error'] === 'string' && parsed['error']) ||
        'NovaID grant verification rejected.';
      return { ok: false, error: errMsg };
    }

    const nestedUser =
      parsed && typeof parsed['user'] === 'object' && parsed['user'] !== null
        ? (parsed['user'] as Record<string, unknown>)
        : null;

    const verifiedUsername = String(
      (parsed && typeof parsed['username'] === 'string' && parsed['username']) ||
        (nestedUser && typeof nestedUser['username'] === 'string' && nestedUser['username']) ||
        params.username
    ).trim();

    if (!verifiedUsername) {
      return { ok: false, error: 'NovaID verification response did not include a username.' };
    }

    if (verifiedUsername.toLowerCase() !== params.username.trim().toLowerCase()) {
      return { ok: false, error: 'NovaID username mismatch during verification.' };
    }

    const resolvedDisplayName = String(
      (parsed && typeof parsed['displayName'] === 'string' && parsed['displayName']) ||
        (parsed && typeof parsed['display_name'] === 'string' && parsed['display_name']) ||
        (nestedUser && typeof nestedUser['displayName'] === 'string' && nestedUser['displayName']) ||
        (nestedUser && typeof nestedUser['display_name'] === 'string' && nestedUser['display_name']) ||
        params.displayName ||
        verifiedUsername
    ).trim();

    return {
      ok: true,
      user: {
        username: verifiedUsername,
        displayName: resolvedDisplayName || verifiedUsername,
        grantId: params.grantId,
        scopes,
        verifiedAt: Date.now(),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.name === 'AbortError'
          ? 'NovaID verification timed out. Please try again.'
          : 'Could not reach NovaID verification server.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function pollNovaIdRequestStatus(
  requestId: string
): Promise<
  | { status: 'pending' }
  | { status: 'denied' }
  | { status: 'approved'; user: VerifiedNovaIdUser }
  | { status: 'error'; error: string }
> {
  const cleanedId = requestId.trim();
  if (!/^[A-Za-z0-9_-]{12,128}$/.test(cleanedId)) {
    return { status: 'error', error: 'Invalid NovaID requestId.' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch(
      `${NOVAID_BASE_URL}/api/oauth/status?requestId=${encodeURIComponent(cleanedId)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      }
    );

    if (resp.status === 404 || resp.status === 204) {
      return { status: 'pending' };
    }

    const rawText = await resp.text().catch(() => '');
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
    } catch {
      parsed = null;
    }

    if (!resp.ok || !parsed) {
      return { status: 'pending' };
    }

    const rawStatus = String(parsed['status'] || '').trim().toLowerCase();
    if (rawStatus === 'denied' || rawStatus === 'declined' || rawStatus === 'rejected') {
      return { status: 'denied' };
    }

    if (rawStatus === 'approved') {
      const grantId = String(parsed['grantId'] || parsed['novaid_grant'] || '').trim();
      const username = String(parsed['username'] || parsed['novaid_user'] || '').trim();
      const signature = String(parsed['signature'] || parsed['novaid_sig'] || '').trim();
      const scopes = String(parsed['scopes'] || '').trim() || undefined;
      const issuedAt =
        parsed['issuedAt'] !== undefined ? String(parsed['issuedAt']).trim() : undefined;
      const displayName = String(
        parsed['displayName'] || parsed['display_name'] || ''
      ).trim() || undefined;

      if (!grantId || !username || !signature) {
        return { status: 'error', error: 'NovaID approval response is missing grant details.' };
      }

      const verified = await verifyNovaIdGrantWithUpstream({
        grantId,
        username,
        signature,
        issuedAt,
        scopes,
        displayName,
      });

      if (!verified.ok) {
        return { status: 'error', error: verified.error };
      }

      return { status: 'approved', user: verified.user };
    }

    return { status: 'pending' };
  } catch {
    return { status: 'pending' };
  } finally {
    clearTimeout(timeout);
  }
}

export function renderNovaIdCallbackHtml(options: {
  success: boolean;
  code?: string;
  state?: string;
  errorMessage?: string;
}): string {
  const payload = options.success
    ? { type: 'NOVAID_AUTH_SUCCESS', code: options.code || '', state: options.state || '' }
    : { type: 'NOVAID_AUTH_ERROR', error: options.errorMessage || 'NovaID sign-in failed.' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const redirectTarget = options.success
    ? `/?novaid_exchange=${encodeURIComponent(options.code || '')}&novaid_state=${encodeURIComponent(
        options.state || ''
      )}`
    : `/?novaid_error=${encodeURIComponent(options.errorMessage || 'NovaID sign-in failed.')}`;
  const safeRedirectJson = JSON.stringify(redirectTarget).replace(/</g, '\\u003c');
  const statusText = options.success
    ? 'NovaID sign-in verified. Returning to Cubio...'
    : 'NovaID sign-in could not be completed. Returning to Cubio...';

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>NovaID Sign-In</title>
  </head>
  <body style="font-family: system-ui, sans-serif; padding: 24px; text-align: center;">
    <p>${statusText}</p>
    <script>
      (function () {
        var msg = ${safeJson};
        var redirectUrl = ${safeRedirectJson};
        if (window.opener && !window.opener.closed) {
          try {
            window.opener.postMessage(msg, window.location.origin);
            window.close();
            return;
          } catch (e) {}
        }
        window.location.replace(redirectUrl);
      })();
    </script>
  </body>
</html>`;
}
