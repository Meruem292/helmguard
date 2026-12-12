"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef } from "react";
import type gsap from "gsap";
import { AZZET_EMOJIS, type AzzetEmojiName } from "./emojis/emoji-registry";
import { playEmojiGsap } from "./emojiAnimations";
import { playSpatialIconSound } from "./spatialAudio";

export interface AzzetEmojiProps {
  name: AzzetEmojiName;
  /** Rendered px size (default 32). Emojis are 128×128 vector artboards. */
  size?: number;
  /** "hover" (default), "click", "loop", "mount" or "none" */
  trigger?: "hover" | "click" | "loop" | "mount" | "none";
  /** Play the emoji's procedural spatial sound when it animates */
  sound?: boolean;
  volume?: number;
  className?: string;
  title?: string;
}

export function AzzetEmoji({
  name,
  size = 32,
  trigger = "hover",
  sound = false,
  volume = 1,
  className,
  title,
}: AzzetEmojiProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const data = AZZET_EMOJIS[name];

  const play = useCallback(
    (loop = false) => {
      const el = ref.current;
      if (!el) return;
      if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      tl.current?.kill();
      tl.current = playEmojiGsap(el, name, loop ? -1 : 0);
      if (sound) playSpatialIconSound(`emoji:${name}`, { volume, element: el });
    },
    [name, sound, volume]
  );

  useEffect(() => {
    if (trigger === "loop") play(true);
    else if (trigger === "mount") play(false);
    return () => {
      tl.current?.kill();
    };
  }, [trigger, play]);

  const rawId = useId();
  const scopedSvg = useMemo(() => {
    if (!data) return "";
    const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
    return data.svg
      .replace("<svg ", `<svg width="${size}" height="${size}" `)
      .replace(/\bid="([^"]+)"/g, `id="$1-${uid}"`)
      .replace(/url\(#([^)]+)\)/g, `url(#$1-${uid})`);
  }, [data, rawId, size]);

  if (!data) return null;
  return (
    <span
      ref={ref}
      role="img"
      aria-label={title ?? data.label}
      title={title ?? data.label}
      className={className}
      style={{ display: "inline-flex", width: size, height: size, lineHeight: 0 }}
      onMouseEnter={trigger === "hover" ? () => play(false) : undefined}
      onClick={trigger === "click" ? () => play(false) : undefined}
      dangerouslySetInnerHTML={{ __html: scopedSvg }}
    />
  );
}

export default AzzetEmoji;
