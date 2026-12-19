import type React from "react";
import { useEffect, useRef } from "react";
import gsap from "gsap";

/**
 * Editorial GSAP Stagger Entrance for Console Panels & Cards (respects prefers-reduced-motion).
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
        y: 16,
        opacity: 0,
        duration: 0.55,
        stagger: 0.05,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });
    }, scope);

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return scopeRef;
}
