import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './config';
import type { UserProfile } from '@/lib/types';

const googleProvider = new GoogleAuthProvider();

export async function ensureUserProfile(user: User, displayName?: string): Promise<void> {
  try {
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      await setDoc(userRef, {
        email: user.email,
        displayName: displayName || user.displayName || '',
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Failed to save profile to Firestore (database may not be created):', err);
  }
}

// --- Email/Password Registration ---
export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName });
  await ensureUserProfile(credential.user, displayName);
  return credential.user;
}

// --- Email/Password Login ---
export async function loginWithEmail(
  email: string,
  password: string
): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

// --- Google Sign-In ---
export async function loginWithGoogle(): Promise<User> {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    await ensureUserProfile(credential.user);
    return credential.user;
  } catch (err: unknown) {
    const errorCode = (err as { code?: string })?.code || '';
    const popupFailureCodes = [
      'auth/popup-blocked',
      'auth/popup-closed-by-user',
      'auth/cancelled-popup-request',
      '',
    ];
    if (popupFailureCodes.includes(errorCode)) {
      // signInWithRedirect → page reload → onAuthStateChanged picks up the session
      await signInWithRedirect(auth, googleProvider);
      return null as unknown as User;
    }
    throw err;
  }
}

// --- Sign Out ---
export async function signOut(): Promise<void> {
  await firebaseSignOut(auth);
}

// --- Get User Profile ---
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) return null;

    return {
      uid,
      ...userSnap.data(),
    } as UserProfile;
  } catch (err) {
    console.warn('Failed to fetch profile from Firestore:', err);
    return null;
  }
}
