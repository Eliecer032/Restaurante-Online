import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';

const DEFAULT_FIREBASE_WEB_CONFIG = {
  apiKey: 'AIzaSyCTfKoNttXCvZSx_Y08srGbd72AjsTaje4',
  authDomain: 'gen-lang-client-0074265457.firebaseapp.com',
  projectId: 'gen-lang-client-0074265457',
  storageBucket: 'gen-lang-client-0074265457.firebasestorage.app',
  messagingSenderId: '75939405405'
};

const firebaseConfig = {
  apiKey:
    (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) ||
    DEFAULT_FIREBASE_WEB_CONFIG.apiKey,
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) ||
    DEFAULT_FIREBASE_WEB_CONFIG.authDomain,
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) ||
    DEFAULT_FIREBASE_WEB_CONFIG.projectId,
  storageBucket:
    (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) ||
    DEFAULT_FIREBASE_WEB_CONFIG.storageBucket,
  messagingSenderId:
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) ||
    DEFAULT_FIREBASE_WEB_CONFIG.messagingSenderId,
  ...(import.meta.env.VITE_FIREBASE_APP_ID
    ? { appId: import.meta.env.VITE_FIREBASE_APP_ID as string }
    : {})
};

export const FIRESTORE_DATABASE_ID =
  (import.meta.env.VITE_FIREBASE_DATABASE_ID as string | undefined) ||
  'ai-studio-android-restaura-a9e6928f-fca5-4ae5-9cb4-7c126d050635';

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

export function getFirestoreDb(): Firestore | null {
  if (!isFirebaseConfigured()) {
    return null;
  }
  if (!appInstance) {
    appInstance = initializeApp(firebaseConfig);
  }
  if (!dbInstance) {
    dbInstance = getFirestore(appInstance, FIRESTORE_DATABASE_ID);
  }
  return dbInstance;
}
