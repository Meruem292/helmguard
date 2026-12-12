import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { AzzetEmoji, type AzzetEmojiName } from "@/azzet-kit";

export type MascotState =
  | "welcome"
  | "celebrate"
  | "empty-box"
  | "loading-sprint"
  | "error";

const STATE_CONFIG: Record<
  MascotState,
  { emoji: AzzetEmojiName; label: string }
> = {
  welcome: {
    emoji: "salute",
    label: "Helmguard clay safety beaver welcoming you on site",
  },
  celebrate: {
    emoji: "party",
    label: "Helmguard clay safety beaver celebrating completion",
  },
  "empty-box": {
    emoji: "thinking",
    label: "Helmguard clay safety beaver checking empty site queue",
  },
  "loading-sprint": {
    emoji: "rocket-hype",
    label: "Helmguard clay safety beaver loading telemetry",
  },
  error: {
    emoji: "bug-panic",
    label: "Helmguard clay safety beaver alerting on an issue",
  },
};

export function AzzetMascot({
  state = "welcome",
  size = 112,
  interactive = true,
  caption,
}: {
  state?: MascotState;
  size?: number;
  interactive?: boolean;
  caption?: string;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const avatarRef = useRef<HTMLDivElement | null>(null);
  const cfg = STATE_CONFIG[state];

  useEffect(() => {
    const el = avatarRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      if (state === "loading-sprint") {
        gsap.to(el, {
          y: -7,
          scaleX: 0.96,
          scaleY: 1.05,
          rotation: 2.5,
          duration: 0.42,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      } else if (state === "celebrate") {
        gsap.fromTo(
          el,
          { scaleX: 1.14, scaleY: 0.84, y: 12 },
          { scaleX: 1, scaleY: 1, y: 0, duration: 0.75, ease: "elastic.out(1.05, 0.42)" }
        );
      } else if (state === "error") {
        gsap.fromTo(
          el,
          { x: -6, scaleX: 1.06, scaleY: 0.94 },
          { x: 0, scaleX: 1, scaleY: 1, duration: 0.55, ease: "elastic.out(1.2, 0.32)" }
        );
      } else {
        gsap.fromTo(
          el,
          { scaleX: 1.1, scaleY: 0.88, y: 8, opacity: 0 },
          { scaleX: 1, scaleY: 1, y: 0, opacity: 1, duration: 0.68, ease: "elastic.out(1.05, 0.44)" }
        );
      }
    }, wrapRef);

    return () => ctx.revert();
  }, [state]);

  const handleClaySquish = () => {
    if (!interactive || !avatarRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(
      avatarRef.current,
      { scaleX: 1.12, scaleY: 0.86, rotation: -3 },
      { scaleX: 1, scaleY: 1, rotation: 0, duration: 0.72, ease: "elastic.out(1.05, 0.4)" }
    );
  };

  const emojiSize = Math.max(24, Math.round(size * 0.34));

  return (
    <div
      ref={wrapRef}
      style={{
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "0.5rem",
      }}
    >
      <div
        ref={avatarRef}
        onClick={handleClaySquish}
        onMouseEnter={handleClaySquish}
        style={{
          position: "relative",
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: "28%",
          background: "linear-gradient(160deg, var(--hg-surface-1) 0%, var(--hg-powder-peach) 100%)",
          border: "2.5px solid var(--hg-border-strong)",
          boxShadow: "var(--hg-shadow)",
          padding: "6px",
          cursor: interactive ? "pointer" : "default",
          display: "grid",
          placeItems: "center",
          transformOrigin: "center bottom",
        }}
      >
        <img
          src="/helmguard-beaver.png"
          alt={cfg.label}
          width={size}
          height={size}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            borderRadius: "23%",
            display: "block",
            boxShadow: "inset 0 2px 4px rgba(255,255,255,0.6)",
          }}
        />
        <span
          style={{
            position: "absolute",
            right: "-8px",
            bottom: "-8px",
            width: `${emojiSize + 12}px`,
            height: `${emojiSize + 12}px`,
            borderRadius: "9999px",
            background: "linear-gradient(165deg, var(--hg-surface-1) 0%, var(--hg-powder-sand) 100%)",
            border: "2px solid var(--hg-border-strong)",
            boxShadow: "var(--hg-clay-btn)",
            display: "grid",
            placeItems: "center",
          }}
        >
          <AzzetEmoji
            name={cfg.emoji}
            size={emojiSize}
            trigger={state === "celebrate" ? "loop" : "mount"}
          />
        </span>
      </div>
      {caption && (
        <span
          style={{
            fontFamily: "var(--hg-font-display)",
            fontSize: "var(--hg-text-xs)",
            fontWeight: 800,
            color: "var(--hg-text-muted)",
            textAlign: "center",
          }}
        >
          {caption}
        </span>
      )}
    </div>
  );
}

/**
 * Stop-Motion Claymation Squash-and-Stretch Card Stagger Entrance (respects prefers-reduced-motion).
 */
export function useTactileEntrance(deps: React.DependencyList = []) {
  const scopeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const cards = scope.querySelectorAll("[data-animate='card']");
    if (cards.length === 0) return;

    const ctx = gsap.context(() => {
      gsap.from(cards, {
        y: 18,
        opacity: 0,
        scaleX: 1.03,
        scaleY: 0.94,
        transformOrigin: "center bottom",
        duration: 0.62,
        stagger: 0.055,
        ease: "elastic.out(1, 0.46)",
        clearProps: "transform,opacity,transformOrigin",
      });
    }, scope);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return scopeRef;
}
