import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './config';
import type { UserProfile } from '@/lib/types';

const googleProvider = new GoogleAuthProvider();

// --- Create user profile in Firestore ---
async function createUserProfile(user: User, displayName?: string): Promise<void> {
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
    console.warn('Firestore 프로필 저장 실패 (DB 미생성 가능):', err);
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
  await createUserProfile(credential.user, displayName);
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
  const credential = await signInWithPopup(auth, googleProvider);
  await createUserProfile(credential.user);
  return credential.user;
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
    console.warn('Firestore 프로필 조회 실패:', err);
    return null;
  }
}
