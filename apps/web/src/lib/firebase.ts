import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getAuth, connectAuthEmulator, type Auth } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, type Firestore } from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator, type Functions } from "firebase/functions";

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let functions: Functions | null = null;
let emulatorsConnected = false;

export function isFirebaseConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_FIREBASE_API_KEY ||
      import.meta.env.VITE_USE_EMULATORS === "true"
  );
}

export function getFirebaseClient(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  functions: Functions;
} {
  if (!app) {
    app =
      getApps()[0] ??
      initializeApp({
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? "demo-helmguard-api-key",
        authDomain:
          import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "demo-helmguard.firebaseapp.com",
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "demo-helmguard",
        messagingSenderId:
          import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? "1234567890",
        appId:
          import.meta.env.VITE_FIREBASE_APP_ID ?? "1:1234567890:web:helmguard",
      });
    auth = getAuth(app);
    db = getFirestore(app);
    functions = getFunctions(app, "asia-southeast1");

    if (
      !emulatorsConnected &&
      import.meta.env.VITE_USE_EMULATORS === "true" &&
      typeof window !== "undefined"
    ) {
      connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
      connectFirestoreEmulator(db, "127.0.0.1", 8080);
      connectFunctionsEmulator(functions, "127.0.0.1", 5001);
      emulatorsConnected = true;
    }
  }

  return { app, auth: auth!, db: db!, functions: functions! };
}
