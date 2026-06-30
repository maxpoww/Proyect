"use client";

import { motion, stagger, useAnimate, useReducedMotion, type Variants } from "framer-motion";
import { useEffect } from "react";
import { EASE_OUT_QUINT, REVEAL_DURATION, STAGGER } from "@/lib/utils/easings";

/** Logo whiteboard — Harvard Crimson wordmark, two-phase animation:
 *   1) Mount: letter-by-letter stagger fade-in.
 *   2) Idle:  3s after mount the letters do a small staggered hop;
 *             then again every 10s.
 */

const CRIMSON = "var(--color-brand)";
// Wordmark size — clamp(min, preferred, max).
//   min  6rem  (96px)  — keeps the wordmark prominent at quarter-screen
//   pref 14vw          — grows quickly with viewport width
//   max  7rem  (112px) — what looks "really good on full size"
const SIZE = "text-[clamp(6rem,14vw,7rem)]";
// Tailwind arbitrary class form — sets `color` via class instead of inline
// style so Framer Motion's hydration normalization can't reformat it.
const CRIMSON_CLASS = "text-(--color-brand)";

const LETTERS = ["m", "e", "n", "t", "o"] as const;

// Idle hop pacing.
const HOP_FIRST_DELAY_MS = 3000;
const HOP_INTERVAL_MS = 10000;
const HOP_AMPLITUDE_PX = 14;
const HOP_DURATION_S = 0.45;
const HOP_STAGGER_S = 0.08;

const container: Variants = {
  hidden: { transition: { staggerChildren: 0 } },
  visible: {
    transition: { staggerChildren: STAGGER, delayChildren: 0.1 },
  },
};

const letter: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: REVEAL_DURATION, ease: EASE_OUT_QUINT },
  },
};

/** Trailing `r` with the small ® that fades in just after the letter. */
function RegisteredR() {
  return (
    <motion.span data-jumper variants={letter} className="relative inline-block">
      r
      <motion.span
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{
          duration: REVEAL_DURATION,
          ease: EASE_OUT_QUINT,
          delay: 0.1 + LETTERS.length * STAGGER + 0.15,
        }}
        className={`pointer-events-none absolute text-[0.21em] font-semibold ${CRIMSON_CLASS}`}
        style={{ top: "0.85em", right: "-0.5em", WebkitTextStroke: "0" }}
      >
        ®
      </motion.span>
    </motion.span>
  );
}

interface WordmarkProps {
  label: string;
  trackingClass: string;
  reduced: boolean;
}

function Wordmark({ label, trackingClass, reduced }: WordmarkProps) {
  const [scope, animate] = useAnimate();

  useEffect(() => {
    if (reduced) return;

    const playHop = () => {
      animate(
        "[data-jumper]",
        { y: [0, -HOP_AMPLITUDE_PX, 0] },
        {
          duration: HOP_DURATION_S,
          ease: EASE_OUT_QUINT,
          delay: stagger(HOP_STAGGER_S),
        },
      );
    };

    let intervalId: number | undefined;
    const firstHopTimer = window.setTimeout(() => {
      playHop();
      intervalId = window.setInterval(playHop, HOP_INTERVAL_MS);
    }, HOP_FIRST_DELAY_MS);

    return () => {
      window.clearTimeout(firstHopTimer);
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, [animate, reduced]);

  return (
    <div ref={scope} className="flex flex-col items-center gap-3">
      <span className="text-xs uppercase tracking-widest text-neutral-700">{label}</span>
      <motion.h1
        initial={reduced ? "visible" : "hidden"}
        animate="visible"
        variants={container}
        className={`font-black normal-case leading-none ${trackingClass} ${SIZE} ${CRIMSON_CLASS}`}
        style={{
          WebkitTextStroke: `3px ${CRIMSON}`,
          paintOrder: "stroke fill",
        }}
        aria-label="mentor"
      >
        {LETTERS.map((l) => (
          <motion.span key={l} data-jumper variants={letter} className="inline-block">
            {l}
          </motion.span>
        ))}
        <RegisteredR />
      </motion.h1>
    </div>
  );
}

export default function LogoPage() {
  const reduced = useReducedMotion() ?? false;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-neutral-400">
      <Wordmark label="tight (production)" trackingClass="tracking-tight" reduced={reduced} />
    </main>
  );
}
