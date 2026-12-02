import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AvatarConfig } from '../types';
import { getStoredAuthSession } from './authService';
import { stripLocalSkinFromAvatar } from './avatarStyle';
import { getMyProfile } from './profileService';

export type ForumPostStatus = 'open' | 'completed';

export interface ForumPost {
  id: string;
  title: string;
  body: string;
  authorId: string;
  authorName: string;
  authorAvatarJson?: string;
  status: ForumPostStatus;
  answerCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface ForumAnswer {
  id: string;
  postId: string;
  body: string;
  authorId: string;
  authorName: string;
  authorAvatarJson?: string;
  createdAt: string;
}

export const FORUM_TITLE_MAX = 140;
export const FORUM_BODY_MAX = 2500;
export const FORUM_ANSWER_MAX = 2000;

export function getCurrentForumActor(): {
  id: string;
  name: string;
  avatar: AvatarConfig;
  authenticated: boolean;
} {
  const session = getStoredAuthSession();
  const profile = getMyProfile();
  const name =
    (session?.authenticated && session.username ? session.username.trim() : '') ||
    (profile?.name ? profile.name.trim() : '') ||
    'Guest';
  const id =
    (session?.authenticated && session.profileId ? session.profileId.trim() : '') ||
    profile?.id ||
    'guest';
  const cleanAvatar = stripLocalSkinFromAvatar({
    ...profile.avatar,
    name: name.slice(0, 32),
  });
  return {
    id: String(id).slice(0, 128),
    name: name.slice(0, 32),
    avatar: cleanAvatar,
    authenticated: Boolean(session?.authenticated),
  };
}

export function isMyForumPost(post: Pick<ForumPost, 'authorId' | 'authorName'>): boolean {
  const actor = getCurrentForumActor();
  if (post.authorId && actor.id && post.authorId === actor.id && actor.id !== 'guest') {
    return true;
  }
  if (
    actor.authenticated &&
    post.authorName &&
    actor.name &&
    post.authorName.trim().toLowerCase() === actor.name.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

export function parseForumAvatar(avatarJson?: string, fallbackName = 'Player'): AvatarConfig {
  try {
    if (avatarJson) {
      const parsed = JSON.parse(avatarJson);
      if (parsed && typeof parsed === 'object') {
        return {
          name: String(parsed.name || fallbackName),
          color: String(parsed.color || '#ffffff'),
          eyeStyle: parsed.eyeStyle || 'normal',
          hat: parsed.hat || 'none',
          trail: parsed.trail || 'none',
          customHatImg: parsed.customHatImg,
        };
      }
    }
  } catch {}
  return {
    name: fallbackName,
    color: '#ffffff',
    eyeStyle: 'normal',
    hat: 'none',
    trail: 'none',
  };
}

export function subscribeForumPosts(
  onPosts: (posts: ForumPost[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'forums'), orderBy('updatedAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({
          ...(d.data() as Omit<ForumPost, 'id'>),
          id: d.id,
        }))
        .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
      onPosts(rows);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'forums');
      getDocs(query(collection(db, 'forums'), limit(150)))
        .then((snap) => {
          const rows = snap.docs
            .map((d) => ({
              ...(d.data() as Omit<ForumPost, 'id'>),
              id: d.id,
            }))
            .sort((a, b) =>
              (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')
            );
          onPosts(rows);
        })
        .catch((fallbackErr) => {
          onError?.(fallbackErr);
        });
    }
  );
}

export function subscribeForumAnswers(
  postId: string,
  onAnswers: (answers: ForumAnswer[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `forums/${postId}/answers`;
  const q = query(collection(db, 'forums', postId, 'answers'), orderBy('createdAt', 'asc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({
          ...(d.data() as Omit<ForumAnswer, 'id'>),
          id: d.id,
        }))
        .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
      onAnswers(rows);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
      getDocs(query(collection(db, 'forums', postId, 'answers'), limit(250)))
        .then((snap) => {
          const rows = snap.docs
            .map((d) => ({
              ...(d.data() as Omit<ForumAnswer, 'id'>),
              id: d.id,
            }))
            .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
          onAnswers(rows);
        })
        .catch((fallbackErr) => {
          onError?.(fallbackErr);
        });
    }
  );
}

export async function createForumQuestion(params: {
  title: string;
  body: string;
}): Promise<ForumPost> {
  const cleanTitle = params.title.trim().slice(0, FORUM_TITLE_MAX);
  const cleanBody = params.body.trim().slice(0, FORUM_BODY_MAX);
  if (!cleanTitle) {
    throw new Error('Please enter a question title.');
  }
  if (!cleanBody) {
    throw new Error('Please enter your question details.');
  }

  const actor = getCurrentForumActor();
  const id = `frm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();

  const post: ForumPost = {
    id,
    title: cleanTitle,
    body: cleanBody,
    authorId: actor.id,
    authorName: actor.name,
    authorAvatarJson: JSON.stringify(actor.avatar).slice(0, 4000),
    status: 'open',
    answerCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'forums', id), post);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `forums/${id}`);
    throw err;
  }

  return post;
}

export async function postForumAnswer(postId: string, body: string): Promise<ForumAnswer> {
  const cleanBody = body.trim().slice(0, FORUM_ANSWER_MAX);
  if (!cleanBody) {
    throw new Error('Please write an answer before posting.');
  }

  const actor = getCurrentForumActor();
  const id = `ans_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();

  const answer: ForumAnswer = {
    id,
    postId,
    body: cleanBody,
    authorId: actor.id,
    authorName: actor.name,
    authorAvatarJson: JSON.stringify(actor.avatar).slice(0, 4000),
    createdAt: now,
  };

  try {
    await Promise.all([
      setDoc(doc(db, 'forums', postId, 'answers', id), answer),
      setDoc(
        doc(db, 'forums', postId),
        {
          answerCount: increment(1),
          updatedAt: now,
        },
        { merge: true }
      ),
    ]);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `forums/${postId}/answers/${id}`);
    throw err;
  }

  return answer;
}

export async function setForumQuestionStatus(
  post: ForumPost,
  status: ForumPostStatus
): Promise<void> {
  if (!isMyForumPost(post)) {
    throw new Error('Only the person who asked this question can mark it complete.');
  }
  const now = new Date().toISOString();
  try {
    await setDoc(
      doc(db, 'forums', post.id),
      {
        status,
        updatedAt: now,
        completedAt: status === 'completed' ? now : '',
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `forums/${post.id}`);
    throw err;
  }
}
