"use client";

import { motion, useMotionValue, useReducedMotion } from "framer-motion";
import Image from "next/image";
import { useCallback, useEffect, useRef } from "react";
import { HERO_GEOMETRY } from "@/lib/constants/hero-geometry";
import { UNIVERSITY_LOGOS, type UniversityLogo } from "@/lib/constants/universities";
import { RailArrow } from "./RailArrow";

const LOGO_ARROW = HERO_GEOMETRY.logoRail;

interface UniversityLogoRailProps {
  /** Seconds for one full pass of the logo list during auto-drift. */
  durationSeconds?: number;
  /** Rendered logo height in px. Width auto-sizes to preserve aspect ratio. */
  heightPx?: number;
  /** Gap between logos in px. */
  gapPx?: number;
  /** Fires when any logo is clicked — receives a name derived from the
   * logo's filename (e.g. `/images/universities/logo-00.webp` → `logo-00`).
   * Replace with real university names when the data is populated. */
  onSelect?: (name: string) => void;
}

/** Derive a display name from a logo asset path. Strips the directory
 * prefix and `.webp` suffix. Lives at module scope so it's a stable
 * reference across renders. */
function nameFromSrc(src: string): string {
  return (
    src
      .split("/")
      .pop()
      ?.replace(/\.webp$/, "") ?? src
  );
}

const HOVER_PAUSE_RESUME_MS = 800;
const CLICK_PAUSE_MS = 3500;
const NAV_DURATION_MS = 520;
const NAV_STEP_RATIO = 0.6; // each arrow click advances by 60% of visible width

/** ease-in-out cubic — same easing the chip rail uses for button-nav. */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** Horizontal university-logo rail. Same control model as the chip rail
 * (single RAF owns auto-drift + button tweens, no native scroll input,
 * arrow buttons appear on hover via the `:has()` rule in globals.css),
 * but:
 *
 *   • Drift direction is REVERSED — logos translate rightward (x grows
 *     toward 0 from a negative wrap) so new logos appear from the left.
 *   • No logo-snap on button clicks — the user explicitly opted out;
 *     it's fine for a logo to land half-shown at the rail edge.
 *   • Per-logo hover scales the logo up. */
export function UniversityLogoRail({
  durationSeconds = 185,
  heightPx = 84,
  gapPx = 64,
  onSelect,
}: UniversityLogoRailProps) {
  const reduced = useReducedMotion();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);

  const autoDriftRef = useRef(true);
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navTweenRef = useRef<{
    startX: number;
    targetX: number;
    startTs: number;
    duration: number;
  } | null>(null);

  const pauseDrift = useCallback((ms: number) => {
    autoDriftRef.current = false;
    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
    pauseTimerRef.current = setTimeout(() => {
      autoDriftRef.current = true;
    }, ms);
  }, []);

  // Single RAF that owns BOTH auto-drift and button-nav tweens. Runs
  // always (even under reduced motion) so button-nav still works;
  // only the drift loop is gated on the `reduced` flag.
  useEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;

    let raf = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = now - lastTs;
      lastTs = now;
      const half = inner.scrollWidth / 2;

      const tween = navTweenRef.current;
      if (tween) {
        const progress = Math.min(1, (now - tween.startTs) / tween.duration);
        const eased = easeInOutCubic(progress);
        x.set(tween.startX + (tween.targetX - tween.startX) * eased);
        if (progress >= 1) navTweenRef.current = null;
      } else if (!reduced && autoDriftRef.current && half > 0) {
        // Positive drift: logos slide RIGHT (new logos appear from the left).
        const pxPerSec = half / durationSeconds;
        x.set(x.get() + (pxPerSec * dt) / 1000);
      }

      // Seamless wrap into [-half, 0]. Tweens are pre-normalized, so we
      // only need to wrap when no tween is active.
      if (!navTweenRef.current && half > 0) {
        const v = x.get();
        if (v >= 0) x.set(v - half);
        else if (v < -half) x.set(v + half);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced, durationSeconds, x]);

  const handleNav = (dir: 1 | -1) => () => {
    const wrapper = wrapperRef.current;
    const inner = innerRef.current;
    if (!wrapper || !inner) return;
    const half = inner.scrollWidth / 2;
    if (half === 0) return;

    // Simple step-based nav (no logo-snap — user opted out of edge
    // alignment for logos). NEXT (>) moves logos left; PREV (<) moves right.
    const step = wrapper.clientWidth * NAV_STEP_RATIO;
    let startX = x.get();
    let targetX = startX - dir * step;

    while (targetX > 0) {
      targetX -= half;
      startX -= half;
    }
    while (targetX < -half) {
      targetX += half;
      startX += half;
    }
    x.set(startX);

    navTweenRef.current = {
      startX,
      targetX,
      startTs: performance.now(),
      duration: NAV_DURATION_MS,
    };
    pauseDrift(CLICK_PAUSE_MS);
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: wrapper is a hover-pause zone for auto-drift; keyboard nav lives on the arrow buttons inside
    <div
      ref={wrapperRef}
      className="cmps-rail relative w-full overflow-hidden"
      onMouseEnter={() => {
        autoDriftRef.current = false;
        if (pauseTimerRef.current) {
          clearTimeout(pauseTimerRef.current);
          pauseTimerRef.current = null;
        }
      }}
      onMouseLeave={() => pauseDrift(HOVER_PAUSE_RESUME_MS)}
    >
      <motion.div
        ref={innerRef}
        className="flex w-max items-center will-change-transform"
        style={{ x, gap: `${gapPx}px` }}
      >
        {UNIVERSITY_LOGOS.map((u) => (
          <LogoItem key={u.src} logo={u} heightPx={heightPx} onSelect={onSelect} />
        ))}
        {UNIVERSITY_LOGOS.map((u) => (
          <LogoItem
            key={`${u.src}--dup`}
            logo={u}
            heightPx={heightPx}
            ariaHidden
            onSelect={onSelect}
          />
        ))}
      </motion.div>

      <RailArrow
        side="left"
        ariaLabel="Previous universities"
        onClick={handleNav(-1)}
        sizePx={LOGO_ARROW.arrowSizePx}
        glyphSizePx={LOGO_ARROW.arrowGlyphSizePx}
        insetPx={LOGO_ARROW.arrowInsetPx}
        bgOpacity={75}
      />
      <RailArrow
        side="right"
        ariaLabel="Next universities"
        onClick={handleNav(1)}
        sizePx={LOGO_ARROW.arrowSizePx}
        glyphSizePx={LOGO_ARROW.arrowGlyphSizePx}
        insetPx={LOGO_ARROW.arrowInsetPx}
        bgOpacity={75}
      />
    </div>
  );
}

interface LogoItemProps {
  logo: UniversityLogo;
  heightPx: number;
  ariaHidden?: boolean;
  onSelect?: (name: string) => void;
}

function LogoItem({ logo, heightPx, ariaHidden, onSelect }: LogoItemProps) {
  // Computed pixel slot avoids next/image's "dimension modified" warning
  // and prevents layout shift on image decode.
  const renderedWidth = Math.round((logo.width * heightPx) / logo.height);
  const name = nameFromSrc(logo.src);
  return (
    <button
      type="button"
      onClick={onSelect ? () => onSelect(name) : undefined}
      aria-label={ariaHidden ? undefined : `Select university ${name}`}
      className="cmps-logo relative shrink-0 cursor-pointer bg-transparent transition-transform duration-[260ms] [transition-timing-function:var(--ease-out-quint)] hover:scale-110"
      style={{ width: `${renderedWidth}px`, height: `${heightPx}px` }}
      aria-hidden={ariaHidden}
      tabIndex={ariaHidden ? -1 : 0}
    >
      <Image
        src={logo.src}
        alt={ariaHidden ? "" : `University ${name}`}
        fill
        sizes={`${renderedWidth}px`}
        className="object-contain"
      />
    </button>
  );
}
