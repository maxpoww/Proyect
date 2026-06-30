"use client";

import { motion, useMotionValue, useReducedMotion, type Variants } from "framer-motion";
import { useCallback, useEffect, useRef } from "react";
import { HERO_GEOMETRY } from "@/lib/constants/hero-geometry";
import { EASE_OUT_QUINT } from "@/lib/utils/easings";
import { Chip, type ChipData } from "./Chip";
import { RailArrow } from "./RailArrow";

const CB = HERO_GEOMETRY.commandBar;
const RAIL = HERO_GEOMETRY.rail;

interface ChipRowProps {
  chips: ChipData[];
  /** Seconds for one full pass of the chip list during auto-drift.
   * Defaults to 120s — quiet drift that reads as a slowly evolving rail. */
  durationSeconds?: number;
  /** Fires after the left arrow nav settles. */
  onPrev?: () => void;
  /** Fires after the right arrow nav settles. */
  onNext?: () => void;
  /** Fires when any chip is clicked — receives the chip's label
   * (or id when the chip has no label). */
  onSelect?: (value: string) => void;
  /** Skip the entry stagger and render the rail in its "shown" state
   * immediately. Used by parents that mount the rail multiple times
   * (e.g. after a hide → show cycle) so the chip-by-chip reveal only
   * plays on the page's first mount, not on every remount. */
  instantReveal?: boolean;
}

/* --- Entry-animation timing (seconds) -------------------------------------
 * Stagger reveals chips from y=-(chipH+14) → y=0; the rail's overflow-clip
 * hides them during entry. Auto-drift starts as the first chip lands so
 * the two motions blend into one piece of choreography.
 * ------------------------------------------------------------------------- */
const CHIP_REVEAL_DELAY = 0.95;
const CHIP_STAGGER = 0.05;
const CHIP_DURATION = 0.45;
const AUTO_DRIFT_START_MS = (CHIP_REVEAL_DELAY + CHIP_DURATION) * 1000;

const HOVER_PAUSE_RESUME_MS = 800; // resume drift this long after pointer-leave
const CLICK_PAUSE_MS = 3500; // pause after arrow nav so user can read landing
const NAV_DURATION_MS = 520; // smooth duration of one button-click tween
const SAFE_GAP_PX = 4; // breathing room between an arrow button and the nearest pill edge

const railVariants: Variants = {
  hidden: {},
  show: {
    transition: { delayChildren: CHIP_REVEAL_DELAY, staggerChildren: CHIP_STAGGER },
  },
};

const chipVariants: Variants = {
  hidden: { y: -(HERO_GEOMETRY.chip.heightPx + 14) },
  show: { y: 0, transition: { duration: CHIP_DURATION, ease: EASE_OUT_QUINT } },
};

/** ease-in-out cubic — feels appropriate for a discrete button-driven jump. */
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** Horizontal chip rail. No native scroll input (overflow: hidden + transform).
 *
 *   • Auto-drift: a single RAF loop slides the inner row leftward at a
 *     speed derived from `durationSeconds`. Range is `[-halfWidth, 0]`;
 *     wrap-around is invisible because the chip list is duplicated.
 *   • Hover: pointer entering the rail (chips OR arrow buttons) freezes
 *     the drift. Leaving resumes after `HOVER_PAUSE_RESUME_MS`.
 *   • Buttons: clicking < / > queues a discrete eased tween (handled by
 *     the same RAF loop, so it never fights the drift). Drift pauses for
 *     `CLICK_PAUSE_MS` then resumes from the new position.
 *   • Wheel / touch / trackpad input does nothing on the rail — the
 *     wrapper is overflow-hidden and there is no scroll container. */
export function ChipRow({
  chips,
  durationSeconds = 120,
  onPrev,
  onNext,
  onSelect,
  instantReveal = false,
}: ChipRowProps) {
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

  // The single RAF loop. Owns BOTH auto-drift and button-nav tweens so
  // they can never fight over the transform. Runs always (even under
  // reduced motion) so button-nav still works; only the drift loop is
  // gated on the `reduced` flag.
  useEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;

    let raf = 0;
    let lastTs = performance.now();
    // On a fresh page mount the drift waits for the reveal stagger to
    // finish so the two motions blend. On a remount (instantReveal),
    // the stagger is skipped — drift should start immediately so the
    // rail comes back already in motion instead of standing still.
    const startAt = lastTs + (instantReveal ? 0 : AUTO_DRIFT_START_MS);

    const tick = (now: number) => {
      const dt = now - lastTs;
      lastTs = now;
      const half = inner.scrollWidth / 2;

      const tween = navTweenRef.current;
      if (tween) {
        // Button-nav tween wins over drift while running.
        const progress = Math.min(1, (now - tween.startTs) / tween.duration);
        const eased = easeInOutCubic(progress);
        x.set(tween.startX + (tween.targetX - tween.startX) * eased);
        if (progress >= 1) navTweenRef.current = null;
      } else if (!reduced && now >= startAt && autoDriftRef.current && half > 0) {
        const pxPerSec = half / durationSeconds;
        x.set(x.get() - (pxPerSec * dt) / 1000);
      }

      // Seamless wrap. Only applied when no tween is active — tweens are
      // pre-normalized into the [-half, 0] range so they never escape it.
      if (!navTweenRef.current && half > 0) {
        const v = x.get();
        if (v <= -half) x.set(v + half);
        else if (v > 0) x.set(v - half);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced, durationSeconds, x, instantReveal]);

  const handleNav = (dir: 1 | -1) => () => {
    const wrapper = wrapperRef.current;
    const inner = innerRef.current;
    if (!wrapper || !inner) return;
    const half = inner.scrollWidth / 2;
    if (half === 0) return;

    // Carousel-page navigation, chip-snapped.
    //   NEXT: take the rightmost chip currently in view (typically partially
    //         under the right button) and animate so its LEFT edge lands at
    //         `leftSafeZone` — i.e., just past the left button.
    //   PREV: mirror — take the leftmost chip currently in view and animate
    //         so its RIGHT edge lands at `rightSafeZone`.
    const leftSafeZone = RAIL.arrowInsetPx + CB.buttonSizePx + SAFE_GAP_PX;
    const rightSafeZone = wrapper.clientWidth - RAIL.arrowInsetPx - CB.buttonSizePx - SAFE_GAP_PX;
    let startX = x.get();
    let targetX = startX;

    const chipEls = Array.from(inner.children) as HTMLElement[];
    let anchor: HTMLElement | null = null;

    if (dir > 0) {
      // NEXT — pick chip with the greatest screenX whose LEFT edge is still
      // inside the viewport (catches both fully-visible and partially-under-
      // right-button chips). Move its left edge to leftSafeZone.
      let best = -Infinity;
      for (const chip of chipEls) {
        const screenX = chip.offsetLeft + startX;
        if (screenX < wrapper.clientWidth && screenX > best) {
          best = screenX;
          anchor = chip;
        }
      }
      if (anchor) targetX = leftSafeZone - anchor.offsetLeft;
    } else {
      // PREV — pick chip with the smallest screenX whose RIGHT edge is still
      // inside the viewport. Move its right edge to rightSafeZone.
      let best = Infinity;
      for (const chip of chipEls) {
        const screenX = chip.offsetLeft + startX;
        const chipRight = screenX + chip.offsetWidth;
        if (chipRight > 0 && screenX < best) {
          best = screenX;
          anchor = chip;
        }
      }
      if (anchor) targetX = rightSafeZone - anchor.offsetWidth - anchor.offsetLeft;
    }

    // Normalize start + target into the [-half, 0] loop range. Chips are
    // duplicated so a sudden jump by ±half is invisible. After this, the
    // tween animates strictly inside the visible range and the RAF wrap
    // logic never has to interrupt it.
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
    if (dir < 0) onPrev?.();
    else onNext?.();
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: wrapper is a hover-pause zone for auto-drift; keyboard nav lives on the arrow buttons inside
    <div
      ref={wrapperRef}
      className="cmps-rail relative w-full overflow-hidden"
      style={{ borderRadius: `${HERO_GEOMETRY.chip.radiusPx}px` }}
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
        variants={railVariants}
        initial={reduced || instantReveal ? "show" : "hidden"}
        animate="show"
        className="flex w-max will-change-transform"
        style={{ x, gap: `${HERO_GEOMETRY.chip.gapPx}px` }}
      >
        {chips.map((c) => (
          <motion.div key={c.id} variants={chipVariants} className="shrink-0">
            <Chip {...c} onSelect={onSelect} />
          </motion.div>
        ))}
        {chips.map((c) => (
          <motion.div
            key={`${c.id}--dup`}
            variants={chipVariants}
            className="shrink-0"
            aria-hidden="true"
          >
            <Chip {...c} onSelect={onSelect} />
          </motion.div>
        ))}
      </motion.div>

      <RailArrow side="left" ariaLabel="Previous prompts" onClick={handleNav(-1)} />
      <RailArrow side="right" ariaLabel="Next prompts" onClick={handleNav(1)} />
    </div>
  );
}
