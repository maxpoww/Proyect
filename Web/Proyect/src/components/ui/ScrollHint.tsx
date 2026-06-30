"use client";

import type { CSSProperties } from "react";
import { useCallback } from "react";
import { useLenis } from "@/components/providers";
import { HERO_GEOMETRY } from "@/lib/constants/hero-geometry";
import { cn } from "@/lib/utils/cn";

interface ScrollHintProps {
  targetId: string;
  className?: string;
  /** Delay before the one-shot intro "beat" (disc fade + chevron color
   * reveal) fires. Wired to the `--reveal-delay` CSS variable consumed
   * by `cmps-scroll-arrow-reveal` / `cmps-scroll-disc-fade` in globals.css.
   * Default 1500ms is tuned for initial page load; HeroSection passes a
   * shorter value (~700ms) on post-morph remounts so the beat lands the
   * moment the box settles. */
  beatDelayMs?: number;
}

/** Ambient downward chevron that bobs gently. Click → smooth-scrolls
 * to `#${targetId}` over 0.8s with a quintic ease-out. The intro "beat"
 * (disc fade + chevron color reveal) plays once at mount — remount the
 * component to replay it, optionally with a different `beatDelayMs`. */
export function ScrollHint({ targetId, className, beatDelayMs = 1500 }: ScrollHintProps) {
  const lenis = useLenis();

  const handleClick = useCallback(() => {
    const target = document.getElementById(targetId);
    if (!target) return;
    if (lenis) {
      lenis.scrollTo(target, { duration: 0.8, easing: (t) => 1 - (1 - t) ** 5 });
    } else {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [lenis, targetId]);

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Scroll to next section"
      className={cn(
        "cmps-float-y cmps-scroll-attention group relative inline-flex items-center justify-center rounded-full",
        "text-white opacity-85 transition-opacity duration-[250ms] [transition-timing-function:var(--ease-out-quint)]",
        "hover:opacity-100 focus-visible:opacity-100",
        className,
      )}
      style={
        {
          width: `${HERO_GEOMETRY.scrollHint.sizePx}px`,
          height: `${HERO_GEOMETRY.scrollHint.sizePx}px`,
          "--reveal-delay": `${beatDelayMs}ms`,
        } as CSSProperties
      }
    >
      <Chevron />
    </button>
  );
}

function Chevron() {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}
