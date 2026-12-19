import React, { createContext, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
} from "firebase/auth";
import type { HelmguardClaims } from "@helmguard/contracts";
import { getFirebaseClient, isFirebaseConfigured } from "./firebase";

export interface AuthenticatedSession {
  uid: string;
  email: string;
  displayName: string;
  claims: HelmguardClaims;
}

interface AuthContextValue {
  session: AuthenticatedSession | null;
  loading: boolean;
  error: string | null;
  firebaseReady: boolean;
  signInWithPassword: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractClaims(raw: Record<string, unknown>): HelmguardClaims | null {
  if (raw.role === "admin" && typeof raw.siteId === "string" && raw.siteId.length >= 2) {
    return { role: "admin", siteId: raw.siteId };
  }
  if (
    raw.role === "worker" &&
    typeof raw.siteId === "string" &&
    raw.siteId.length >= 2 &&
    typeof raw.workerId === "string" &&
    raw.workerId.length >= 2
  ) {
    return { role: "worker", siteId: raw.siteId, workerId: raw.workerId };
  }
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const firebaseReady = isFirebaseConfigured();
  const [session, setSession] = useState<AuthenticatedSession | null>(null);
  const [loading, setLoading] = useState(firebaseReady);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseReady) {
      setLoading(false);
      return;
    }

    try {
      const { auth } = getFirebaseClient();
      const unsub = onAuthStateChanged(auth, async (user) => {
        if (!user) {
          setSession(null);
          setLoading(false);
          return;
        }
        try {
          const tokenResult = await user.getIdTokenResult(true);
          const claims = extractClaims(tokenResult.claims);
          if (!claims) {
            setError(
              "Account is missing authoritative site custom claims. Provision role and siteId via Admin SDK."
            );
            setSession(null);
          } else {
            setSession({
              uid: user.uid,
              email: user.email ?? "",
              displayName: user.displayName ?? user.email ?? "Authenticated User",
              claims,
            });
            setError(null);
          }
        } catch (err) {
          setError((err as Error).message);
          setSession(null);
        } finally {
          setLoading(false);
        }
      });
      return () => unsub();
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }, [firebaseReady]);

  const signInWithPassword = async (email: string, password: string): Promise<boolean> => {
    setError(null);

    if (!firebaseReady) {
      setError(
        "Firebase is not configured yet. Set VITE_FIREBASE_API_KEY and project variables in apps/web/.env.local."
      );
      return false;
    }

    try {
      const { auth } = getFirebaseClient();
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const tokenResult = await cred.user.getIdTokenResult(true);
      const claims = extractClaims(tokenResult.claims);
      if (!claims) {
        await fbSignOut(auth);
        setError("User lacks valid site-scoped custom claims (role + siteId).");
        return false;
      }
      setSession({
        uid: cred.user.uid,
        email: cred.user.email ?? email.trim(),
        displayName: cred.user.displayName ?? email.trim(),
        claims,
      });
      return true;
    } catch (err) {
      setError((err as Error).message || "Invalid email or password.");
      return false;
    }
  };

  const signOut = async () => {
    if (firebaseReady) {
      try {
        const { auth } = getFirebaseClient();
        await fbSignOut(auth);
      } catch {
        // Ignore network errors on sign out
      }
    }
    setSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        error,
        firebaseReady,
        signInWithPassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
