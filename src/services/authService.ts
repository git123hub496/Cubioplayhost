import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import {
  GoogleAuthProvider,
  OAuthProvider,
  isSignInWithEmailLink,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPopup,
} from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { getMyProfile } from './profileService';
import { attachLocalSkinToAvatar, stripLocalSkinFromAvatar } from './avatarStyle';
import { PlayerProfile, AvatarConfig } from '../types';

export type AuthProviderType = 'password' | 'google' | 'apple' | 'microsoft';
export type AuthProgressCallback = (percent: number, label: string) => void;

export interface AccountRecord {
  username: string;
  usernameLower?: string;
  passwordHash: string;
  profileId: string;
  email?: string;
  emailVerified?: boolean;
  provider?: AuthProviderType;
  ownedMapIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface EmailStatusResult {
  found: boolean;
  username?: string;
  profileId?: string;
  hasEmail: boolean;
  emailVerified: boolean;
  maskedEmail?: string;
  email?: string;
}

export function maskEmailAddress(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) return '';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

const AUTH_STORAGE_KEY = 'cag_account_auth';

// Helper to hash password using SHA-256 with Web Crypto
export async function hashPassword(password: string): Promise<string> {
  const salt = 'cag_secure_salt_';
  const encoder = new TextEncoder();
  const data = encoder.encode(salt + password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Sanitize username to safe alphanumeric document ID
export function normalizeAccountId(name: string): string {
  const cleaned = name.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return cleaned || 'player';
}

export async function resolveAccountRecord(
  usernameInput: string
): Promise<{ id: string; data: AccountRecord } | null> {
  const trimmed = usernameInput.trim();
  if (!trimmed) return null;
  const trimmedLower = trimmed.toLowerCase();
  const userDocId = normalizeAccountId(trimmed);

  // Primary lookup by canonical usernameLower / username / profile nameLower
  const [lowerQuerySnap, exactQuerySnap, profQuerySnap] = await Promise.all([
    getDocs(query(collection(db, 'accounts'), where('usernameLower', '==', trimmedLower))).catch(() => null),
    getDocs(query(collection(db, 'accounts'), where('username', '==', trimmed))).catch(() => null),
    getDocs(query(collection(db, 'profiles'), where('nameLower', '==', trimmedLower))).catch(() => null),
  ]);

  if (lowerQuerySnap && !lowerQuerySnap.empty) {
    const preferred =
      lowerQuerySnap.docs.find((d) => {
        const dt = d.data() as AccountRecord;
        return dt.profileId && d.id === dt.profileId;
      }) || lowerQuerySnap.docs[0];
    return { id: preferred.id, data: preferred.data() as AccountRecord };
  }

  if (exactQuerySnap && !exactQuerySnap.empty) {
    const preferred =
      exactQuerySnap.docs.find((d) => {
        const dt = d.data() as AccountRecord;
        return dt.profileId && d.id === dt.profileId;
      }) || exactQuerySnap.docs[0];
    return { id: preferred.id, data: preferred.data() as AccountRecord };
  }

  if (profQuerySnap && !profQuerySnap.empty) {
    const profileDoc = profQuerySnap.docs[0];
    const pid = String(profileDoc.data()?.id || profileDoc.id);
    if (pid) {
      const pidSnap = await getDoc(doc(db, 'accounts', pid)).catch(() => null);
      if (pidSnap && pidSnap.exists()) {
        return { id: pidSnap.id, data: pidSnap.data() as AccountRecord };
      }
    }
  }

  // Legacy doc-id fallback
  const [normSnap, rawSnap] = await Promise.all([
    getDoc(doc(db, 'accounts', userDocId)).catch(() => null),
    trimmed !== userDocId ? getDoc(doc(db, 'accounts', trimmed)).catch(() => null) : Promise.resolve(null),
  ]);

  if (normSnap && normSnap.exists()) {
    return { id: normSnap.id, data: normSnap.data() as AccountRecord };
  }
  if (rawSnap && rawSnap.exists()) {
    return { id: rawSnap.id, data: rawSnap.data() as AccountRecord };
  }

  return null;
}

export interface StoredAuthSession {
  username: string;
  profileId: string;
  hasPassword: boolean;
  authenticated: boolean;
  authProvider?: AuthProviderType;
}

export function getStoredAuthSession(): StoredAuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {}
  return null;
}

export function saveStoredAuthSession(session: StoredAuthSession) {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
  } catch {}
}

export function clearStoredAuthSession() {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
  } catch {}
}

// Check if current account has a password saved in Firebase
export async function checkCurrentAccountHasPassword(): Promise<{
  hasPassword: boolean;
  username: string;
  profileId: string;
}> {
  const profile = getMyProfile();
  const profileId = profile.id;
  const username = profile.name || 'Player';

  const session = getStoredAuthSession();
  if (session && session.profileId === profileId && session.hasPassword) {
    return { hasPassword: true, username: session.username, profileId };
  }

  // Check local storage password record
  const localSavedHash = localStorage.getItem('cag_local_password_hash');
  if (localSavedHash) {
    saveStoredAuthSession({
      username,
      profileId,
      hasPassword: true,
      authenticated: true,
    });
    return { hasPassword: true, username, profileId };
  }

  // Check Firestore account document by profileId
  try {
    const snap = await getDoc(doc(db, 'accounts', profileId));
    if (snap.exists() && snap.data().passwordHash) {
      saveStoredAuthSession({
        username: snap.data().username || username,
        profileId,
        hasPassword: true,
        authenticated: true,
      });
      return { hasPassword: true, username: snap.data().username || username, profileId };
    }
  } catch {
    // Graceful check fallback without error toast
  }

  // Also check by normalized username
  try {
    const userDocId = normalizeAccountId(username);
    const snapUser = await getDoc(doc(db, 'accounts', userDocId));
    if (snapUser.exists() && snapUser.data().passwordHash && snapUser.data().profileId === profileId) {
      saveStoredAuthSession({
        username,
        profileId,
        hasPassword: true,
        authenticated: true,
      });
      return { hasPassword: true, username, profileId };
    }
  } catch {
    // Graceful check fallback without error toast
  }

  return { hasPassword: false, username, profileId };
}

// Save or set a password for the current account to Firebase
export async function setAccountPassword(
  password: string,
  onProgress?: AuthProgressCallback
): Promise<{ success: boolean; profile?: PlayerProfile; error?: string }> {
  if (!password || password.trim().length < 4) {
    return { success: false, error: 'Password must be at least 4 characters long.' };
  }

  const profile = getMyProfile();
  const profileId = profile.id;
  const username = profile.name || 'Player';
  const userDocId = normalizeAccountId(username);
  const now = new Date().toISOString();

  try {
    onProgress?.(25, 'Securing password...');
    const passwordHash = await hashPassword(password);

    const accountData: Partial<AccountRecord> = {
      username,
      usernameLower: username.toLowerCase(),
      passwordHash,
      profileId,
      updatedAt: now,
    };

    localStorage.setItem('cag_local_password_hash', passwordHash);
    saveStoredAuthSession({
      username,
      profileId,
      hasPassword: true,
      authenticated: true,
    });

    onProgress?.(65, 'Saving credentials to cloud...');
    try {
      const existingSnap = await getDoc(doc(db, 'accounts', profileId)).catch(() => null);
      const createdAt = existingSnap?.exists() ? existingSnap.data().createdAt || now : now;
      await setDoc(doc(db, 'accounts', profileId), { ...accountData, createdAt }, { merge: true });
    } catch (firestoreErr) {
      console.warn('Firestore password sync notice:', firestoreErr);
    }

    onProgress?.(100, 'Account secured!');
    return { success: true, profile };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to save password.',
    };
  }
}

// Log in with username and password (parallelized for speed + progress reporting)
export async function loginWithAccount(
  usernameInput: string,
  passwordInput: string,
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  requiresPasswordSetup?: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const trimmedUser = usernameInput.trim();
  if (!trimmedUser) {
    return { success: false, error: 'Please enter your username.' };
  }

  const userDocId = normalizeAccountId(trimmedUser);

  try {
    onProgress?.(15, 'Looking up account...');
    const [resolved, computedHash] = await Promise.all([
      resolveAccountRecord(trimmedUser),
      hashPassword(passwordInput),
    ]);

    if (!resolved) {
      return {
        success: false,
        error: 'Account not found. Please check spelling or create a new account.',
      };
    }

    const data = resolved.data;
    onProgress?.(42, 'Verifying password...');

    if (!data.passwordHash) {
      return {
        success: false,
        requiresPasswordSetup: true,
        error: 'Secure your account! Add a password now.',
      };
    }

    if (computedHash !== data.passwordHash) {
      return { success: false, error: 'Incorrect password. Please try again.' };
    }

    onProgress?.(65, 'Loading profile, coins & maps...');
    const profileId = data.profileId;

    // Run profile read + parallel owned maps sync simultaneously
    const [profileSnap] = await Promise.all([
      getDoc(doc(db, 'profiles', profileId)),
      import('./mapStorage')
        .then(({ syncUserOwnedMapsFromCloud }) => syncUserOwnedMapsFromCloud(profileId, data.username))
        .catch(() => []),
    ]);

    let loadedProfile: PlayerProfile;
    if (profileSnap.exists()) {
      const pData = profileSnap.data();
      let avatar: AvatarConfig = {
        name: data.username,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      };
      try {
        if (pData.avatarJson) avatar = JSON.parse(pData.avatarJson);
      } catch {}
      avatar = attachLocalSkinToAvatar({ ...stripLocalSkinFromAvatar(avatar), name: data.username });

      loadedProfile = {
        id: profileId,
        name: data.username,
        avatar,
        isPublic: pData.isPublic !== undefined ? Boolean(pData.isPublic) : true,
        mapsCleared: Number(pData.mapsCleared || 0),
        mapsCreated: Number(pData.mapsCreated || 0),
        partiesPlayed: Number(pData.partiesPlayed || 0),
        partiesWon: Number(pData.partiesWon || 0),
        addonsCreated: Number(pData.addonsCreated || 0),
        updatedAt: String(pData.updatedAt || new Date().toISOString()),
      };
    } else {
      const defaultAvatar: AvatarConfig = attachLocalSkinToAvatar({
        name: data.username,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      });
      loadedProfile = {
        id: profileId,
        name: data.username,
        avatar: defaultAvatar,
        isPublic: true,
        mapsCleared: 0,
        mapsCreated: 0,
        partiesPlayed: 0,
        partiesWon: 0,
        addonsCreated: 0,
        updatedAt: new Date().toISOString(),
      };
    }

    // Persist login to local session
    localStorage.setItem('cag_party_player_id', profileId);
    localStorage.setItem('cag_my_creator_id', profileId);
    localStorage.setItem('cag_player_profile', JSON.stringify(loadedProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(loadedProfile.avatar));

    saveStoredAuthSession({
      username: data.username,
      profileId,
      hasPassword: true,
      authenticated: true,
    });

    onProgress?.(88, 'Syncing pets & coins...');
    try {
      const { syncPetWalletFromCloud } = await import('./petService');
      await syncPetWalletFromCloud();
    } catch {}

    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    onProgress?.(100, 'Signed in!');

    return { success: true, profile: loadedProfile };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `accounts/${userDocId}`);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Login failed. Please try again.',
    };
  }
}

// Create brand new account with username and password
export async function createAccountWithPassword(
  usernameInput: string,
  passwordInput: string,
  onProgress?: AuthProgressCallback
): Promise<{ success: boolean; profile?: PlayerProfile; error?: string }> {
  const trimmedUser = usernameInput.trim();
  if (trimmedUser.length < 2 || trimmedUser.length > 32) {
    return { success: false, error: 'Username must be between 2 and 32 characters.' };
  }
  if (!passwordInput || passwordInput.trim().length < 4) {
    return { success: false, error: 'Password must be at least 4 characters long.' };
  }

  const userDocId = normalizeAccountId(trimmedUser);

  try {
    onProgress?.(20, 'Checking username availability...');
    const [existingAccount, passwordHash] = await Promise.all([
      resolveAccountRecord(trimmedUser),
      hashPassword(passwordInput),
    ]);
    if (existingAccount) {
      return { success: false, error: 'Username is already taken. Please choose another or log in.' };
    }

    onProgress?.(50, 'Creating profile & credentials...');
    const newProfileId = `ply_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const now = new Date().toISOString();

    const newProfile: PlayerProfile = {
      id: newProfileId,
      name: trimmedUser,
      avatar: {
        name: trimmedUser,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      },
      isPublic: true,
      mapsCleared: 0,
      mapsCreated: 0,
      partiesPlayed: 0,
      partiesWon: 0,
      addonsCreated: 0,
      updatedAt: now,
    };

    const initialAvatar: AvatarConfig = stripLocalSkinFromAvatar({
      ...newProfile.avatar,
      name: trimmedUser,
    });
    const avatarJson = JSON.stringify(initialAvatar);

    const accountData: AccountRecord & { avatarJson: string } = {
      username: trimmedUser,
      usernameLower: trimmedUser.toLowerCase(),
      passwordHash,
      profileId: newProfileId,
      avatarJson,
      createdAt: now,
      updatedAt: now,
    };

    await Promise.all([
      setDoc(doc(db, 'accounts', newProfileId), accountData),
      setDoc(doc(db, 'profiles', newProfileId), {
        id: newProfileId,
        name: trimmedUser,
        nameLower: trimmedUser.toLowerCase(),
        avatarJson,
        isPublic: true,
        mapsCleared: 0,
        mapsCreated: 0,
        partiesPlayed: 0,
        partiesWon: 0,
        addonsCreated: 0,
        createdAt: now,
        updatedAt: now,
      }),
    ]);

    const localAvatar = attachLocalSkinToAvatar(newProfile.avatar);
    const localNewProfile = { ...newProfile, avatar: localAvatar };
    localStorage.setItem('cag_party_player_id', newProfileId);
    localStorage.setItem('cag_my_creator_id', newProfileId);
    localStorage.setItem('cag_player_profile', JSON.stringify(localNewProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(localAvatar));

    saveStoredAuthSession({
      username: trimmedUser,
      profileId: newProfileId,
      hasPassword: true,
      authenticated: true,
    });

    onProgress?.(85, 'Syncing workspace...');
    try {
      const { syncUserOwnedMapsFromCloud } = await import('./mapStorage');
      await syncUserOwnedMapsFromCloud(newProfileId, trimmedUser);
    } catch {}

    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    onProgress?.(100, 'Account created!');

    return { success: true, profile: newProfile };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `accounts/${userDocId}`);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create account.',
    };
  }
}

// Check if a target username already exists in Firestore accounts
export async function checkUsernameExists(username: string): Promise<boolean> {
  const trimmed = username.trim();
  if (!trimmed) return false;
  try {
    const resolved = await resolveAccountRecord(trimmed);
    return Boolean(resolved);
  } catch {
    return false;
  }
}

// Change username and sync all authored maps and items to the new username
export async function changeUsernameAndSyncAllMaps(
  oldUsername: string,
  newUsername: string
): Promise<{ success: boolean; updatedMaps: number; error?: string }> {
  const trimmedNew = newUsername.trim();
  if (trimmedNew.length < 2 || trimmedNew.length > 32) {
    return { success: false, updatedMaps: 0, error: 'Username must be between 2 and 32 characters.' };
  }

  const profile = getMyProfile();
  const profileId = profile.id;
  const now = new Date().toISOString();
  const newUserDocId = normalizeAccountId(trimmedNew);

  try {
    const syncedAvatar: AvatarConfig = stripLocalSkinFromAvatar({
      ...profile.avatar,
      name: trimmedNew,
    });
    const avatarJson = JSON.stringify(syncedAvatar);

    // 1. Update Firestore profile document
    await setDoc(
      doc(db, 'profiles', profileId),
      {
        name: trimmedNew,
        nameLower: trimmedNew.toLowerCase(),
        avatarJson,
        updatedAt: now,
      },
      { merge: true }
    );

    // 2. Update Firestore account document
    const oldAccountSnap = await getDoc(doc(db, 'accounts', profileId));
    let passwordHash = '';
    if (oldAccountSnap.exists()) {
      passwordHash = oldAccountSnap.data().passwordHash || '';
    } else {
      const localHash = localStorage.getItem('cag_local_password_hash');
      if (localHash) passwordHash = localHash;
    }

    const existingData = oldAccountSnap.exists() ? (oldAccountSnap.data() as Partial<AccountRecord>) : {};
    const accountData: Partial<AccountRecord> & { avatarJson: string } = {
      username: trimmedNew,
      usernameLower: trimmedNew.toLowerCase(),
      passwordHash,
      profileId,
      ...(existingData.email ? { email: existingData.email } : {}),
      ...(existingData.emailVerified !== undefined ? { emailVerified: existingData.emailVerified } : {}),
      avatarJson,
      createdAt: existingData.createdAt || now,
      updatedAt: now,
    };

    await setDoc(doc(db, 'accounts', profileId), accountData, { merge: true });
    // Remove legacy underscore alias doc for the old username if present
    const oldUserDocId = normalizeAccountId(oldUsername);
    if (oldUserDocId && oldUserDocId !== profileId) {
      deleteDoc(doc(db, 'accounts', oldUserDocId)).catch(() => {});
    }
    if (newUserDocId && newUserDocId !== profileId) {
      deleteDoc(doc(db, 'accounts', newUserDocId)).catch(() => {});
    }

    // 3. Update local profile & session
    const updatedProfile: PlayerProfile = {
      ...profile,
      name: trimmedNew,
      avatar: {
        ...profile.avatar,
        name: trimmedNew,
      },
      updatedAt: now,
    };

    localStorage.setItem('cag_player_profile', JSON.stringify(updatedProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(updatedProfile.avatar));

    const existingAuth = getStoredAuthSession();
    if (existingAuth) {
      saveStoredAuthSession({
        ...existingAuth,
        username: trimmedNew,
      });
    }

    // 4. Dynamically import mapStorage & addonService to avoid circular dependency
    const { updateAllMapsAuthor } = await import('./mapStorage');
    const { updateAllAddonsAuthor } = await import('./addonService');

    const updatedMaps = await updateAllMapsAuthor(oldUsername, trimmedNew, profileId);
    await updateAllAddonsAuthor(oldUsername, trimmedNew, profileId);

    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));

    return { success: true, updatedMaps };
  } catch (err) {
    return {
      success: false,
      updatedMaps: 0,
      error: err instanceof Error ? err.message : 'Failed to update username and sync maps.',
    };
  }
}

export async function resolveAccountByUsernameOrEmail(
  identifierInput: string
): Promise<{ id: string; data: AccountRecord } | null> {
  const trimmed = identifierInput.trim();
  if (!trimmed) return null;

  if (trimmed.includes('@')) {
    const lowerEmail = trimmed.toLowerCase();
    const [lowerSnap, exactSnap] = await Promise.all([
      getDocs(query(collection(db, 'accounts'), where('email', '==', lowerEmail))).catch(() => null),
      lowerEmail !== trimmed
        ? getDocs(query(collection(db, 'accounts'), where('email', '==', trimmed))).catch(() => null)
        : Promise.resolve(null),
    ]);
    if (lowerSnap && !lowerSnap.empty) {
      const first = lowerSnap.docs[0];
      return { id: first.id, data: first.data() as AccountRecord };
    }
    if (exactSnap && !exactSnap.empty) {
      const first = exactSnap.docs[0];
      return { id: first.id, data: first.data() as AccountRecord };
    }
  }

  return resolveAccountRecord(trimmed);
}

export async function lookupUsernameEmailStatus(usernameInput: string): Promise<EmailStatusResult> {
  const trimmed = usernameInput.trim();
  if (!trimmed) {
    return { found: false, hasEmail: false, emailVerified: false };
  }
  try {
    const resolved = await resolveAccountByUsernameOrEmail(trimmed);
    if (!resolved) {
      return { found: false, hasEmail: false, emailVerified: false };
    }
    const email = (resolved.data.email || '').trim();
    return {
      found: true,
      username: resolved.data.username,
      profileId: resolved.data.profileId,
      hasEmail: Boolean(email),
      emailVerified: Boolean(resolved.data.emailVerified),
      maskedEmail: email ? maskEmailAddress(email) : undefined,
      email: email || undefined,
    };
  } catch {
    return { found: false, hasEmail: false, emailVerified: false };
  }
}

export async function getCurrentAccountEmailStatus(): Promise<EmailStatusResult> {
  const profile = getMyProfile();
  const profileId = profile.id;
  const username = profile.name || 'Player';
  try {
    const [pidSnap, userSnap] = await Promise.all([
      getDoc(doc(db, 'accounts', profileId)).catch(() => null),
      getDoc(doc(db, 'accounts', normalizeAccountId(username))).catch(() => null),
    ]);
    const rec =
      (pidSnap?.exists() ? (pidSnap.data() as AccountRecord) : null) ||
      (userSnap?.exists() ? (userSnap.data() as AccountRecord) : null);

    const email = (rec?.email || localStorage.getItem('cag_account_email') || '').trim();
    return {
      found: Boolean(rec),
      username: rec?.username || username,
      profileId,
      hasEmail: Boolean(email),
      emailVerified: Boolean(rec?.emailVerified),
      maskedEmail: email ? maskEmailAddress(email) : undefined,
      email: email || undefined,
    };
  } catch {
    return { found: false, username, profileId, hasEmail: false, emailVerified: false };
  }
}

const PENDING_EMAIL_LINK_KEY = 'cag_pending_email_link';
const VERIFIED_RESET_EMAIL_KEY = 'cag_verified_email_reset';
const PENDING_EMAIL_LINK_ERROR_KEY = 'cag_pending_email_link_error';
const PENDING_EMAIL_LINK_NOTICE_KEY = 'cag_pending_email_link_notice';

function getAuthApiUrl(routePath: string): string {
  const configuredBase = String(
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || ''
  )
    .trim()
    .replace(/\/$/, '');
  return configuredBase ? `${configuredBase}${routePath}` : routePath;
}

async function trySendFirebaseVerificationLink(
  trimmedEmail: string,
  purpose: 'verify_email' | 'login_code' | 'password_reset',
  usernameHint?: string
): Promise<{ success: boolean; deliveryMethod?: 'firebase_link'; error?: string }> {
  try {
    const profile = getMyProfile();
    const redirectUrl = `${window.location.origin}${window.location.pathname}?cubioEmailAction=${encodeURIComponent(purpose)}`;
    localStorage.setItem(
      PENDING_EMAIL_LINK_KEY,
      JSON.stringify({
        email: trimmedEmail,
        purpose,
        username: usernameHint?.trim() || profile.name || '',
        profileId: profile.id,
        ts: Date.now(),
      })
    );
    await sendSignInLinkToEmail(auth, trimmedEmail, {
      url: redirectUrl,
      handleCodeInApp: true,
    });
    return { success: true, deliveryMethod: 'firebase_link' };
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';
    if (code === 'auth/operation-not-allowed') {
      return {
        success: false,
        error:
          'This site is running on static hosting without the email API server, and Firebase Email Link sign-in is not enabled in Firebase Console yet. Enable Email/Password -> Email link in Firebase Console or configure VITE_API_BASE_URL.',
      };
    }
    if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
      return {
        success: false,
        error:
          'Add this domain under Authorized domains in Firebase Console -> Authentication -> Settings so verification emails can be sent from static hosting.',
      };
    }
    if (code === 'auth/too-many-requests') {
      return {
        success: false,
        error: 'Too many verification requests. Please wait a few minutes and try again.',
      };
    }
    return {
      success: false,
      error:
        err instanceof Error && err.message
          ? err.message
          : 'Could not send verification email from static hosting.',
    };
  }
}

export async function requestAccountEmailCode(
  emailInput: string,
  purpose: 'verify_email' | 'login_code' | 'password_reset',
  usernameHint?: string
): Promise<{ success: boolean; deliveryMethod?: 'code' | 'firebase_link'; error?: string }> {
  const trimmedEmail = emailInput.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
    return { success: false, error: 'Please enter a valid email address.' };
  }

  try {
    const response = await fetch(getAuthApiUrl('/api/auth/request-email-code'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: trimmedEmail,
        purpose,
        username: usernameHint?.trim() || undefined,
      }),
    });

    if (response.status === 404 || response.status === 405) {
      return await trySendFirebaseVerificationLink(trimmedEmail, purpose, usernameHint);
    }

    const rawText = await response.text().catch(() => '');
    let payload: { ok?: boolean; error?: string } = {};
    try {
      payload = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string }) : {};
    } catch {
      payload = {};
    }

    if (!response.ok || !payload.ok) {
      return {
        success: false,
        error:
          payload.error ||
          (response.status
            ? `Could not send verification code (HTTP ${response.status}).`
            : 'Could not send verification code.'),
      };
    }

    return { success: true, deliveryMethod: 'code' };
  } catch {
    return await trySendFirebaseVerificationLink(trimmedEmail, purpose, usernameHint);
  }
}

async function verifyCodeWithServer(
  emailInput: string,
  codeInput: string,
  purpose: 'verify_email' | 'login_code' | 'password_reset'
): Promise<{ success: boolean; error?: string }> {
  const trimmedEmail = emailInput.trim().toLowerCase();
  const trimmedCode = codeInput.trim().replace(/\s+/g, '');
  if (!trimmedCode || trimmedCode.length < 6) {
    return { success: false, error: 'Please enter the 6-digit verification code.' };
  }

  try {
    const response = await fetch(getAuthApiUrl('/api/auth/verify-email-code'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: trimmedEmail,
        code: trimmedCode,
        purpose,
      }),
    });

    if (response.status === 404 || response.status === 405) {
      return {
        success: false,
        error: '6-digit code verification requires the backend email API; use the verification link sent to your email instead.',
      };
    }

    const rawText = await response.text().catch(() => '');
    let payload: { ok?: boolean; error?: string } = {};
    try {
      payload = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string }) : {};
    } catch {
      payload = {};
    }

    if (!response.ok || !payload.ok) {
      return {
        success: false,
        error: payload.error || 'Invalid or expired verification code.',
      };
    }

    return { success: true };
  } catch {
    return {
      success: false,
      error: 'Unable to reach verification server.',
    };
  }
}

export async function verifyAndLinkAccountEmail(
  emailInput: string,
  codeInput: string
): Promise<{ success: boolean; email?: string; error?: string }> {
  const trimmedEmail = emailInput.trim().toLowerCase();
  const check = await verifyCodeWithServer(trimmedEmail, codeInput, 'verify_email');
  if (!check.success) {
    return check;
  }

  const profile = getMyProfile();
  const profileId = profile.id;
  const username = profile.name || 'Player';
  const userDocId = normalizeAccountId(username);
  const now = new Date().toISOString();

  try {
    const existingSnap = await getDoc(doc(db, 'accounts', profileId)).catch(() => null);
    const localHash = localStorage.getItem('cag_local_password_hash') || '';
    const existing = existingSnap?.exists() ? (existingSnap.data() as Partial<AccountRecord>) : {};

    const patch: Partial<AccountRecord> = {
      username: existing.username || username,
      usernameLower: (existing.username || username).toLowerCase(),
      profileId,
      passwordHash: existing.passwordHash || localHash,
      email: trimmedEmail,
      emailVerified: true,
      createdAt: existing.createdAt || now,
      updatedAt: now,
    };

    await setDoc(doc(db, 'accounts', profileId), patch, { merge: true });
    void userDocId;

    localStorage.setItem('cag_account_email', trimmedEmail);
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    return { success: true, email: trimmedEmail };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to link verified email.',
    };
  }
}

export async function resetAccountPasswordWithEmailCode(
  identifierInput: string,
  codeInput: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  if (!newPassword || newPassword.trim().length < 4) {
    return { success: false, error: 'New password must be at least 4 characters long.' };
  }

  const resolved = await resolveAccountByUsernameOrEmail(identifierInput);
  if (!resolved) {
    return { success: false, error: 'Account not found.' };
  }

  const data = resolved.data;
  if (!data.email || !data.emailVerified) {
    return {
      success: false,
      error: 'This account does not have a verified email linked yet. Link and verify an email first.',
    };
  }

  const verifyRes = await verifyCodeWithServer(data.email, codeInput, 'password_reset');
  if (!verifyRes.success) {
    return verifyRes;
  }

  try {
    const passwordHash = await hashPassword(newPassword);
    const now = new Date().toISOString();

    await setDoc(
      doc(db, 'accounts', data.profileId),
      { passwordHash, updatedAt: now },
      { merge: true }
    );

    const currentProfile = getMyProfile();
    if (currentProfile.id === data.profileId) {
      localStorage.setItem('cag_local_password_hash', passwordHash);
      saveStoredAuthSession({
        username: data.username,
        profileId: data.profileId,
        hasPassword: true,
        authenticated: true,
      });
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update password.',
    };
  }
}

export async function loginWithEmailCode(
  usernameInput: string,
  codeInput: string,
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const trimmedUser = usernameInput.trim();
  if (!trimmedUser) {
    return { success: false, error: 'Please enter your username.' };
  }

  try {
    onProgress?.(18, 'Looking up account...');
    const resolved = await resolveAccountByUsernameOrEmail(trimmedUser);
    if (!resolved) {
      return { success: false, error: 'Account not found.' };
    }

    const data = resolved.data;
    if (!data.email) {
      return {
        success: false,
        error: 'No email is linked to this account.',
      };
    }

    onProgress?.(40, 'Verifying one-time code...');
    const verifyRes = await verifyCodeWithServer(data.email, codeInput, 'login_code');
    if (!verifyRes.success) {
      return { success: false, error: verifyRes.error };
    }

    onProgress?.(65, 'Loading profile, coins & maps...');
    const profileId = data.profileId;

    const [profileSnap] = await Promise.all([
      getDoc(doc(db, 'profiles', profileId)),
      import('./mapStorage')
        .then(({ syncUserOwnedMapsFromCloud }) => syncUserOwnedMapsFromCloud(profileId, data.username))
        .catch(() => []),
    ]);

    let loadedProfile: PlayerProfile;
    if (profileSnap.exists()) {
      const pData = profileSnap.data();
      let avatar: AvatarConfig = {
        name: data.username,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      };
      try {
        if (pData.avatarJson) avatar = JSON.parse(pData.avatarJson);
      } catch {}
      avatar = attachLocalSkinToAvatar({ ...stripLocalSkinFromAvatar(avatar), name: data.username });

      loadedProfile = {
        id: profileId,
        name: data.username,
        avatar,
        isPublic: pData.isPublic !== undefined ? Boolean(pData.isPublic) : true,
        mapsCleared: Number(pData.mapsCleared || 0),
        mapsCreated: Number(pData.mapsCreated || 0),
        partiesPlayed: Number(pData.partiesPlayed || 0),
        partiesWon: Number(pData.partiesWon || 0),
        addonsCreated: Number(pData.addonsCreated || 0),
        updatedAt: String(pData.updatedAt || new Date().toISOString()),
      };
    } else {
      loadedProfile = {
        id: profileId,
        name: data.username,
        avatar: attachLocalSkinToAvatar({
          name: data.username,
          color: '#ffffff',
          eyeStyle: 'normal',
          hat: 'none',
          trail: 'none',
        }),
        isPublic: true,
        mapsCleared: 0,
        mapsCreated: 0,
        partiesPlayed: 0,
        partiesWon: 0,
        addonsCreated: 0,
        updatedAt: new Date().toISOString(),
      };
    }

    localStorage.setItem('cag_party_player_id', profileId);
    localStorage.setItem('cag_my_creator_id', profileId);
    localStorage.setItem('cag_player_profile', JSON.stringify(loadedProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(loadedProfile.avatar));
    if (data.email) {
      localStorage.setItem('cag_account_email', data.email);
    }

    saveStoredAuthSession({
      username: data.username,
      profileId,
      hasPassword: Boolean(data.passwordHash),
      authenticated: true,
    });

    onProgress?.(88, 'Syncing pets & coins...');
    try {
      const { syncPetWalletFromCloud } = await import('./petService');
      await syncPetWalletFromCloud();
    } catch {}

    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    onProgress?.(100, 'Signed in!');

    return { success: true, profile: loadedProfile };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'One-time code login failed.',
    };
  }
}

export function getPendingVerifiedResetEmail(): string {
  try {
    return sessionStorage.getItem(VERIFIED_RESET_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

export function clearPendingVerifiedResetEmail() {
  try {
    sessionStorage.removeItem(VERIFIED_RESET_EMAIL_KEY);
  } catch {}
}

export function consumePendingEmailLinkError(): string {
  try {
    const msg = sessionStorage.getItem(PENDING_EMAIL_LINK_ERROR_KEY) || '';
    if (msg) sessionStorage.removeItem(PENDING_EMAIL_LINK_ERROR_KEY);
    return msg;
  } catch {
    return '';
  }
}

export function consumePendingEmailLinkNotice(): string {
  try {
    const msg = sessionStorage.getItem(PENDING_EMAIL_LINK_NOTICE_KEY) || '';
    if (msg) sessionStorage.removeItem(PENDING_EMAIL_LINK_NOTICE_KEY);
    return msg;
  } catch {
    return '';
  }
}

export async function resetAccountPasswordViaEmailLink(
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const verifiedEmail = getPendingVerifiedResetEmail().trim().toLowerCase();
  if (!verifiedEmail) {
    return { success: false, error: 'Email verification link session expired. Request a new link.' };
  }
  if (!newPassword || newPassword.trim().length < 4) {
    return { success: false, error: 'New password must be at least 4 characters long.' };
  }

  const resolved = await resolveAccountByUsernameOrEmail(verifiedEmail);
  if (!resolved) {
    return { success: false, error: 'Account not found.' };
  }
  const data = resolved.data;
  try {
    const passwordHash = await hashPassword(newPassword);
    const now = new Date().toISOString();

    await setDoc(doc(db, 'accounts', data.profileId), { passwordHash, updatedAt: now }, { merge: true });

    const currentProfile = getMyProfile();
    if (currentProfile.id === data.profileId) {
      localStorage.setItem('cag_local_password_hash', passwordHash);
      saveStoredAuthSession({
        username: data.username,
        profileId: data.profileId,
        hasPassword: true,
        authenticated: true,
      });
    }
    clearPendingVerifiedResetEmail();
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update password.',
    };
  }
}

export async function completePendingFirebaseEmailLink(): Promise<{
  handled: boolean;
  purpose?: 'verify_email' | 'login_code' | 'password_reset';
  email?: string;
  error?: string;
}> {
  if (typeof window === 'undefined') return { handled: false };
  const href = window.location.href;
  if (!isSignInWithEmailLink(auth, href)) {
    return { handled: false };
  }

  let pendingRaw = '';
  try {
    pendingRaw = localStorage.getItem(PENDING_EMAIL_LINK_KEY) || '';
  } catch {}
  let pending: {
    email?: string;
    purpose?: 'verify_email' | 'login_code' | 'password_reset';
    username?: string;
    profileId?: string;
  } = {};
  try {
    if (pendingRaw) pending = JSON.parse(pendingRaw);
  } catch {}

  const urlObj = new URL(href);
  const urlAction = urlObj.searchParams.get('cubioEmailAction');
  const purpose: 'verify_email' | 'login_code' | 'password_reset' =
    urlAction === 'login_code' || pending.purpose === 'login_code'
      ? 'login_code'
      : urlAction === 'password_reset' || pending.purpose === 'password_reset'
        ? 'password_reset'
        : 'verify_email';

  const email = (pending.email || localStorage.getItem('cag_account_email') || '').trim().toLowerCase();
  if (!email) {
    const error = 'Please reopen the verification link on the same browser you requested it from.';
    try {
      sessionStorage.setItem(PENDING_EMAIL_LINK_ERROR_KEY, error);
    } catch {}
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    return {
      handled: true,
      purpose,
      error,
    };
  }

  try {
    await signInWithEmailLink(auth, email, href);
    try {
      localStorage.removeItem(PENDING_EMAIL_LINK_KEY);
    } catch {}
    // Strip Firebase oobCode parameters cleanly from URL
    for (const param of ['apiKey', 'oobCode', 'mode', 'lang', 'continueUrl', 'cubioEmailAction']) {
      urlObj.searchParams.delete(param);
    }
    try {
      window.history.replaceState(null, '', urlObj.pathname + urlObj.search + urlObj.hash);
    } catch {}

    if (purpose === 'verify_email') {
      const profile = getMyProfile();
      const profileId = pending.profileId || profile.id;
      const username = pending.username || profile.name || 'Player';
      const userDocId = normalizeAccountId(username);
      const now = new Date().toISOString();
      const existingSnap = await getDoc(doc(db, 'accounts', profileId)).catch(() => null);
      const localHash = localStorage.getItem('cag_local_password_hash') || '';
      const existing = existingSnap?.exists() ? (existingSnap.data() as Partial<AccountRecord>) : {};

      const patch: Partial<AccountRecord> = {
        username: existing.username || username,
        usernameLower: (existing.username || username).toLowerCase(),
        profileId,
        passwordHash: existing.passwordHash || localHash,
        email,
        emailVerified: true,
        createdAt: existing.createdAt || now,
        updatedAt: now,
      };
      await setDoc(doc(db, 'accounts', profileId), patch, { merge: true });
      void userDocId;
      localStorage.setItem('cag_account_email', email);
      try {
        sessionStorage.setItem(
          PENDING_EMAIL_LINK_NOTICE_KEY,
          `Email ${email} is now verified and linked to your account.`
        );
      } catch {}
      window.dispatchEvent(new CustomEvent('cag_auth_changed'));
      return { handled: true, purpose, email };
    }

    if (purpose === 'login_code') {
      const resolved = await resolveAccountByUsernameOrEmail(pending.username || email);
      if (!resolved) {
        return { handled: true, purpose, error: 'No account was found for that email.' };
      }
      const data = resolved.data;
      const profileId = data.profileId;
      const [profileSnap] = await Promise.all([
        getDoc(doc(db, 'profiles', profileId)),
        import('./mapStorage')
          .then(({ syncUserOwnedMapsFromCloud }) => syncUserOwnedMapsFromCloud(profileId, data.username))
          .catch(() => []),
      ]);
      const pData = profileSnap.exists() ? profileSnap.data() : {};
      let avatar: AvatarConfig = {
        name: data.username,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      };
      try {
        if (pData.avatarJson) avatar = JSON.parse(String(pData.avatarJson));
      } catch {}
      avatar = attachLocalSkinToAvatar({ ...stripLocalSkinFromAvatar(avatar), name: data.username });

      const loadedProfile: PlayerProfile = {
        id: profileId,
        name: data.username,
        avatar,
        isPublic: pData.isPublic !== undefined ? Boolean(pData.isPublic) : true,
        mapsCleared: Number(pData.mapsCleared || 0),
        mapsCreated: Number(pData.mapsCreated || 0),
        partiesPlayed: Number(pData.partiesPlayed || 0),
        partiesWon: Number(pData.partiesWon || 0),
        addonsCreated: Number(pData.addonsCreated || 0),
        updatedAt: String(pData.updatedAt || new Date().toISOString()),
      };
      localStorage.setItem('cag_party_player_id', profileId);
      localStorage.setItem('cag_my_creator_id', profileId);
      localStorage.setItem('cag_player_profile', JSON.stringify(loadedProfile));
      localStorage.setItem('cag_player_avatar', JSON.stringify(loadedProfile.avatar));
      localStorage.setItem('cag_account_email', email);
      saveStoredAuthSession({
        username: data.username,
        profileId,
        hasPassword: Boolean(data.passwordHash),
        authenticated: true,
      });
      try {
        const { syncPetWalletFromCloud } = await import('./petService');
        await syncPetWalletFromCloud();
      } catch {}
      window.dispatchEvent(new CustomEvent('cag_profile_update'));
      window.dispatchEvent(new CustomEvent('cag_auth_changed'));
      return { handled: true, purpose, email };
    }

    try {
      sessionStorage.setItem(VERIFIED_RESET_EMAIL_KEY, email);
    } catch {}
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    return { handled: true, purpose: 'password_reset', email };
  } catch (err) {
    const error = err instanceof Error ? err.message : 'Email link verification failed or expired.';
    try {
      sessionStorage.setItem(PENDING_EMAIL_LINK_ERROR_KEY, error);
    } catch {}
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    return {
      handled: true,
      purpose,
      error,
    };
  }
}

// Trigger Firebase Authentication password reset email flow
export async function sendAccountPasswordResetEmail(
  emailInput: string
): Promise<{ success: boolean; error?: string }> {
  const trimmedEmail = emailInput.trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
    return { success: false, error: 'Please enter a valid email address.' };
  }

  try {
    await sendPasswordResetEmail(auth, trimmedEmail);
    return { success: true };
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';

    if (code === 'auth/invalid-email') {
      return { success: false, error: 'That email address does not look valid.' };
    }
    if (code === 'auth/user-not-found') {
      return { success: false, error: 'No Firebase account was found for that email address.' };
    }
    if (code === 'auth/too-many-requests') {
      return { success: false, error: 'Too many reset attempts. Please wait a few minutes and try again.' };
    }
    if (code === 'auth/operation-not-allowed') {
      return {
        success: false,
        error: 'Email/Password authentication is not enabled in the Firebase Console yet.',
      };
    }

    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to send password reset email.',
    };
  }
}

// Shared helper for federated Firebase Auth pop-up sign-in (Google, Apple Game Center, Microsoft)
async function signInWithFederatedProvider(
  providerKey: Exclude<AuthProviderType, 'password'>,
  providerLabel: string,
  idPrefix: string,
  authProvider: GoogleAuthProvider | OAuthProvider,
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  try {
    onProgress?.(18, `Connecting to ${providerLabel}...`);
    const credential = await signInWithPopup(auth, authProvider);
    const user = credential.user;
    const profileId = `${idPrefix}_${user.uid}`;
    const fallbackName =
      (user.displayName || user.email?.split('@')[0] || 'Player').trim().slice(0, 32) || 'Player';
    const now = new Date().toISOString();

    onProgress?.(48, 'Loading profile...');
    let loadedProfile: PlayerProfile | null = null;

    try {
      const profileSnap = await getDoc(doc(db, 'profiles', profileId));
      if (profileSnap.exists()) {
        const pData = profileSnap.data();
        const resolvedName = String(pData.name || fallbackName).trim() || fallbackName;
        let avatar: AvatarConfig = {
          name: resolvedName,
          color: '#ffffff',
          eyeStyle: 'normal',
          hat: 'none',
          trail: 'none',
        };
        try {
          if (pData.avatarJson) avatar = JSON.parse(pData.avatarJson);
        } catch {}

        loadedProfile = {
          id: profileId,
          name: resolvedName,
          avatar: attachLocalSkinToAvatar(stripLocalSkinFromAvatar(avatar)),
          isPublic: pData.isPublic !== undefined ? Boolean(pData.isPublic) : true,
          mapsCleared: Number(pData.mapsCleared || 0),
          mapsCreated: Number(pData.mapsCreated || 0),
          partiesPlayed: Number(pData.partiesPlayed || 0),
          partiesWon: Number(pData.partiesWon || 0),
          addonsCreated: Number(pData.addonsCreated || 0),
          updatedAt: String(pData.updatedAt || now),
        };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `profiles/${profileId}`);
    }

    if (!loadedProfile) {
      const defaultAvatar: AvatarConfig = attachLocalSkinToAvatar({
        name: fallbackName,
        color: '#ffffff',
        eyeStyle: 'normal',
        hat: 'none',
        trail: 'none',
      });

      loadedProfile = {
        id: profileId,
        name: fallbackName,
        avatar: defaultAvatar,
        isPublic: true,
        mapsCleared: 0,
        mapsCreated: 0,
        partiesPlayed: 0,
        partiesWon: 0,
        addonsCreated: 0,
        updatedAt: now,
      };

      try {
        const cloudSafeAvatarJson = JSON.stringify(stripLocalSkinFromAvatar(loadedProfile.avatar));
        const accountData: AccountRecord & { avatarJson: string } = {
          username: loadedProfile.name,
          usernameLower: loadedProfile.name.toLowerCase(),
          passwordHash: '',
          profileId,
          email: user.email || '',
          provider: providerKey,
          avatarJson: cloudSafeAvatarJson,
          createdAt: now,
          updatedAt: now,
        };
        await Promise.all([
          setDoc(doc(db, 'profiles', profileId), {
            id: profileId,
            name: loadedProfile.name,
            nameLower: loadedProfile.name.toLowerCase(),
            avatarJson: cloudSafeAvatarJson,
            isPublic: true,
            mapsCleared: 0,
            mapsCreated: 0,
            partiesPlayed: 0,
            partiesWon: 0,
            addonsCreated: 0,
            createdAt: now,
            updatedAt: now,
          }),
          setDoc(doc(db, 'accounts', profileId), accountData, { merge: true }),
        ]);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `profiles/${profileId}`);
      }
    } else {
      try {
        await setDoc(
          doc(db, 'accounts', profileId),
          {
            username: loadedProfile.name,
            usernameLower: loadedProfile.name.toLowerCase(),
            profileId,
            email: user.email || '',
            provider: providerKey,
            avatarJson: JSON.stringify(stripLocalSkinFromAvatar(loadedProfile.avatar)),
            updatedAt: now,
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `accounts/${profileId}`);
      }
    }

    localStorage.setItem('cag_party_player_id', profileId);
    localStorage.setItem('cag_my_creator_id', profileId);
    localStorage.setItem('cag_player_profile', JSON.stringify(loadedProfile));
    localStorage.setItem('cag_player_avatar', JSON.stringify(loadedProfile.avatar));

    saveStoredAuthSession({
      username: loadedProfile.name,
      profileId,
      hasPassword: true,
      authenticated: true,
      authProvider: providerKey,
    });

    onProgress?.(78, 'Syncing maps, pets & coins...');
    await Promise.all([
      import('./mapStorage')
        .then(({ syncUserOwnedMapsFromCloud }) => syncUserOwnedMapsFromCloud(profileId, loadedProfile!.name))
        .catch(() => []),
      import('./petService')
        .then(({ syncPetWalletFromCloud }) => syncPetWalletFromCloud())
        .catch(() => null),
    ]);

    window.dispatchEvent(new CustomEvent('cag_profile_update'));
    window.dispatchEvent(new CustomEvent('cag_auth_changed'));
    onProgress?.(100, 'Signed in!');

    return { success: true, profile: loadedProfile };
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { success: false, error: `${providerLabel} sign-in was cancelled.` };
    }
    if (code === 'auth/popup-blocked') {
      return {
        success: false,
        error: 'Pop-up was blocked by your browser. Please allow pop-ups and try again.',
      };
    }
    if (code === 'auth/operation-not-allowed') {
      return {
        success: false,
        error: `${providerLabel} sign-in is not enabled in the Firebase Console yet.`,
      };
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        success: false,
        error: `This domain is not authorized for ${providerLabel} sign-in in Firebase Console.`,
      };
    }
    if (code === 'auth/account-exists-with-different-credential') {
      return {
        success: false,
        error: 'An account already exists with this email using a different sign-in method.',
      };
    }

    return {
      success: false,
      error: err instanceof Error ? err.message : `${providerLabel} sign-in failed. Please try again.`,
    };
  }
}

// Sign in with Google via Firebase Authentication popup
export async function signInWithGoogleAccount(
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithFederatedProvider('google', 'Google', 'g', provider, onProgress);
}

// Sign in with Apple Game Center (uses Apple OAuth provider on web via Firebase Auth)
export async function signInWithAppleGameCenterAccount(
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const provider = new OAuthProvider('apple.com');
  provider.addScope('email');
  provider.addScope('name');
  return signInWithFederatedProvider('apple', 'Apple Game Center', 'gc', provider, onProgress);
}

// Sign in with Microsoft via Firebase Authentication popup
export async function signInWithMicrosoftAccount(
  onProgress?: AuthProgressCallback
): Promise<{
  success: boolean;
  profile?: PlayerProfile;
  error?: string;
}> {
  const provider = new OAuthProvider('microsoft.com');
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithFederatedProvider('microsoft', 'Microsoft', 'ms', provider, onProgress);
}

const RAW_ACCOUNT_ID_REGEX = /^(g|gc|ms|ply)_[A-Za-z0-9_-]{6,}$/;

export function isRawAccountIdString(value: string): boolean {
  return RAW_ACCOUNT_ID_REGEX.test(value.trim());
}

/**
 * Removes redundant legacy underscore alias docs in `accounts` (e.g. `gregory_el_goof`,
 * `josh_rarey`) after merging any credentials/fields into their canonical `accounts/${profileId}`
 * doc, and deletes empty orphan `accounts` / `profiles` docs that only have raw IDs with no content.
 */
export async function cleanupDuplicateAndOrphanAccounts(): Promise<{
  mergedCount: number;
  deletedCount: number;
}> {
  let mergedCount = 0;
  let deletedCount = 0;

  try {
    const [accountsSnap, profilesSnap, mapsSnap, worldsSnap, addonsSnap, pluginsSnap, soundsSnap, walletsSnap] =
      await Promise.all([
        getDocs(collection(db, 'accounts')),
        getDocs(collection(db, 'profiles')),
        getDocs(collection(db, 'maps')),
        getDocs(collection(db, 'worlds')),
        getDocs(collection(db, 'addons')),
        getDocs(collection(db, 'plugins')),
        getDocs(collection(db, 'sound_tracks')),
        getDocs(collection(db, 'pet_wallets')),
      ]);

    const activeOwnerIds = new Set<string>();
    const profileMap = new Map<string, Record<string, any>>();
    profilesSnap.forEach((d) => {
      const data = d.data() || {};
      profileMap.set(d.id, data);
      if (data.name && !isRawAccountIdString(String(data.name))) {
        activeOwnerIds.add(d.id);
      }
      if (Number(data.mapsCleared || 0) > 0 || Number(data.mapsCreated || 0) > 0 || Number(data.partiesWon || 0) > 0) {
        activeOwnerIds.add(d.id);
      }
    });

    mapsSnap.forEach((d) => {
      const data = d.data();
      if (data?.authorId) activeOwnerIds.add(String(data.authorId));
      if (data?.worldRecordHolderId) activeOwnerIds.add(String(data.worldRecordHolderId));
      if (data?.petWorldRecordHolderId) activeOwnerIds.add(String(data.petWorldRecordHolderId));
    });
    worldsSnap.forEach((d) => {
      if (d.data()?.authorId) activeOwnerIds.add(String(d.data().authorId));
    });
    addonsSnap.forEach((d) => {
      if (d.data()?.authorId) activeOwnerIds.add(String(d.data().authorId));
    });
    pluginsSnap.forEach((d) => {
      if (d.data()?.authorId) activeOwnerIds.add(String(d.data().authorId));
    });
    soundsSnap.forEach((d) => {
      if (d.data()?.authorId) activeOwnerIds.add(String(d.data().authorId));
    });
    walletsSnap.forEach((d) => {
      const data = d.data() || {};
      let w: any = data;
      try {
        if (data.walletJson) w = JSON.parse(data.walletJson);
      } catch {}
      if ((Array.isArray(w.ownedPets) && w.ownedPets.length > 0) || Number(w.coins || 0) > 0) {
        activeOwnerIds.add(d.id);
      }
    });

    const accountsById = new Map<string, Record<string, any>>();
    accountsSnap.forEach((d) => {
      accountsById.set(d.id, d.data() || {});
    });

    const toDeleteIds = new Set<string>();

    for (const [docId, data] of accountsById.entries()) {
      const pid = String(data.profileId || '').trim();
      const uname = String(data.username || data.name || '').trim();

      // Case 1: Redundant underscore/alias doc pointing to a canonical profileId doc
      if (pid && docId !== pid) {
        const canonical = accountsById.get(pid) || {};
        const mergedUsername = String(canonical.username || uname || '').trim();
        const mergedCreatedAt = [canonical.createdAt, data.createdAt]
          .filter((v): v is string => typeof v === 'string' && v.length > 0)
          .sort()[0] || new Date().toISOString();

        const mergedDoc: Record<string, any> = {
          ...data,
          ...canonical,
          profileId: pid,
          username: mergedUsername || pid,
          usernameLower: (mergedUsername || pid).toLowerCase(),
          passwordHash: canonical.passwordHash || data.passwordHash || '',
          email: canonical.email || data.email || '',
          emailVerified: Boolean(canonical.emailVerified || data.emailVerified),
          ownedMapIds: Array.from(
            new Set([
              ...(Array.isArray(data.ownedMapIds) ? data.ownedMapIds : []),
              ...(Array.isArray(canonical.ownedMapIds) ? canonical.ownedMapIds : []),
            ])
          ),
          createdAt: mergedCreatedAt,
          updatedAt: canonical.updatedAt || data.updatedAt || new Date().toISOString(),
        };

        await setDoc(doc(db, 'accounts', pid), mergedDoc, { merge: true }).catch(() => {});
        accountsById.set(pid, mergedDoc);
        mergedCount += 1;
        toDeleteIds.add(docId);
        continue;
      }

      // Case 2: Empty orphan / raw-ID stub account with no real username, no password/email, and no owned items
      const hasRealName = Boolean(uname) && !isRawAccountIdString(uname);
      const hasProfile = Boolean(profileMap.get(docId)?.name) && !isRawAccountIdString(String(profileMap.get(docId)?.name));
      const hasCredentials = Boolean(data.passwordHash || data.email);
      const ownsAnything = activeOwnerIds.has(docId) || (pid ? activeOwnerIds.has(pid) : false);

      if (!hasRealName && !hasProfile && !hasCredentials && !ownsAnything) {
        toDeleteIds.add(docId);
      }
    }

    // Delete redundant & empty stub docs in chunks
    const idsList = Array.from(toDeleteIds);
    for (let i = 0; i < idsList.length; i += 20) {
      const batch = idsList.slice(i, i + 20);
      await Promise.all(
        batch.map(async (id) => {
          try {
            await deleteDoc(doc(db, 'accounts', id));
            deletedCount += 1;
          } catch {}
        })
      );
    }
  } catch (err) {
    console.warn('Account cleanup notice:', err);
  }

  return { mergedCount, deletedCount };
}


