import { FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import { Auth, getAuth, signInAnonymously } from "firebase/auth";
import { Firestore, getFirestore } from "firebase/firestore";
import { ensurePlayerId } from "@/lib/session";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedAuth: Auth | null = null;
let authInitPromise: Promise<string> | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!isFirebaseConfigured) {
    throw new Error(
      "إعدادات Firebase غير مكتملة. يرجى إضافة متغيرات NEXT_PUBLIC_FIREBASE_* في ملف .env.local."
    );
  }
  if (cachedApp) return cachedApp;
  cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return cachedApp;
}

export function getDb(): Firestore {
  if (cachedDb) return cachedDb;
  cachedDb = getFirestore(getFirebaseApp());
  return cachedDb;
}

export function getFirebaseAuth(): Auth {
  if (cachedAuth) return cachedAuth;
  cachedAuth = getAuth(getFirebaseApp());
  return cachedAuth;
}

/**
 * Ensures the player has a stable identity.
 * Attempts Firebase Anonymous Auth first so strict `firestore.rules` work seamlessly,
 * and falls back to a localStorage UUID if Anonymous Auth is not enabled on the project.
 */
export async function resolvePlayerIdentity(): Promise<string> {
  if (!isFirebaseConfigured) {
    return ensurePlayerId();
  }
  if (authInitPromise) return authInitPromise;

  authInitPromise = (async () => {
    try {
      const auth = getFirebaseAuth();
      if (auth.currentUser?.uid) {
        return ensurePlayerId(auth.currentUser.uid);
      }
      const cred = await signInAnonymously(auth);
      return ensurePlayerId(cred.user.uid);
    } catch {
      // Fallback if Anonymous Auth isn't enabled in Firebase Console
      return ensurePlayerId();
    }
  })();

  return authInitPromise;
}
