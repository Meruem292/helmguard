"use client";
// MascotUI runtime v3 — wraps every icon with 60fps GSAP + procedural spatial Web Audio.

import React, { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef } from "react";
import gsap from "gsap";
import { playAzzetIconAnimation, type GsapMotionFeel } from "./iconAnimations";
import { playSpatialIconSound, setSpatialAudioVolume } from "./spatialAudio";

export type MascotMotionFeel = GsapMotionFeel;

export interface MascotIconData {
  id: string;
  label: string;
  motionType: string;
  svg: string;
}

export interface MascotIconHandle {
  play: () => void;
  stop: () => void;
}

export interface MascotIconProps {
  size?: number | string;
  animate?: "hover" | "click" | "always" | "none";
  motion?: MascotMotionFeel;
  /** Play procedural stereo spatial Web Audio matched to this icon */
  sound?: boolean;
  volume?: number;
  /** Optional accessible title (omit when decorative inside labeled button) */
  title?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const setMascotAudioVolume = setSpatialAudioVolume;

/** Plays an icon's (or "emoji:<id>") procedural foley. */
export function playMascotSound(iconId: string, volume = 1, el?: HTMLElement | null): void {
  playSpatialIconSound(iconId, { volume, element: el ?? null });
}

const TRIGGER_SELECTOR = 'button, a, label, [role="button"], [data-mascotui-trigger]';

export function createMascotIcon(data: MascotIconData) {
  const Component = forwardRef<MascotIconHandle, MascotIconProps>(function MascotIcon(
    {
      size = 28,
      animate = "hover",
      motion = "playful-elastic",
      sound = false,
      volume = 1,
      title,
      className = "",
      style,
    },
    ref
  ) {
    const wrapRef = useRef<HTMLSpanElement | null>(null);
    const hostRef = useRef<HTMLSpanElement | null>(null);
    const tlRef = useRef<gsap.core.Timeline | null>(null);

    const play = useCallback(() => {
      if (sound) playSpatialIconSound(data.id, { volume, element: hostRef.current });
      if (!hostRef.current) return;
      if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      tlRef.current?.kill();
      tlRef.current = playAzzetIconAnimation(hostRef.current, data.motionType, motion, 0);
    }, [sound, volume, motion]);

    useImperativeHandle(
      ref,
      () => ({
        play,
        stop: () => {
          tlRef.current?.kill();
          tlRef.current = null;
        },
      }),
      [play]
    );

    // Placed inside a <button>, <a> or <label>, hover / focus-visible / click bind to that control.
    useEffect(() => {
      if (animate !== "hover" && animate !== "click") return;
      const ctrl = wrapRef.current?.closest(TRIGGER_SELECTOR) as HTMLElement | null;
      if (!ctrl) return;
      const onEnter = () => animate === "hover" && play();
      const onFocus = () => animate === "hover" && ctrl.matches(":focus-visible") && play();
      const onClick = () => animate === "click" && play();
      ctrl.addEventListener("mouseenter", onEnter);
      ctrl.addEventListener("focus", onFocus);
      ctrl.addEventListener("click", onClick);
      return () => {
        ctrl.removeEventListener("mouseenter", onEnter);
        ctrl.removeEventListener("focus", onFocus);
        ctrl.removeEventListener("click", onClick);
      };
    }, [animate, play]);

    useEffect(() => {
      if (!hostRef.current || animate !== "always") return;
      if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const ctx = gsap.context(() => {
        if (hostRef.current) tlRef.current = playAzzetIconAnimation(hostRef.current, data.motionType, motion, -1);
      }, hostRef);
      return () => ctx.revert();
    }, [animate, motion]);

    const dim = typeof size === "number" ? `${size}px` : size;
    const rawId = useId();
    const scopedSvg = useMemo(() => {
      const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
      return data.svg
        .replace(/\bid="([^"]+)"/g, `id="$1-${uid}"`)
        .replace(/url\(#([^)]+)\)/g, `url(#$1-${uid})`);
    }, [rawId]);
    const standalone = () => !wrapRef.current?.closest(TRIGGER_SELECTOR);
    return (
      <span
        ref={wrapRef}
        role={title ? "img" : undefined}
        aria-label={title}
        aria-hidden={title ? undefined : true}
        onMouseEnter={() => animate === "hover" && standalone() && play()}
        onClick={() => animate === "click" && standalone() && play()}
        className={className}
        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: dim, height: dim, ...style }}
      >
        <span
          ref={hostRef}
          style={{ width: "100%", height: "100%", display: "inline-flex" }}
          dangerouslySetInnerHTML={{ __html: scopedSvg }}
        />
      </span>
    );
  });

  Component.displayName = data.label;
  return Component;
}
