import React, { createContext, useContext, useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  systemScheme: ResolvedTheme;
  setPreference: (next: ThemePreference) => void;
  toggleTwoState: () => void;
}

const STORAGE_KEY = "color-scheme";

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applySchemeToDocument(pref: ThemePreference) {
  if (typeof document === "undefined") return;
  const metaValue = pref === "system" ? "light dark" : pref;
  const metas = Array.from(
    document.querySelectorAll<HTMLMetaElement>('meta[name="color-scheme"]')
  );
  if (metas.length === 0) {
    const meta = document.createElement("meta");
    meta.name = "color-scheme";
    meta.content = metaValue;
    document.head.appendChild(meta);
  } else {
    metas[0].content = metaValue;
    for (let i = 1; i < metas.length; i++) {
      metas[i].remove();
    }
  }

  if (pref === "system") {
    document.documentElement.removeAttribute("data-color-scheme");
  } else {
    document.documentElement.setAttribute("data-color-scheme", pref);
  }
}

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    // Ignore blocked storage
  }
  return "system";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [systemScheme, setSystemScheme] = useState<ResolvedTheme>("light");

  useEffect(() => {
    const initialPref = readStoredPreference();
    setPreferenceState(initialPref);
    applySchemeToDocument(initialPref);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateSystem = () => setSystemScheme(media.matches ? "dark" : "light");
    updateSystem();
    media.addEventListener("change", updateSystem);

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next = e.newValue === "light" || e.newValue === "dark" ? e.newValue : "system";
        setPreferenceState(next);
        applySchemeToDocument(next);
      }
    };
    window.addEventListener("storage", onStorage);

    return () => {
      media.removeEventListener("change", updateSystem);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setPreference = (next: ThemePreference) => {
    setPreferenceState(next);
    applySchemeToDocument(next);
    try {
      if (next === "system") {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {
      // Theme still applies even if persistence is blocked
    }
  };

  const resolved: ResolvedTheme = preference === "system" ? systemScheme : preference;

  const toggleTwoState = () => {
    const target: ResolvedTheme = resolved === "dark" ? "light" : "dark";
    if (target === systemScheme) {
      setPreference("system");
    } else {
      setPreference(target);
    }
  };

  return (
    <ThemeContext.Provider
      value={{ preference, resolved, systemScheme, setPreference, toggleTwoState }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}

export function ThemeSegmentedControl() {
  const { preference, systemScheme, setPreference } = useTheme();
  const options: Array<{
    value: ThemePreference;
    label: string;
    Icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  }> = [
    { value: "system", label: `System (${systemScheme === "dark" ? "Dark" : "Light"})`, Icon: Monitor },
    { value: "light", label: "Light", Icon: Sun },
    { value: "dark", label: "Dark", Icon: Moon },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Color theme preference"
      style={{
        display: "inline-flex",
        flexWrap: "wrap",
        gap: "0.3rem",
        padding: "0.3rem",
        borderRadius: "var(--hg-radius-md)",
        background: "var(--hg-surface-2)",
        border: "1.5px solid var(--hg-border-strong)",
        boxShadow: "var(--hg-clay-well)",
      }}
    >
      {options.map(({ value, label, Icon }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setPreference(value)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.45rem",
              minHeight: "44px",
              padding: "0.45rem 0.95rem",
              borderRadius: "var(--hg-radius-sm)",
              border: active ? "1.5px solid var(--hg-border-strong)" : "1.5px solid transparent",
              background: active
                ? "linear-gradient(180deg, var(--hg-surface-1) 0%, var(--hg-powder-peach) 100%)"
                : "transparent",
              color: active ? "var(--hg-text)" : "var(--hg-text-muted)",
              boxShadow: active ? "var(--hg-clay-btn)" : "none",
              fontFamily: "var(--hg-font-display)",
              fontWeight: active ? 800 : 600,
              fontSize: "var(--hg-text-sm)",
              cursor: "pointer",
              transition: "all 200ms var(--hg-ease-smooth)",
            }}
          >
            <Icon size={15} aria-hidden />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Compact Apple-style Sun/Moon pill toggle matching our UI target top bar.
 */
export function ThemeQuickToggle() {
  const { resolved, toggleTwoState } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTwoState}
      aria-label={resolved === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      title={resolved === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.2rem",
        minHeight: "44px",
        padding: "0.25rem",
        borderRadius: "var(--hg-radius-md)",
        background: "var(--hg-surface-2)",
        border: "1px solid var(--hg-border)",
        cursor: "pointer",
        color: "var(--hg-text)",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: "grid",
          placeItems: "center",
          width: "34px",
          height: "34px",
          borderRadius: "calc(var(--hg-radius-md) - 4px)",
          background: resolved === "light" ? "var(--hg-surface-1)" : "transparent",
          color: resolved === "light" ? "var(--hg-text)" : "var(--hg-text-muted)",
          boxShadow: resolved === "light" ? "0 1px 2px rgba(0,0,0,0.08)" : "none",
        }}
      >
        <Sun size={16} />
      </span>
      <span
        aria-hidden="true"
        style={{
          display: "grid",
          placeItems: "center",
          width: "34px",
          height: "34px",
          borderRadius: "calc(var(--hg-radius-md) - 4px)",
          background: resolved === "dark" ? "var(--hg-surface-1)" : "transparent",
          color: resolved === "dark" ? "var(--hg-text)" : "var(--hg-text-muted)",
          boxShadow: resolved === "dark" ? "0 1px 2px rgba(0,0,0,0.22)" : "none",
        }}
      >
        <Moon size={16} />
      </span>
    </button>
  );
}
