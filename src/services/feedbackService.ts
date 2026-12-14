import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { isCubioAdmin } from './adminService';
import { getStoredAuthSession } from './authService';
import { getMyProfile } from './profileService';

export type FeedbackCategory = 'Idea' | 'Bug' | 'Gameplay' | 'Other';

export interface FeedbackEntry {
  id: string;
  senderName: string;
  senderId: string;
  category: FeedbackCategory;
  subject: string;
  message: string;
  createdAt: string;
}

export async function submitFeedback(params: {
  category: FeedbackCategory;
  subject?: string;
  message: string;
}): Promise<FeedbackEntry> {
  const cleanMsg = params.message.trim().slice(0, 2000);
  if (!cleanMsg) {
    throw new Error('Please write your feedback message first.');
  }
  const cleanSubject = (params.subject || '').trim().slice(0, 140);
  const session = getStoredAuthSession();
  const profile = getMyProfile();
  const senderName =
    (session?.authenticated && session.username ? session.username.trim() : '') ||
    (profile?.name ? profile.name.trim() : '') ||
    'Guest';
  const senderId =
    (session?.authenticated && session.profileId ? session.profileId : '') ||
    profile?.id ||
    'guest';

  const id = `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const entry: FeedbackEntry = {
    id,
    senderName: senderName.slice(0, 64),
    senderId: String(senderId).slice(0, 128),
    category: params.category || 'Other',
    subject: cleanSubject,
    message: cleanMsg,
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'feedback', id), entry);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `feedback/${id}`);
    throw err;
  }

  return entry;
}

export async function listAllFeedback(): Promise<FeedbackEntry[]> {
  if (!isCubioAdmin()) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'feedback'), orderBy('createdAt', 'desc'), limit(400))
    );
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<FeedbackEntry, 'id'>),
      id: d.id,
    }));
  } catch {
    try {
      const snap = await getDocs(query(collection(db, 'feedback'), limit(400)));
      return snap.docs
        .map((d) => ({
          ...(d.data() as Omit<FeedbackEntry, 'id'>),
          id: d.id,
        }))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'feedback');
      return [];
    }
  }
}

export async function deleteFeedbackItem(id: string): Promise<void> {
  if (!isCubioAdmin()) throw new Error('Only authorized admins can delete feedback.');
  try {
    await deleteDoc(doc(db, 'feedback', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `feedback/${id}`);
    throw err;
  }
}

export async function deleteAllFeedback(ids: string[]): Promise<void> {
  if (!isCubioAdmin()) throw new Error('Only authorized admins can delete feedback.');
  for (const id of ids) {
    try {
      await deleteDoc(doc(db, 'feedback', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `feedback/${id}`);
    }
  }
}
