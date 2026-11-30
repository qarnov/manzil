import { getApp, getApps, initializeApp, type FirebaseOptions } from "firebase/app";
import { Capacitor } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import {
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithCredential,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
  type User,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim();

const firebaseConfig: FirebaseOptions = {
  apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || undefined,
  projectId,
  appId,
};

const isConfigured = Boolean(apiKey && projectId && appId);

export const firebaseApp = isConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const firestore = firebaseApp ? getFirestore(firebaseApp) : null;

let clientAuth: Auth | null = null;

/** Firebase Auth is only available in the browser layer, never during SSR. */
export function getClientAuth(): Auth | null {
  if (!firebaseApp || typeof window === "undefined") return null;
  if (clientAuth) return clientAuth;

  try {
    clientAuth = Capacitor.isNativePlatform()
      ? initializeAuth(firebaseApp, { persistence: indexedDBLocalPersistence })
      : getAuth(firebaseApp);
  } catch (error) {
    // Hot reload or another module may have initialized the app's Auth instance.
    if ((error as { code?: string }).code !== "auth/already-initialized") throw error;
    clientAuth = getAuth(firebaseApp);
  }

  return clientAuth;
}

/** Sign in natively on Android/iOS, then share that identity with Firestore's JS SDK. */
export async function signInWithGoogle(): Promise<User> {
  const auth = getClientAuth();
  if (!auth) throw new Error("Firebase is not configured for this build.");

  if (Capacitor.isNativePlatform()) {
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result.credential?.idToken;
    if (!idToken) throw new Error("Google sign-in did not return an ID token.");

    const credential = GoogleAuthProvider.credential(idToken);
    return (await signInWithCredential(auth, credential)).user;
  }

  return (await signInWithPopup(auth, new GoogleAuthProvider())).user;
}

export async function signOutOfManzil(): Promise<void> {
  const auth = getClientAuth();
  if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut();
  if (auth) await firebaseSignOut(auth);
}
