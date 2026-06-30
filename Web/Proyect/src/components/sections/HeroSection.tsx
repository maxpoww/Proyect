"use client";

import {
  AnimatePresence,
  motion,
  stagger,
  useAnimate,
  useAnimationControls,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChipData } from "@/components/ui";
import { ChipRow, CommandBar, ScrollHint, UniversityLogoRail } from "@/components/ui";
import { HERO_GEOMETRY, PHI_MAJOR_PCT, PHI_MINOR_PCT } from "@/lib/constants/hero-geometry";
import { EASE_OUT_QUINT, REVEAL_DURATION, STAGGER } from "@/lib/utils/easings";

const WORDMARK_LETTERS = HERO_GEOMETRY.wordmark.letters;
const W = HERO_GEOMETRY.wordmark;

const wordmarkContainer: Variants = {
  hidden: { transition: { staggerChildren: 0 } },
  visible: { transition: { staggerChildren: STAGGER, delayChildren: 0.95 } },
};

const wordmarkLetter: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: REVEAL_DURATION, ease: EASE_OUT_QUINT },
  },
};

// Idle hop — letters bounce 3s after mount, then every 10s.
const HOP_FIRST_DELAY_MS = 3000;
const HOP_INTERVAL_MS = 10000;
const HOP_AMPLITUDE_PX = 14;
const HOP_DURATION_S = 0.45;
const HOP_STAGGER_S = 0.08;

const PROMPT_CHIPS: ChipData[] = [
  { id: "apply-duke", label: "Apply to Duke for me" },
  { id: "common-app-essay", label: "Write my Common App essay" },
  { id: "essay-deadlines", label: "Remind me when essays are due" },
  { id: "what-major", label: "What major fits me?" },
  { id: "unknown-colleges", label: "Show me colleges I've never heard of" },
  { id: "liberal-arts-worth-it", label: "Is a liberal arts college worth it?" },
  { id: "safety-school", label: "Help me pick a safety school" },
  { id: "monthly-payment", label: "What's my real monthly payment after graduation?" },
  { id: "hide-debt-schools", label: "Hide every school that leaves me in debt" },
  { id: "scholarships", label: "Find me scholarships I actually qualify for" },
  { id: "appeal-aid", label: "Should I appeal my aid offer?" },
  { id: "financial-aid-walkthrough", label: "Walk me through financial aid" },
];

interface HeroSectionProps {
  scrollTargetId: string;
}

const G = HERO_GEOMETRY;

/* --- Click-to-morph layout (animation B from /shapes) -----------------------
 * Click the CommandBar to expand: box grows 4× tall (stretching up + down),
 * wordmark slides a little down to sit as the box's title, chip rail moves to
 * full-width just below the new bottom edge. Everything else (peek slab + bg,
 * ScrollHint, logo rail) fades out so the morph reads as a focal moment.
 * The morph mirrors `/shapes` variant B exactly — iterate there first.
 * --------------------------------------------------------------------------- */
const WORDMARK_SLOT_PX = 120;
const OPEN_BOX_TOP = -16;
const OPEN_BOX_HEIGHT = G.commandBar.heightPx * 4;
const OPEN_BOX_BOTTOM = OPEN_BOX_TOP + OPEN_BOX_HEIGHT;

const MORPH_CLOSED = {
  wordmarkTop: 0,
  boxTop: WORDMARK_SLOT_PX,
  chipTop: WORDMARK_SLOT_PX + G.commandBar.heightPx + G.composition.rowGapPx,
  chipLeftPct: (100 - G.rail.widthPct) / 2,
  chipWidthPct: G.rail.widthPct,
};

/** Narrow viewports (≤ 800px wide — matches the `cmps-hero-composition`
 * media-query in globals.css that pushes the composition up to top: 30%).
 * The composition already sits higher, so the wordmark slides DOWN into
 * the box and the box grows mostly downward without falling off-screen. */
const MORPH_OPEN_NARROW = {
  wordmarkTop: 24,
  boxTop: OPEN_BOX_TOP, // -16
  chipTop: OPEN_BOX_BOTTOM + G.composition.rowGapPx, // 634
  chipLeftPct: 0,
  chipWidthPct: 100,
};

/** Wide viewports (> 800px). The composition is anchored at 38.2vh which
 * has plenty of room above, so we INVERT the wordmark motion: it slides
 * UP and the box catches up from below. Same 4× total height, but the box
 * grows MORE upward and LESS downward, so it ends higher on the page. The
 * wordmark still lands at the same RELATIVE inside-the-box position (40px
 * from box top, matching the narrow variant). */
const WIDE_WORDMARK_UP_PX = 60;
const WIDE_WORDMARK_INSIDE_OFFSET_PX = 40;
const MORPH_OPEN_WIDE = {
  wordmarkTop: -WIDE_WORDMARK_UP_PX,
  boxTop: -WIDE_WORDMARK_UP_PX - WIDE_WORDMARK_INSIDE_OFFSET_PX, // -100
  chipTop:
    -WIDE_WORDMARK_UP_PX -
    WIDE_WORDMARK_INSIDE_OFFSET_PX +
    OPEN_BOX_HEIGHT +
    G.composition.rowGapPx, // 550
  chipLeftPct: 0,
  chipWidthPct: 100,
};

const COMPOSITION_NATURAL_HEIGHT = MORPH_CLOSED.chipTop + G.chip.heightPx;

const MORPH = { duration: 0.7, ease: [0.25, 0.1, 0.25, 1] as const };

/** Wait one slide-and-cross-fade beat before the typewriter starts so the
 * answer area's first character arrives just as the new question lands. */
const TYPING_START_DELAY_MS = 3900;
/** Characters appended per tick. ~100 chars/s — brisk LLM-feel stream. */
const TYPING_CHAR_INTERVAL_MS = 10;

/** Hardcoded test answer used to validate the typing animation on the
 * landing page before the real chat API is wired. Copy verbatim from
 * /shapes/page.tsx so production parity is structural, not approximated. */
const TEST_ANSWER = `A university mentor's role is to guide, support, and empower a student to grow academically, professionally, and personally—not to do the work for them or hand them answers. The exact shape of the relationship depends on whether it's a formal mentoring program, a faculty advisor, or an informal connection, but in general a good mentor does the following:
1. Clarify goals and build a roadmap

    Help the student identify what they truly want from their degree, extracurriculars, and early career.

    Translate vague ambitions ("I want to work in tech") into concrete steps ("Let's look for a research assistant role this semester and two networking events next month").

    Periodically revisit these goals as interests evolve.

2. Share experience and perspective

    Offer real-world insights that textbooks can't: how a discipline actually works, what certain career paths look like day-to-day, which skills matter most.

    Be honest about their own mistakes and what they learned, so the student can avoid unnecessary pitfalls.

    Help the student see the bigger picture—how a challenging course or a failed experiment still builds valuable skills.

3. Teach how to think, not what to think

    Ask probing questions that push the student to reflect ("Why do you want that internship? What do you hope it will teach you?").

    Challenge assumptions gently, encouraging intellectual independence.

    Guide decision-making by discussing trade-offs, not by issuing directives.

4. Open doors and build bridges

    Connect the student to relevant people, labs, projects, or professional communities.

    Serve as a credible reference or advocate when appropriate (for scholarships, jobs, research positions).

    Help the student learn to network by modeling it and sometimes by making warm introductions.`;

/** SSR-safe `(min-width: 801px)` listener. Defaults to TRUE during SSR
 * (wide is the more common landing case for desktop visitors). Since the
 * morph values only differ in the OPEN state, an initial mismatch on a
 * narrow client is invisible — the CLOSED layout is identical. */
function useIsWide(breakpointPx: number): boolean {
  const query = `(min-width: ${breakpointPx + 1}px)`;
  const [isWide, setIsWide] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.matchMedia(query).matches;
  });
  useEffect(() => {
    const mq = window.matchMedia(query);
    setIsWide(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsWide(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [query]);
  return isWide;
}

/** Full-viewport hero. Composition centered horizontally at the upper-φ
 * vertical (38.2% from top). ScrollHint centered at the lower-φ vertical
 * (61.8%). SectionTitle hugs the bottom edge to read as a scroll cue.
 * All dimensions sourced from `HERO_GEOMETRY`. */
export function HeroSection({ scrollTargetId }: HeroSectionProps) {
  const reduced = useReducedMotion();
  const [scope, animate] = useAnimate();
  const [isOpen, setIsOpen] = useState(false);
  // Composer text lives here so pills, university logos, and outside-paste
  // targets can all drive the same composer. Persists across open/close;
  // the closed CommandBar shows it as a read-only scrollable preview.
  const [composerText, setComposerText] = useState("");
  type Phase = "composing" | "answer";
  const [phase, setPhase] = useState<Phase>("composing");
  const [sentText, setSentText] = useState("");
  // Snapshot of the textarea's scrollTop at the moment of send. The ghost
  // translates its inner content up by this much so the visible portion of
  // the message matches what was visible in the textarea — no jump-to-top
  // when the textarea handoff happens.
  const [sentScrollTop, setSentScrollTop] = useState(0);
  // Streamed test answer. Renders into the new CommandBar answer area
  // while `hasAnswered` (=== sentText !== "") is true. Cleared on full
  // close (closeAll); a fresh send resets and re-fills it character by
  // character via the typewriter loop in handleSend.
  const [typedAnswer, setTypedAnswer] = useState("");
  // True from the moment a send fires until the typewriter finishes the
  // answer OR the user clicks the spinner-stop button on the center of
  // the bar. Drives the "+" / spinner-stop swap and gates paste/drop so
  // the user can't slip a follow-up in mid-stream.
  const [isStreaming, setIsStreaming] = useState(false);
  const isAnswer = phase === "answer";
  const composerTyping = composerText.length > 0;
  // True once the user has sent at least one question. Persists across
  // "+" / paste / drop return-to-composing so the question + (partial)
  // answer stay visible during follow-up composing.
  const hasAnswered = sentText !== "";
  const chipsHidden = composerTyping || isAnswer || hasAnswered;
  const isWide = useIsWide(800);
  const openTarget = isWide ? MORPH_OPEN_WIDE : MORPH_OPEN_NARROW;
  const M = isOpen ? openTarget : MORPH_CLOSED;

  // First-mount vs remount tracking for elements that fully unmount
  // during the open / typing states. First mount uses a longer entry
  // delay (synced with the page reveal); remounts come back fast so
  // closing/clearing doesn't feel laggy.
  const chipRailHasMountedRef = useRef(false);
  useEffect(() => {
    if (!composerTyping) chipRailHasMountedRef.current = true;
  }, [composerTyping]);
  const uniLogosHasMountedRef = useRef(false);
  useEffect(() => {
    if (!isOpen) uniLogosHasMountedRef.current = true;
  }, [isOpen]);

  // Forwarded to CommandBar so we can focus + caret-to-end after any
  // parent-initiated text change (pill, logo, paste).
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const focusComposerAtEnd = useCallback(() => {
    window.setTimeout(() => {
      const el = composerRef.current;
      if (!el) return;
      // preventScroll: textarea may still be mid-slide (below the box's
      // overflow clip) when this fires; native focus-into-view would
      // yank the document scroll.
      el.focus({ preventScroll: true });
      const end = el.value.length;
      el.setSelectionRange(end, end);
    }, 100);
  }, []);

  // Typewriter timer refs. The typing runs independent of phase so a
  // follow-up "+" / paste / drop doesn't interrupt the streaming answer.
  // handleSend kicks them off; closeAll + the component-unmount effect
  // clear them.
  const typingStartTimerRef = useRef<number | null>(null);
  const typingIntervalRef = useRef<number | null>(null);

  // Stop any in-flight typing. Used by closeAll, handleSend (when a
  // second send fires mid-stream), the spinner-stop button, and the
  // natural-completion branch inside the interval. Always flips
  // isStreaming false so the center button swaps from spinner+stop back
  // to "+".
  const stopTyping = useCallback(() => {
    if (typingStartTimerRef.current !== null) {
      window.clearTimeout(typingStartTimerRef.current);
      typingStartTimerRef.current = null;
    }
    if (typingIntervalRef.current !== null) {
      window.clearInterval(typingIntervalRef.current);
      typingIntervalRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  // Single close path used by Esc, click-outside, and the X corner. Resets
  // both isOpen and the answer phase so reopening always starts in
  // composing with an empty ghost. Full clear (sentText, sentScrollTop,
  // typedAnswer, stopTyping) so the chat state is gone — distinct from
  // resetToComposing which only flips phase.
  const closeAll = useCallback(() => {
    setIsOpen(false);
    setPhase("composing");
    setSentText("");
    setSentScrollTop(0);
    setTypedAnswer("");
    stopTyping();
  }, [stopTyping]);

  // Send → snapshot scroll, freeze text into the ghost, blur (so the
  // document paste handler can take over in answer phase), clear composer,
  // flip phase, then kick off the typewriter. Box height stays tall (answer
  // inherits the typing silhouette via `boxIsTall` inside CommandBar).
  const handleSend = useCallback(() => {
    if (composerText.trim() === "") return;
    setSentScrollTop(composerRef.current?.scrollTop ?? 0);
    composerRef.current?.blur();
    setSentText(composerText);
    setComposerText("");
    setPhase("answer");
    // Stop any prior answer's typing (second-send mid-stream) and kick off
    // a fresh one. Lives here, not in a useEffect, so a "+" / paste / drop
    // return-to-composing doesn't tear the stream down.
    stopTyping();
    setTypedAnswer("");
    setIsStreaming(true);
    let i = 0;
    typingStartTimerRef.current = window.setTimeout(() => {
      typingStartTimerRef.current = null;
      typingIntervalRef.current = window.setInterval(() => {
        i += 1;
        setTypedAnswer(TEST_ANSWER.slice(0, i));
        if (i >= TEST_ANSWER.length) stopTyping();
      }, TYPING_CHAR_INTERVAL_MS);
    }, TYPING_START_DELAY_MS);
  }, [composerText, stopTyping]);

  // "+" / paste-in-answer / drop-in-answer return path. Only flips phase;
  // sentText, sentScrollTop, typedAnswer, and any in-flight typing all
  // persist so the question + streaming answer stay visible while the
  // bottom composer slides back up. closeAll is the only path that clears.
  const resetToComposing = useCallback(() => {
    setPhase("composing");
  }, []);

  // Paste / drop in answer phase → replace the message with this text.
  // Same as resetToComposing's phase flip, plus populating the composer
  // and refocusing — but sentText / typedAnswer persist so the chat
  // surface stays put. Streaming guard lives at the listener level
  // (isStreamingRef inside the paste / drop handlers).
  const handleAnswerReplace = useCallback(
    (text: string) => {
      setPhase("composing");
      setComposerText(text);
      focusComposerAtEnd();
    },
    [focusComposerAtEnd],
  );

  // + button (answer-phase reset) → flip phase + refocus.
  const handleNewMessage = useCallback(() => {
    resetToComposing();
    focusComposerAtEnd();
  }, [resetToComposing, focusComposerAtEnd]);

  // Center spinner-stop button → halt the typewriter and flip the button
  // content back to "+". sentText + typedAnswer stay so the (partial)
  // answer remains visible.
  const handleStopStream = useCallback(() => {
    stopTyping();
  }, [stopTyping]);

  // Pill / logo click → append the label to the composer (smart space
  // separator + trailing space so the user can keep typing inline),
  // open the box, and put the caret at the end so typing continues
  // inline.
  const handleSelect = useCallback(
    (label: string) => {
      setComposerText((prev) => {
        const sep = prev.length === 0 || prev.endsWith(" ") ? "" : " ";
        return `${prev}${sep}${label} `;
      });
      setIsOpen(true);
      focusComposerAtEnd();
    },
    [focusComposerAtEnd],
  );

  // Replay the ScrollHint's intro "beat" (disc fade + chevron color reveal)
  // each time the box opens. Bumping the key remounts the ScrollHint so all
  // its CSS animations restart from zero; the beat-delay is then driven by
  // ScrollHint's `beatDelayMs` prop (700ms on replay, set at the call site
  // below) so the beat fires the instant the 0.7s morph settles.
  const [scrollBeatKey, setScrollBeatKey] = useState(0);
  useEffect(() => {
    if (isOpen) setScrollBeatKey((k) => k + 1);
  }, [isOpen]);

  // Close the morph on Esc or on any pointer-down outside the composition.
  // Listeners only attach while open — no overhead in the resting state.
  // The composition contains the box, wordmark, and chip rail, so clicks
  // on any of them are considered "inside" and don't trigger close.
  const compositionRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAll();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!compositionRef.current?.contains(e.target as Node)) closeAll();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isOpen, closeAll]);

  // Paste-while-hovering — Ctrl/Cmd+V over the composition (box, mentor
  // wordmark, chip rail, etc.) appends the clipboard text to the composer
  // and opens the box. Bails when the box is already open (the live
  // textarea handles paste natively) and when another input is focused.
  const compositionHoveredRef = useRef(false);
  useEffect(() => {
    const el = compositionRef.current;
    if (!el) return;
    const onEnter = () => {
      compositionHoveredRef.current = true;
    };
    const onLeave = () => {
      compositionHoveredRef.current = false;
    };
    el.addEventListener("mouseenter", onEnter);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mouseenter", onEnter);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, []);
  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const isOpenRef = useRef(isOpen);
  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);
  const isStreamingRef = useRef(isStreaming);
  useEffect(() => {
    isStreamingRef.current = isStreaming;
  }, [isStreaming]);
  // Stop the typewriter on unmount so an outgoing setInterval doesn't
  // fire setTypedAnswer after the component is gone.
  useEffect(() => stopTyping, [stopTyping]);
  useEffect(() => {
    const handler = (e: ClipboardEvent) => {
      const isAnswerPhase = phaseRef.current === "answer";
      if (!isAnswerPhase) {
        if (!compositionHoveredRef.current) return;
        if (isOpenRef.current) return;
      }
      const active = document.activeElement;
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
      // Don't let paste sneak a follow-up in mid-stream. The user has to
      // click the stop button first.
      if (isAnswerPhase && isStreamingRef.current) return;
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (!text) return;
      e.preventDefault();
      if (isAnswerPhase) {
        handleAnswerReplace(text);
        return;
      }
      setComposerText((prev) => {
        const sep = prev.length === 0 || prev.endsWith(" ") ? "" : " ";
        return `${prev}${sep}${text}`;
      });
      setIsOpen(true);
      focusComposerAtEnd();
    };
    document.addEventListener("paste", handler);
    return () => document.removeEventListener("paste", handler);
  }, [focusComposerAtEnd, handleAnswerReplace]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: scope.current is a useAnimate ref — its mutation doesn't trigger re-renders, so it's intentionally NOT a dep. The guard reads .current at fire time, which is what we want.
  useEffect(() => {
    if (reduced) return;

    const playHop = () => {
      // Mentor wordmark is killed via AnimatePresence once hasAnswered,
      // and the scope ref drops to null on unmount. Bail before calling
      // animate — without this the 10-second hop interval throws
      // "root is null" inside useAnimate's selector lookup.
      if (!scope.current) return;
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

  // Bottom-slab peek — once, ~6.6s after mount (just after the first red
  // title-wave finishes). Animates only the bg + overlays + section
  // title together; the wordmark, CommandBar, chips, and logo rail
  // stay perfectly still. No window scroll.
  //
  // Seven beats — damped oscillation, like a real object being lifted
  // and dropped. Each bounce is ~50% smaller than the previous, so the
  // motion reads as physical rather than tweened:
  //   1. anticipation (0 → 2px):    near-imperceptible crouch.
  //   2. lift        (2 → -36px):  ease-out-quint into the peak.
  //   3. peak drift  (-36 → -34):  inertia bleeds off (no hard hold).
  //   4. fall        (-34 → 8):    gravity, overshoots zero to +8.
  //   5. bounce 1    (8 → -5):     rebound up (~65% of overshoot).
  //   6. bounce 2    (-5 → 2):     damped second contact (~30%).
  //   7. settle      (2 → 0):      soft final landing.
  const peekControls = useAnimationControls();
  const playPeek = useCallback(() => {
    if (reduced) return;
    peekControls.start({
      y: [0, 2, -36, -34, 8, -5, 2, 0],
      transition: {
        duration: 2.4,
        times: [0, 0.03, 0.4, 0.48, 0.74, 0.85, 0.93, 1],
        ease: [
          "easeIn", //   0 → 2   anticipation crouch
          EASE_OUT_QUINT, //   2 → -36 lift (decelerate into peak)
          "easeOut", // -36 → -34 inertia settle at top
          [0.55, 0, 0.85, 0.2], // -34 → 8   fall (gravity)
          "easeOut", //   8 → -5  rebound 1
          "easeIn", //  -5 → 2   gravity into bounce 2
          "easeOut", //   2 → 0   final settle
        ],
      },
    });
  }, [peekControls, reduced]);

  // Initial peek — once, ~6.6s after mount (just after the first red title-wave finishes).
  useEffect(() => {
    if (reduced) return;
    const peekTimer = window.setTimeout(playPeek, 6600);
    return () => window.clearTimeout(peekTimer);
  }, [playPeek, reduced]);

  // Post-morph peek — fire ~2s after each box-open (lands right after the
  // ScrollHint beat peak at ~1.92s = 0.9s delay + 30% of 3.4s duration).
  // Skips the initial mount (handled by the 6.6s timer above).
  useEffect(() => {
    if (reduced || scrollBeatKey === 0) return;
    const peekTimer = window.setTimeout(playPeek, 2000);
    return () => window.clearTimeout(peekTimer);
  }, [scrollBeatKey, playPeek, reduced]);

  return (
    <section className="relative min-h-dvh overflow-hidden px-phi-2">
      {/* Bottom-slab — bg + overlays + section title stay visible during
       * the morph (the modal feel comes from the box itself growing, not
       * from dimming everything else). Peek animation owns its Y motion. */}
      <motion.div
        animate={peekControls}
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
      >
        {/* Background image — full-bleed, optimized via next/image */}
        <Image
          src="/images/hero-bookshelf.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
          aria-hidden="true"
          suppressHydrationWarning
        />
        {/* Dark overlay — keeps CommandBar / chips / title legible over the photo */}
        <div className="absolute inset-0 bg-(--color-canvas)/45" />
        {/* White wash — softens contrast across the photo so foreground
         * text (wordmark, section title) reads off the bookshelf. */}
        <div className="absolute inset-0 bg-white/[0.06]" />

        {/* Section title — letter-by-letter left→right red wave. Fades out
         * when the box opens so the ScrollHint can slide down to take its
         * place at the viewport bottom. Skipped entirely when text is
         * empty so we don't render an empty heading (a11y) or leave a
         * line-box at the viewport bottom. */}
        {G.sectionTitle.text && (
          <motion.h2
            className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-center font-medium leading-tight text-(--color-ink)"
            initial={false}
            animate={{ opacity: isOpen ? 0 : 1 }}
            transition={MORPH}
            style={{
              bottom: `${G.sectionTitle.bottomPx}px`,
              fontSize: `${G.sectionTitle.fontSizePx}px`,
              letterSpacing: `${G.sectionTitle.trackingEm}em`,
            }}
          >
            {G.sectionTitle.text.split("").map((ch, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: positional letter wave
                key={i}
                className="cmps-title-wave inline-block whitespace-pre"
                style={{ animationDelay: `${4.5 + i * 0.04}s` }}
              >
                {ch}
              </span>
            ))}
          </motion.h2>
        )}
      </motion.div>

      {/* Composition — center at upper-φ. Children are absolutely positioned
       * (not flex) so wordmark / CommandBar / chip rail can animate top +
       * width + height independently during the morph. The composition
       * itself keeps its CLOSED natural height so the centered anchor
       * doesn't drift when the box grows beyond its bounds. */}
      <motion.div
        ref={compositionRef}
        initial={reduced ? false : { opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: REVEAL_DURATION, ease: EASE_OUT_QUINT, delay: 0.15 }}
        className="cmps-hero-composition absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{
          top: `${PHI_MINOR_PCT}%`,
          width: `min(${G.composition.maxWidthPx}px, ${G.composition.vwCap}vw)`,
          height: `${COMPOSITION_NATURAL_HEIGHT}px`,
        }}
      >
        {/* Mentor wordmark — moved INTO the CommandBar via the `mentor`
         * prop so cards sliding up inside the box's clipper can occlude
         * it (per the card-stack model). Top is computed relative to the
         * box's top so its absolute viewport position matches the
         * old sibling-positioned render. */}

        {/* Chip rail — rendered BEFORE the CommandBar so its DOM order
         * puts it BEHIND the box in the stack. The inner motion.div
         * slides from y:-40 (visually inside the box's bottom area,
         * obscured by the box) down to y:0 (below the box) on entry —
         * the "emerging from behind the box" feel. Fully unmounts when
         * the user is typing so it can't intercept clicks and isn't
         * burning resources. First mount uses the page-reveal delay;
         * remounts (after clearing text) come back fast. */}
        <AnimatePresence>
          {!chipsHidden && (
            <motion.div
              key="chip-rail"
              className="absolute"
              initial={false}
              animate={{
                top: M.chipTop,
                left: `${M.chipLeftPct}%`,
                width: `${M.chipWidthPct}%`,
              }}
              // Exit lives on the wrapper so the whole rail slides up
              // behind the box on disappear. Entry is delegated to
              // ChipRow's own stagger (first mount) or skipped entirely
              // (remount, via `instantReveal`) — that's where the actual
              // chip-by-chip reveal lives. Wrapping it in a second
              // motion.div with its own animation was redundant and made
              // remounts feel laggy.
              exit={{
                y: -40,
                opacity: 0,
                transition: { duration: 0.35, ease: EASE_OUT_QUINT },
              }}
              transition={MORPH}
            >
              <ChipRow
                chips={PROMPT_CHIPS}
                onSelect={handleSelect}
                instantReveal={chipRailHasMountedRef.current}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* CommandBar — outer motion.div animates `top`; CommandBar itself
         * animates its own `height` based on the `isOpen` prop. */}
        <motion.div
          className="absolute inset-x-0"
          initial={false}
          animate={{ top: M.boxTop }}
          transition={MORPH}
        >
          {/* Box click opens when closed; once open it's inert (Esc /
           * click-outside / X close it). Passing `undefined` while open
           * also drops the button role + cursor from CommandBar — the
           * box isn't a control anymore in that state. */}
          <CommandBar
            isOpen={isOpen}
            onToggle={isOpen ? undefined : () => setIsOpen(true)}
            onClose={closeAll}
            onSend={handleSend}
            onNewMessage={handleNewMessage}
            onAnswerReplace={handleAnswerReplace}
            onStopStream={handleStopStream}
            phase={phase}
            sentText={sentText}
            sentScrollTop={sentScrollTop}
            typedAnswer={typedAnswer}
            isStreaming={isStreaming}
            composerText={composerText}
            onComposerTextChange={setComposerText}
            composerRef={composerRef}
            mentor={
              <motion.div
                key="mentor"
                className={`absolute inset-x-0${isOpen ? "" : " cursor-pointer"}`}
                initial={false}
                animate={{ top: M.wordmarkTop - M.boxTop }}
                transition={MORPH}
                onClick={isOpen ? undefined : () => setIsOpen(true)}
              >
                <motion.h1
                  ref={scope}
                  initial={reduced ? "visible" : "hidden"}
                  animate="visible"
                  variants={wordmarkContainer}
                  aria-label="mentor"
                  className="text-center font-black normal-case leading-none tracking-tight text-(--color-brand)"
                  style={{
                    fontSize: `clamp(${W.fontSizeMinRem}rem, ${W.fontSizeFluidVw}vw, ${W.fontSizeMaxRem}rem)`,
                    transform: `translateY(${W.yOffsetEm}em)`,
                    WebkitTextStroke: `${W.strokeWidthPx}px var(--color-brand)`,
                    paintOrder: "stroke fill",
                    filter:
                      "drop-shadow(0 1px 0 rgba(0,0,0,0.55)) drop-shadow(0 0 16px rgba(0,0,0,0.45)) drop-shadow(0 0 32px rgba(0,0,0,0.3))",
                  }}
                >
                  {WORDMARK_LETTERS.map((l) => (
                    <motion.span
                      key={l}
                      data-jumper
                      variants={wordmarkLetter}
                      className="inline-block"
                    >
                      {l}
                    </motion.span>
                  ))}
                  <motion.span
                    data-jumper
                    variants={wordmarkLetter}
                    className="relative inline-block"
                  >
                    r
                    <motion.span
                      aria-hidden="true"
                      initial={reduced ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{
                        duration: REVEAL_DURATION,
                        ease: EASE_OUT_QUINT,
                        delay: 0.95 + WORDMARK_LETTERS.length * STAGGER + 0.15,
                      }}
                      className="pointer-events-none absolute font-semibold text-(--color-brand)"
                      style={{
                        fontSize: `${W.rSizeEm}em`,
                        top: `${W.rTopEm}em`,
                        right: `${W.rRightEm}em`,
                        WebkitTextStroke: "0",
                      }}
                    >
                      ®
                    </motion.span>
                  </motion.span>
                </motion.h1>
              </motion.div>
            }
          />
        </motion.div>
      </motion.div>

      {/* ScrollHint — sits at lower-φ when closed. When the box opens, it
       * slides down to the viewport bottom, taking the section title's
       * place (the section title fades out at the same beat). Inner
       * wrapper still owns the entry reveal (slower timing). */}
      <motion.div
        className="cmps-hero-chevron absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
        initial={false}
        animate={{
          top: isOpen ? `calc(100% - ${G.scrollHint.sizePx / 2 + 40}px)` : `${PHI_MAJOR_PCT}%`,
        }}
        transition={MORPH}
      >
        <motion.div
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE_OUT_QUINT, delay: 0.6 }}
        >
          {/* Each box-open remounts the ScrollHint (key change → CSS
           * animations restart from zero). Initial page-load uses 700ms
           * so the beat is the first thing the chevron does. Post-morph
           * replays use 900ms (0.7s morph + 0.2s breathing room), so the
           * beat lands 0.2s after the box has settled open. */}
          <ScrollHint
            key={scrollBeatKey}
            targetId={scrollTargetId}
            beatDelayMs={scrollBeatKey === 0 ? 700 : 900}
          />
        </motion.div>
      </motion.div>

      {/* University logo rail — fully unmounts when the box opens so it
       * can't intercept clicks on the open box and isn't burning render
       * cycles while invisible. First mount uses the page-reveal delay;
       * remounts (after closing the box) come back fast. */}
      <AnimatePresence>
        {!isOpen && (
          <motion.div
            key="uni-logos"
            className="cmps-hero-logos absolute inset-x-0"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            // Quick fade-out so opening the box doesn't drag a long
            // ghost of the rail across the morph.
            exit={{ opacity: 0, transition: { duration: 0.15, ease: "easeOut" } }}
            transition={{
              duration: uniLogosHasMountedRef.current ? 0.35 : 0.8,
              ease: EASE_OUT_QUINT,
              delay: uniLogosHasMountedRef.current ? 0.25 : 1.0,
            }}
            style={{
              bottom: `${G.sectionTitle.bottomPx + G.sectionTitle.logoRailGapPx}px`,
            }}
          >
            <UniversityLogoRail onSelect={handleSelect} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* (Section title is rendered inside the bottom-slab above so it
       * moves with the bg during the peek animation.) */}
    </section>
  );
}
