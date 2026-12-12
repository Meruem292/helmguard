"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut as fbSignOut } from "firebase/auth";
import type { HelmguardClaims } from "@helmguard/contracts";
import { getFirebaseClient, isFirebaseConfigured } from "./firebase";
import { DEMO_ACCOUNTS, type DemoAccount } from "./sandbox-seed";

export interface AuthenticatedSession {
  uid: string;
  email: string;
  displayName: string;
  claims: HelmguardClaims;
  mode: "firebase" | "sandbox";
}

interface AuthContextValue {
  session: AuthenticatedSession | null;
  loading: boolean;
  error: string | null;
  signInWithPassword: (email: string, password: string) => Promise<boolean>;
  signInDemoAccount: (account: DemoAccount) => Promise<boolean>;
  signOut: () => Promise<void>;
}

const SANDBOX_SESSION_KEY = "helmguard_sandbox_session_v1";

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
  const [session, setSession] = useState<AuthenticatedSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Restore sandbox session if present
    try {
      const saved = window.sessionStorage.getItem(SANDBOX_SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AuthenticatedSession;
        if (parsed?.claims?.siteId) {
          setSession(parsed);
          setLoading(false);
          return;
        }
      }
    } catch {
      // Ignore storage errors
    }

    if (!isFirebaseConfigured()) {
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
            setError("Account is missing authoritative site custom claims. Contact your site provisioning administrator.");
            setSession(null);
          } else {
            setSession({
              uid: user.uid,
              email: user.email ?? "",
              displayName: user.displayName ?? user.email ?? "Authenticated User",
              claims,
              mode: "firebase",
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
    } catch {
      setLoading(false);
    }
  }, []);

  const signInWithPassword = async (email: string, password: string): Promise<boolean> => {
    setError(null);

    if (isFirebaseConfigured()) {
      try {
        const { auth } = getFirebaseClient();
        const cred = await signInWithEmailAndPassword(auth, email, password);
        const tokenResult = await cred.user.getIdTokenResult(true);
        const claims = extractClaims(tokenResult.claims);
        if (!claims) {
          await fbSignOut(auth);
          setError("User lacks valid site-scoped custom claims.");
          return false;
        }
        setSession({
          uid: cred.user.uid,
          email: cred.user.email ?? email,
          displayName: cred.user.displayName ?? email,
          claims,
          mode: "firebase",
        });
        return true;
      } catch (err) {
        // Fallback to local sandbox matching demo credentials when emulators are offline
        const matchedDemo = DEMO_ACCOUNTS.find(
          (a) => a.email.toLowerCase() === email.trim().toLowerCase() && a.password === password
        );
        if (matchedDemo) {
          return signInDemoAccount(matchedDemo);
        }
        setError((err as Error).message || "Invalid email or password.");
        return false;
      }
    }

    const matchedDemo = DEMO_ACCOUNTS.find(
      (a) => a.email.toLowerCase() === email.trim().toLowerCase() && a.password === password
    );
    if (!matchedDemo) {
      setError("Invalid credentials. Use one of the provisioned site accounts below.");
      return false;
    }
    return signInDemoAccount(matchedDemo);
  };

  const signInDemoAccount = async (account: DemoAccount): Promise<boolean> => {
    setError(null);
    // Try Firebase Auth Emulator first if configured
    if (isFirebaseConfigured()) {
      try {
        const { auth } = getFirebaseClient();
        const cred = await signInWithEmailAndPassword(auth, account.email, account.password);
        const tokenResult = await cred.user.getIdTokenResult(true);
        const claims = extractClaims(tokenResult.claims);
        if (claims) {
          setSession({
            uid: cred.user.uid,
            email: cred.user.email ?? account.email,
            displayName: cred.user.displayName ?? account.displayName,
            claims,
            mode: "firebase",
          });
          return true;
        }
      } catch {
        // Emulator not running — continue cleanly into local sandbox mode
      }
    }

    const claims: HelmguardClaims =
      account.role === "admin"
        ? { role: "admin", siteId: account.siteId }
        : { role: "worker", siteId: account.siteId, workerId: account.workerId! };

    const nextSession: AuthenticatedSession = {
      uid: account.uid,
      email: account.email,
      displayName: account.displayName,
      claims,
      mode: "sandbox",
    };

    try {
      window.sessionStorage.setItem(SANDBOX_SESSION_KEY, JSON.stringify(nextSession));
    } catch {
      // Ignore storage errors
    }
    setSession(nextSession);
    return true;
  };

  const signOut = async () => {
    try {
      window.sessionStorage.removeItem(SANDBOX_SESSION_KEY);
    } catch {
      // Ignore
    }
    if (session?.mode === "firebase") {
      try {
        const { auth } = getFirebaseClient();
        await fbSignOut(auth);
      } catch {
        // Ignore
      }
    }
    setSession(null);
  };

  return (
    <AuthContext.Provider
      value={{ session, loading, error, signInWithPassword, signInDemoAccount, signOut }}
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
