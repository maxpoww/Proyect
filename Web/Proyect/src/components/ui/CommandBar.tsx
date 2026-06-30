"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { HERO_GEOMETRY } from "@/lib/constants/hero-geometry";
import { cn } from "@/lib/utils/cn";

interface CommandBarProps {
  /** Placeholder shown in the open textarea when empty. */
  placeholder?: string;
  /** When true, the bar is rendered in its "expanded" state — taller box,
   * composer becomes editable. */
  isOpen?: boolean;
  /** Multiplier applied to `commandBar.heightPx` when `isOpen`. Default 4. */
  openHeightMultiplier?: number;
  /** If provided, clicking the CLOSED box (not the textarea, not the
   * buttons) fires this. Used by HeroSection to open the morph. The
   * OPEN box is intentionally inert — Esc / click-outside / X close it. */
  onToggle?: () => void;
  /** Controlled composer text. Parent owns the state so pills, logos and
   * outside paste targets can drive the same composer. */
  composerText: string;
  onComposerTextChange: (text: string) => void;
  /** X button → close. */
  onClose?: () => void;
  /** Center send button (only visible while typing). */
  onSend?: () => void;
  /** Paperclip button (left, primary attach action). */
  onNew?: () => void;
  /** Hover-revealed Help button (right of paperclip). */
  onHelp?: () => void;
  /** Send/answer choreography state. When `phase === "answer"`, the
   * textarea fades out, a read-only ghost paint of `sentText` slides
   * out the bottom (translated up by `sentScrollTop` so the visible
   * portion matches what the user saw), bottom-row glyphs cross-fade,
   * and a center "+" button rises into the send position. Parent
   * (`HeroSection`) owns the state. Defaults keep the legacy
   * composing-only behavior for any other consumer. */
  phase?: "composing" | "answer";
  sentText?: string;
  sentScrollTop?: number;
  /** Center "+" click → reset to composing + refocus. Owned by parent. */
  onNewMessage?: () => void;
  /** Drop / answer-phase paste → replace the message with this text.
   * Parent (`HeroSection`) clears sent + flips phase + sets composer. */
  onAnswerReplace?: (text: string) => void;
  /** Streamed answer text. The CommandBar renders it (when sentText is
   * also set) into the answer area inside the open box. Parent owns the
   * streaming source (the test typewriter for now). */
  typedAnswer?: string;
  /** True while the parent is currently streaming `typedAnswer`. Drives
   * the center button's spinner+stop UI and the drag/drop guard. */
  isStreaming?: boolean;
  /** Fired by the center stop button while `isStreaming` is true. Parent
   * is responsible for actually stopping the stream. */
  onStopStream?: () => void;
  /** Forwarded ref to the underlying textarea. Lets parents focus +
   * position the caret after they programmatically change
   * `composerText` (pill click, logo click, paste, drop). */
  composerRef?: React.RefObject<HTMLTextAreaElement | null>;
  /** Mentor wordmark rendered as a direct child of the box so cards
   * sliding up inside the inner clipper can occlude it. Parent (HeroSection)
   * owns its position + animation. Box outer is overflow-visible so the
   * mentor can stick above box-top in closed state; an inner clipper with
   * overflow-hidden clips the cards to box bounds. */
  mentor?: React.ReactNode;
  className?: string;
}

const G = HERO_GEOMETRY.commandBar;
const COMPOSITION = HERO_GEOMETRY.composition;
const CHIP = HERO_GEOMETRY.chip;
const MORPH = { duration: 0.7, ease: [0.25, 0.1, 0.25, 1] as const };

/** Locked slide for the send-animation triple — divider, ghost text,
 * and center send all ride this together so they read as one rigid
 * unit dropping out the bottom. The delay matches the cross-fade
 * "after-slide" delay so the new glyphs land just after the slide. */
const SEND_GLIDE = {
  duration: 0.6,
  ease: [0.25, 0.1, 0.25, 1] as const,
  delay: 0.1,
};

/** Deliberately slow ride for the question (ghost text + bottom divider)
 * leaving the box on send. Locked pair: both elements share this exact
 * transition so the text and the line travel as one rigid card. The long
 * duration is cinematic by design — pair with a TYPING_START_DELAY_MS in
 * the parent that comfortably exceeds (delay + duration). */
const QUESTION_SLIDE_UP = {
  duration: 3,
  ease: [0.25, 0.1, 0.25, 1] as const,
  delay: 0.1,
};

/** Center "+" button rise into the send-button rest position. Delay is
 * 1.2s so the locked triple has cleared (0.1 delay + 0.6 slide = 0.7s)
 * AND the new glyphs have finished cross-fading in (700→850ms), with
 * ~350ms of breathing room before the "+" appears. Reverse direction
 * snaps instantly (handled at the call site), not via this constant. */
const PLUS_RISE = {
  duration: 0.4,
  ease: [0.25, 0.1, 0.25, 1] as const,
  delay: 1.2,
};

/** Center send button (appears only while typing) — slightly larger
 * than the +/X corners so it reads as the primary action. */
const CENTER_SEND_SIZE_PX = 34;
const CENTER_SEND_GLYPH_PX = 18;

/** Defer the composer auto-focus past the morph's first paint so the
 * caret doesn't jump in mid-grow. */
const COMPOSER_FOCUS_DELAY_MS = 80;

/** Hover-reveal grace period — cursor leaves the cluster, the revealed
 * button stays visible this long before sliding back. Cancelled on
 * re-enter so quick passes don't flicker. */
const HOVER_GRACE_MS = 500;

/** Distance the hover-revealed button slides (one button width + 8px
 * visual gap). */
const REVEAL_SLIDE_PX = G.buttonSizePx + 8;

/** Glyph cross-fade timing for the bottom-row circles when phase
 * flips. The OUTGOING glyph fades out at the start of the phase
 * change (0–150ms); the INCOMING glyph waits for the text+divider
 * slide to land before fading in (700–850ms). Mirrors `/shapes`.
 *
 * NOTE: cross-fade pairs assume a binary phase (isComposing ↔ isAnswer).
 * Adding a third phase requires revisiting every isAnswer ternary in the
 * bottom row. */
const GLYPH_FADE_DURATION = 0.15;
const GLYPH_FADE_AFTER_SLIDE_DELAY = 0.7;

/** Hero "command bar" — chat surface that morphs from a slim resting
 * card into a tall composer.
 *
 * Resting state shows the placeholder or, if the user has previously
 * typed, a read-only preview of that text (scrollable in isolation,
 * click to re-open and edit). Open state focuses an editable textarea
 * in the bottom strip below a divider line.
 *
 * Bottom-left  : Paperclip (attach) + hover-reveal Help "?".
 * Bottom-right : X (close) + hover-reveal Trash (clear).
 * Bottom-center: Send arrow that scales in while typing.
 *
 * Wheel events anywhere on the box forward to the textarea so the
 * composer scrolls in isolation from page scroll (Lenis is blocked
 * via `data-lenis-prevent` and the native passive:false handler).
 * Overscroll flashes a soft glow at the relevant edge.
 *
 * Drag-and-drop accepts text/plain (and text/uri-list) from other
 * windows in the closed state, appending to the composer and opening
 * the box. Open state lets the textarea handle native drop. */
export function CommandBar({
  placeholder = "How can I help you?",
  isOpen = false,
  openHeightMultiplier = 4,
  onToggle,
  composerText,
  onComposerTextChange,
  onClose,
  onSend,
  onNew,
  onHelp,
  phase = "composing",
  sentText = "",
  sentScrollTop = 0,
  onNewMessage,
  onAnswerReplace,
  typedAnswer = "",
  isStreaming = false,
  onStopStream,
  composerRef: externalComposerRef,
  mentor,
  className,
}: CommandBarProps) {
  const baseOpenHeight = G.heightPx * openHeightMultiplier;
  /** Extra height absorbed from the chip rail's footprint when typing. */
  const typingExtraHeight = COMPOSITION.rowGapPx + CHIP.heightPx;

  const typingStarted = composerText.length > 0;
  const isAnswer = phase === "answer";
  const isComposing = phase === "composing";
  // Once any question has been sent, the box stays in chat-shape — top
  // question + answer remain visible across follow-up composing. Gated
  // off the parent-owned sentText prop so HeroSection doesn't need to
  // pass an extra flag.
  const hasAnswered = sentText !== "";
  // Typing-mode visuals (center send glyph, X-corner cluster expanded,
  // hover-revealed Help/Trash) gate on composing — once a send fires, the
  // answer phase owns the bottom strip's look.
  const typingMode = typingStarted && isOpen && isComposing;
  // Box stays tall once a send fires so the answer state inherits the
  // typing silhouette — no height jolt mid-send. hasAnswered keeps it tall
  // across follow-up composing so the silhouette doesn't collapse between
  // streams.
  const boxIsTall = typingStarted || isAnswer || hasAnswered;

  const boxRef = useRef<HTMLDivElement>(null);
  const internalComposerRef = useRef<HTMLTextAreaElement>(null);
  const composerRef = externalComposerRef ?? internalComposerRef;
  const isOpenRef = useRef(isOpen);
  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);
  const isStreamingRef = useRef(isStreaming);
  useEffect(() => {
    isStreamingRef.current = isStreaming;
  }, [isStreaming]);
  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Auto-focus the textarea on open; smooth-scroll the preview back to
  // its top after the close morph settles so reopening shows the start.
  useEffect(() => {
    if (isOpen) {
      const focusTimer = window.setTimeout(() => {
        const el = composerRef.current;
        if (!el) return;
        el.focus({ preventScroll: true });
        const end = el.value.length;
        el.setSelectionRange(end, end);
      }, COMPOSER_FOCUS_DELAY_MS);
      return () => window.clearTimeout(focusTimer);
    }
    const scrollTimer = window.setTimeout(() => {
      composerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }, MORPH.duration * 1000);
    return () => window.clearTimeout(scrollTimer);
  }, [isOpen, composerRef]);

  // Sticky "answer card has landed at rest" flag — once typedAnswer has
  // been non-empty at least once in this open-box session, the answer
  // pane / divider / text stay pinned at y=0. Subsequent sends only
  // animate opacity, so the pane's upward shadow no longer descends out
  // of view when typedAnswer is cleared at send-time. Reset on closeAll
  // (parent clears sentText → hasAnswered → false).
  const [hasAnswerLanded, setHasAnswerLanded] = useState(false);
  useEffect(() => {
    if (typedAnswer.length > 0 && !hasAnswerLanded) setHasAnswerLanded(true);
  }, [typedAnswer, hasAnswerLanded]);
  useEffect(() => {
    if (!hasAnswered) setHasAnswerLanded(false);
  }, [hasAnswered]);

  // Overscroll edge-glow — flashes when a wheel would push past the
  // textarea's top or bottom limit. Cleared by a timer so the glow fades.
  const [glowEdge, setGlowEdge] = useState<"top" | "bottom" | null>(null);
  const glowTimerRef = useRef<number | null>(null);
  const triggerGlow = useRef((edge: "top" | "bottom") => {
    if (glowTimerRef.current !== null) window.clearTimeout(glowTimerRef.current);
    setGlowEdge(edge);
    glowTimerRef.current = window.setTimeout(() => {
      setGlowEdge(null);
      glowTimerRef.current = null;
    }, 400);
  }).current;
  useEffect(
    () => () => {
      if (glowTimerRef.current !== null) window.clearTimeout(glowTimerRef.current);
    },
    [],
  );

  // Native wheel listener on the box → forward deltas to the textarea
  // and hard-block Lenis + the browser. React's synthetic onWheel is
  // passive in React 17+ so preventDefault there is a no-op; we need
  // `{ passive: false }` to actually stop page scroll. Drag-and-drop is
  // wired in the same effect so its cleanup stays grouped.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;

    const onWheel = (e: WheelEvent) => {
      const composer = composerRef.current;
      if (!composer) return;
      // If there's nothing to scroll, let the wheel pass through to
      // Lenis / native — preventDefault here would just freeze the page
      // for the user when there's no overflow content to scroll.
      if (composer.scrollHeight <= composer.clientHeight) return;
      const rect = box.getBoundingClientRect();
      const yFromTop = e.clientY - rect.top;
      // Closed: anywhere in the box scrolls. Open: only the bottom
      // strip below the divider (75% mark) scrolls — wheels in the
      // upper "messages" area do nothing.
      const inScrollZone = !isOpenRef.current || yFromTop >= rect.height * 0.75;
      if (!inScrollZone) return;
      e.preventDefault();
      e.stopPropagation();
      const before = composer.scrollTop;
      composer.scrollTop += e.deltaY;
      const after = composer.scrollTop;
      if (before === after) {
        if (e.deltaY > 0) triggerGlow("bottom");
        else if (e.deltaY < 0) triggerGlow("top");
      }
    };

    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer) return;
      const isAnswerPhase = phaseRef.current === "answer";
      // composing + open: textarea handles natively, bail
      if (isOpenRef.current && !isAnswerPhase) return;
      // Don't let a drop sneak a follow-up in mid-stream — the user has
      // to click the stop button first.
      if (isAnswerPhase && isStreamingRef.current) return;
      const types = e.dataTransfer.types;
      if (!types.includes("text/plain") && !types.includes("text/uri-list")) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    };
    const onDrop = (e: DragEvent) => {
      if (!e.dataTransfer) return;
      const isAnswerPhase = phaseRef.current === "answer";
      if (isOpenRef.current && !isAnswerPhase) return;
      if (isAnswerPhase && isStreamingRef.current) return;
      const text = e.dataTransfer.getData("text/plain") || e.dataTransfer.getData("text/uri-list");
      if (!text) return;
      e.preventDefault();
      if (isAnswerPhase) {
        replaceTextRef.current(text);
      } else {
        appendTextRef.current(text, /* openIfClosed */ true);
      }
    };

    box.addEventListener("wheel", onWheel, { passive: false });
    box.addEventListener("dragover", onDragOver);
    box.addEventListener("drop", onDrop);
    return () => {
      box.removeEventListener("wheel", onWheel);
      box.removeEventListener("dragover", onDragOver);
      box.removeEventListener("drop", onDrop);
    };
  }, [triggerGlow, composerRef]);

  // Stable text-append helper used by drag/drop (and could be called from
  // parents via ref in future). Smart space separator + auto-open + caret
  // to end.
  const appendTextRef = useRef<(text: string, openIfClosed: boolean) => void>(() => {});
  appendTextRef.current = (text: string, openIfClosed: boolean) => {
    const sep = composerText.length === 0 || composerText.endsWith(" ") ? "" : " ";
    onComposerTextChange(`${composerText}${sep}${text}`);
    if (openIfClosed && !isOpen) onToggle?.();
    window.setTimeout(() => {
      const el = composerRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      const end = el.value.length;
      el.setSelectionRange(end, end);
    }, 100);
  };

  // Stable replace helper used by drag/drop in the answer phase. Parent
  // owns the reset (clear sent + flip phase + set composer + refocus to
  // caret-end) so this thin ref just routes the dropped text through
  // `onAnswerReplace`.
  const replaceTextRef = useRef<(text: string) => void>(() => {});
  replaceTextRef.current = (text: string) => {
    onAnswerReplace?.(text);
  };

  const targetHeight = isOpen
    ? boxIsTall
      ? baseOpenHeight + typingExtraHeight
      : baseOpenHeight
    : G.heightPx;
  /** 25% from the open box bottom — the resting Y for the divider, the
   * ghost text top, and the center send button. Uses the boxIsTall
   * reference height so the rest position holds whether the box is in
   * typing-tall or empty-open mode. */
  const dividerRestBottom =
    0.25 * (boxIsTall ? baseOpenHeight + typingExtraHeight : baseOpenHeight);
  /** 15% of the tall-box height — top question area where the slide-in
   * question summary lives. Sized to comfortably hold up to 3 lines of
   * line-clamped text with breathing room above and below. */
  const questionAreaHeightPx = 0.15 * (baseOpenHeight + typingExtraHeight);
  /** Distance the answer card travels on its slide-up entry. With the
   * pane now at top:0 spanning the full box, delta must be ≥ box height
   * so the pane starts fully below the box bottom (clipped by the inner
   * clipper) — otherwise the pane would partially cover the composer
   * area from the start. Includes a G.radiusPx buffer so the divider
   * line stays clipped during the loading gap. */
  const answerCardSlideUpDeltaPx = baseOpenHeight + typingExtraHeight + G.radiusPx;
  /** Initial y for the bottom divider when it re-enters on "+"
   * (resetToComposing). Puts the entire G.radiusPx-tall element below
   * the box bottom, so it slides UP into view from beyond the bottom
   * edge — matches the answer card's "slide from the very bottom"
   * vocabulary. Only applied on remount (gated by hasAnswered) so the
   * very first composing-state mount has no entry animation. */
  const bottomDividerEnterFromBelowDeltaPx = dividerRestBottom + G.radiusPx + 12;
  const interactive = Boolean(onToggle);

  return (
    <motion.div
      ref={boxRef}
      className={cn(
        "relative w-full bg-(--color-surface-1) shadow-[var(--shadow-card-rest)]",
        "transition-shadow duration-[400ms] [transition-timing-function:var(--ease-out-quint)]",
        interactive && "cursor-pointer hover:shadow-[var(--shadow-card-hover)]",
        className,
      )}
      // Only block Lenis when we want to capture wheel events — open
      // box (modal-like) or closed box with text that might overflow.
      // Otherwise the user can't scroll the page while their cursor is
      // over an inert empty CommandBar.
      data-lenis-prevent={isOpen || typingStarted || undefined}
      initial={false}
      animate={{ height: targetHeight }}
      transition={MORPH}
      style={{ borderRadius: `${G.radiusPx}px` }}
      role={interactive ? "button" : "presentation"}
      tabIndex={interactive ? 0 : undefined}
      aria-pressed={interactive ? false : undefined}
      aria-label={interactive ? "Expand composer" : undefined}
      onClick={interactive ? onToggle : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onToggle?.();
              }
            }
          : undefined
      }
    >
      {/* Mentor wordmark — direct child of box (NOT inside the clipper)
       * so it can stick above box-top in closed state via the outer's
       * overflow-visible. Cards inside the clipper render on top of
       * mentor (DOM order) and occlude it as they slide up. Parent
       * (HeroSection) owns position + click handling. */}
      {mentor}

      {/* Inner clipper — overflow-hidden + rounded corners matching the
       * box. All sliding cards live inside so their below-box-bottom
       * starting positions are clipped, while the mentor (outside this
       * clipper) stays free to extend above box-top in closed state. */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ borderRadius: `${G.radiusPx}px` }}
      >

      {/* Composer layer — same color as the box, but with rounded top
       * corners (matching the box's own corner radius) + a triple-
       * stacked upward shadow at its top edge. The radius makes the
       * panel read as a rounded-rectangle pane sitting ON TOP of the
       * chat surface; the shadow follows the curve at the corners
       * rather than cutting off square, so the cinematic depth wraps
       * the layer's silhouette. Locked to the bottom divider's slide
       * via AnimatePresence: on send it rides UP and off the top with
       * the divider (carrying its shadow), and on "+" it remounts and
       * slides up from below — identical timing + y target so the
       * shadow tracks the divider line exactly. */}
      <AnimatePresence>
        {!isAnswer ? (
          <motion.div
            key="composer-layer"
            aria-hidden="true"
            className="pointer-events-none absolute right-0 bottom-0 left-0 bg-(--color-surface-1)"
            initial={hasAnswered ? { y: bottomDividerEnterFromBelowDeltaPx } : false}
            animate={{ opacity: isOpen ? 1 : 0, y: 0 }}
            exit={{
              y: -(baseOpenHeight + typingExtraHeight - dividerRestBottom - 1),
              opacity: 1,
            }}
            transition={{
              opacity: MORPH,
              y: QUESTION_SLIDE_UP,
            }}
            style={{
              height: `${dividerRestBottom}px`,
              borderTopLeftRadius: `${G.radiusPx}px`,
              borderTopRightRadius: `${G.radiusPx}px`,
              boxShadow:
                "0 -1px 2px rgba(0, 0, 0, 0.18), 0 -4px 12px rgba(0, 0, 0, 0.14), 0 -12px 32px rgba(0, 0, 0, 0.16)",
              // The triple shadow's 32px blur with -12 offset leaks ~20px
              // BELOW the element's bottom edge. At rest that bleed is
              // hidden by the outer box's overflow-hidden, but when the
              // layer slides up the bleed appears as a faint line below
              // the question text. Clip the polygon to the element's
              // bottom edge so only the upward shadow renders.
              clipPath: "polygon(-200% -400%, 300% -400%, 300% 100%, -200% 100%)",
            }}
          />
        ) : null}
      </AnimatePresence>

      {/* Bottom divider — traces the composer layer's top edge: straight
       * across the middle, curving up-and-around at the corners with the
       * same radius as the box. G.radiusPx-tall element; only visible
       * feature is the top border-line + matching top-left / top-right
       * border-radius. Locked to the composer layer via shared
       * AnimatePresence semantics: on send it exits UP with the
       * composer card, on "+" it remounts and slides up from below —
       * QUESTION_SLIDE_UP timing for y, MORPH for opacity. z-index 2
       * keeps the slide painted ON TOP of the steady top divider line
       * and the answer pane shadow. */}
      <AnimatePresence>
        {!isAnswer ? (
          <motion.span
            key="bottom-divider"
            aria-hidden="true"
            className="pointer-events-none absolute"
            initial={hasAnswered ? { y: bottomDividerEnterFromBelowDeltaPx } : false}
            animate={{ opacity: isOpen ? 1 : 0, y: 0 }}
            exit={{
              y: -(baseOpenHeight + typingExtraHeight - dividerRestBottom - 1),
              opacity: 1,
            }}
            transition={{
              opacity: MORPH,
              y: QUESTION_SLIDE_UP,
            }}
            style={{
              left: 0,
              right: 0,
              bottom: `${dividerRestBottom - G.radiusPx + 1}px`,
              height: `${G.radiusPx}px`,
              borderTop: "1px solid var(--color-ink-faint)",
              borderTopLeftRadius: `${G.radiusPx}px`,
              borderTopRightRadius: `${G.radiusPx}px`,
              zIndex: 2,
            }}
          />
        ) : null}
      </AnimatePresence>

      {/* Answer card (pane + top divider line) — held offscreen below the
       * box during send + the loading gap, then slides UP from the very
       * bottom only once the answer is ready (typedAnswer !== ""). The
       * pane is the literal clone of the composer layer's look (rounded
       * TOP corners + triple upward shadow); the divider line is its top
       * edge. Both share the same y so they move as a single card. */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 left-0 bg-(--color-surface-1)"
        initial={{ opacity: 0, y: answerCardSlideUpDeltaPx }}
        animate={{
          opacity: isOpen ? 1 : 0,
          y: hasAnswerLanded || typedAnswer !== "" ? 0 : answerCardSlideUpDeltaPx,
        }}
        transition={{
          opacity: QUESTION_SLIDE_UP,
          y: QUESTION_SLIDE_UP,
        }}
        style={{
          top: 0,
          borderTopLeftRadius: `${G.radiusPx}px`,
          borderTopRightRadius: `${G.radiusPx}px`,
        }}
      />

      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute"
        initial={{ opacity: 0, y: answerCardSlideUpDeltaPx }}
        animate={{
          opacity: isOpen ? 1 : 0,
          y: hasAnswerLanded || typedAnswer !== "" ? 0 : answerCardSlideUpDeltaPx,
        }}
        transition={{
          opacity: QUESTION_SLIDE_UP,
          y: QUESTION_SLIDE_UP,
        }}
        style={{
          left: 0,
          right: 0,
          top: `${questionAreaHeightPx - 1}px`,
          height: `${G.radiusPx}px`,
          borderTop: "1px solid var(--color-ink-faint)",
          borderTopLeftRadius: `${G.radiusPx}px`,
          borderTopRightRadius: `${G.radiusPx}px`,
        }}
      />

      {/* Overscroll edge glows. Top glow tracks the textarea's top edge
       * (top inset when closed, divider line when open). Bottom glow
       * sits at the top-of-buttons line. */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 h-3"
        initial={false}
        animate={{
          top: !isOpen
            ? 0
            : boxIsTall
              ? (baseOpenHeight + typingExtraHeight) * 0.75
              : baseOpenHeight * 0.75,
          opacity: glowEdge === "top" ? 1 : 0,
        }}
        transition={{
          top: MORPH,
          opacity: { duration: glowEdge === "top" ? 0.2 : 0.4, ease: "easeOut" },
        }}
        style={{
          background:
            "linear-gradient(to bottom, var(--color-ink-bright,rgba(255,255,255,0.18)), transparent)",
        }}
      />
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 h-3"
        initial={false}
        animate={{ opacity: glowEdge === "bottom" ? 1 : 0 }}
        transition={{ duration: glowEdge === "bottom" ? 0.2 : 0.4, ease: "easeOut" }}
        style={{
          bottom: `${G.buttonBottomPx + G.buttonSizePx}px`,
          background:
            "linear-gradient(to top, var(--color-ink-bright,rgba(255,255,255,0.18)), transparent)",
        }}
      />

      {/* Answer area — typewriter target for the assistant reply. Locked
       * to the same y as the answer card (pane + top divider line), so
       * all three slide up from below as a single rigid card on the slow
       * QUESTION_SLIDE_UP transition. No separate animation on the text
       * itself — it just rides with the card. Gate is hasAnswered (not
       * phase=answer) so the answer stays visible during follow-up
       * composing; the card stays at rest once typedAnswer is non-empty. */}
      {hasAnswered ? (
        <motion.div
          aria-hidden="true"
          className="cmps-commandbar-answer-scroll absolute overflow-y-auto whitespace-pre-wrap leading-snug text-left text-(--color-ink-bright)"
          initial={{ y: answerCardSlideUpDeltaPx }}
          animate={{ y: hasAnswerLanded || typedAnswer !== "" ? 0 : answerCardSlideUpDeltaPx }}
          transition={QUESTION_SLIDE_UP}
          style={{
            top: `${questionAreaHeightPx + 12}px`,
            bottom: `${G.buttonBottomPx + G.buttonSizePx + 8}px`,
            left: `${G.insetPx}px`,
            right: `16px`,
            paddingRight: `8px`,
            fontSize: `${G.textSizePx}px`,
          }}
        >
          {typedAnswer}
        </motion.div>
      ) : null}

      {/* Composer — mounted only while !isAnswer. AnimatePresence drives
       * the locked slide with the composer card: on send the textarea
       * exits UP with the divider/layer/shadow; on "+" it remounts and
       * slides UP from below — placeholder "How can I help you?" rides
       * the slide instead of fading in. Initial-mount gate (hasAnswered
       * ? from-below : false) skips the entry animation on the very
       * first open. */}
      <AnimatePresence>
        {!isAnswer ? (
          <motion.textarea
            key="composer-textarea"
            ref={composerRef}
            value={composerText}
            onChange={(e) => onComposerTextChange(e.target.value)}
            onClick={(e) => {
              e.stopPropagation();
              if (!isOpen) onToggle?.();
            }}
            onKeyDown={(e) => {
              // Enter sends; Shift+Enter inserts a newline. Suppress while
              // the IME is composing (CJK / dead-key input) so the keystroke
              // that commits a candidate doesn't double as a send.
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                isOpen &&
                composerText.trim() !== ""
              ) {
                e.preventDefault();
                onSend?.();
              }
            }}
            onWheel={(e) => {
              e.stopPropagation();
              const composer = composerRef.current;
              if (!composer) return;
              if (composer.scrollHeight <= composer.clientHeight) return;
              const atTop = composer.scrollTop <= 0.5;
              const atBottom =
                composer.scrollTop >= composer.scrollHeight - composer.clientHeight - 0.5;
              if (e.deltaY > 0 && atBottom) triggerGlow("bottom");
              else if (e.deltaY < 0 && atTop) triggerGlow("top");
            }}
            readOnly={!isOpen}
            // Show "How can I help you?" in both states — when closed and
            // empty, it acts as the call-to-action; when open and empty,
            // it's the standard textarea placeholder. Text content hides
            // it automatically.
            placeholder={placeholder}
            aria-label="Composer"
            className={cn(
              "absolute resize-none overflow-y-auto border-0 bg-(--color-surface-1) text-left leading-snug outline-none",
              "text-(--color-ink-bright) caret-(--color-ink-bright) placeholder:text-(--color-ink-faint)",
              "[&::-webkit-scrollbar]:hidden [scrollbar-width:none]",
              !isOpen && "cursor-pointer",
            )}
            initial={
              hasAnswered
                ? {
                    y: bottomDividerEnterFromBelowDeltaPx,
                    top: (baseOpenHeight + typingExtraHeight) * 0.75,
                    bottom: G.buttonBottomPx + G.buttonSizePx + 8,
                    paddingTop: G.insetPx - 6,
                  }
                : false
            }
            animate={{
              top: !isOpen
                ? 0
                : boxIsTall
                  ? (baseOpenHeight + typingExtraHeight) * 0.75
                  : baseOpenHeight * 0.75,
              bottom: G.buttonBottomPx + G.buttonSizePx + 8,
              paddingTop: !isOpen ? G.insetPx : G.insetPx - 6,
              y: 0,
            }}
            exit={{ y: -(baseOpenHeight + typingExtraHeight - dividerRestBottom - 1) }}
            transition={{
              default: MORPH,
              y: QUESTION_SLIDE_UP,
            }}
            style={{
              left: `${G.insetPx}px`,
              right: `${G.insetPx}px`,
              fontSize: `${G.textSizePx}px`,
            }}
          />
        ) : null}
      </AnimatePresence>

      {/* Ghost text — read-only paint of the just-sent message that slides
       * UP with the bottom divider on send, then stays parked at the top
       * of the box for the rest of the chat phase. Keyed on sentText so
       * each new send remounts the element (old ghost fades out via
       * exit, new ghost slides UP with QUESTION_SLIDE_UP). Persists
       * through follow-up composing — no separate question-summary
       * element, the ghost itself is the persistent question display in
       * its original format (default weight, whitespace-pre-wrap, captured
       * scroll position from the moment of send). */}
      <AnimatePresence>
        {hasAnswered ? (
          <motion.div
            key={`ghost-text-${sentText}`}
            aria-hidden="true"
            className="pointer-events-none absolute overflow-hidden whitespace-pre-wrap leading-snug text-left text-(--color-ink-bright)"
            initial={{ y: 0, opacity: 1 }}
            animate={{
              y: -(baseOpenHeight + typingExtraHeight - dividerRestBottom - 1),
              opacity: 1,
            }}
            exit={{
              y: -(baseOpenHeight + typingExtraHeight - dividerRestBottom - 1),
              opacity: 1,
              transition: { duration: QUESTION_SLIDE_UP.duration },
            }}
            transition={{ y: QUESTION_SLIDE_UP, opacity: MORPH }}
            style={{
              left: `${G.insetPx}px`,
              right: `${G.insetPx}px`,
              top: `${(baseOpenHeight + typingExtraHeight) * 0.75}px`,
              bottom: `${G.buttonBottomPx + G.buttonSizePx + 8}px`,
              fontSize: `${G.textSizePx}px`,
              paddingTop: `${G.insetPx - 6}px`,
              zIndex: 2,
            }}
          >
            {/* Inner content translated up by the captured scrollTop so the
             * visible portion of the ghost matches what the user saw in the
             * textarea at the moment of send. */}
            <div style={{ transform: `translateY(-${sentScrollTop}px)` }}>{sentText}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Bottom-left cluster — Paperclip (attach) + hover-reveal Help. */}
      <HoverCluster side="left" widthPx={G.buttonSizePx * 2 + 8} heightPx={G.buttonSizePx}>
        {({ shown }) => (
          <>
            {/* Hover-revealed Help — only in composing, slides RIGHT on
             * hover from under the paperclip. */}
            {isComposing ? (
              <button
                type="button"
                aria-label="Help"
                onClick={(e) => {
                  e.stopPropagation();
                  onHelp?.();
                }}
                className={cn(
                  "absolute top-0 left-0 flex cursor-pointer items-center justify-center rounded-full border border-(--color-ink)/40 bg-transparent text-(--color-ink)/60 transition-all duration-300 ease-out hover:border-(--color-ink)/70 hover:text-(--color-ink)",
                  shown ? "translate-x-[var(--reveal)] opacity-100" : "opacity-0",
                )}
                style={
                  {
                    width: `${G.buttonSizePx}px`,
                    height: `${G.buttonSizePx}px`,
                    "--reveal": `${REVEAL_SLIDE_PX}px`,
                  } as React.CSSProperties
                }
              >
                <HelpGlyph size={G.buttonGlyphSizePx} />
              </button>
            ) : null}

            {/* Cross-fade pair: paperclip (composing) ↔ "?" (answer). Whole
             * circle (border + glyph) cross-fades — see /shapes commit
             * 365ecb0 for the rationale (border opacity must move with the
             * glyph, not just the SVG). */}
            <motion.button
              type="button"
              aria-label="Attach"
              onClick={(e) => {
                e.stopPropagation();
                onNew?.();
              }}
              className="absolute top-0 left-0 flex cursor-pointer items-center justify-center rounded-full border border-(--color-ink)/40 bg-transparent text-(--color-ink)/60 transition-colors duration-[200ms] hover:border-(--color-ink)/70 hover:text-(--color-ink)"
              style={{
                width: `${G.buttonSizePx}px`,
                height: `${G.buttonSizePx}px`,
                pointerEvents: isAnswer ? "none" : "auto",
              }}
              initial={false}
              animate={{ opacity: isAnswer ? 0 : 1 }}
              transition={{
                duration: GLYPH_FADE_DURATION,
                delay: isAnswer ? 0 : GLYPH_FADE_AFTER_SLIDE_DELAY,
              }}
            >
              <PaperclipGlyph size={G.buttonGlyphSizePx} />
            </motion.button>
            <motion.button
              type="button"
              aria-label="Help"
              onClick={(e) => {
                e.stopPropagation();
                onHelp?.();
              }}
              className="absolute top-0 left-0 flex cursor-pointer items-center justify-center rounded-full border border-(--color-ink)/40 bg-transparent text-(--color-ink)/60 transition-colors duration-[200ms] hover:border-(--color-ink)/70 hover:text-(--color-ink)"
              style={{
                width: `${G.buttonSizePx}px`,
                height: `${G.buttonSizePx}px`,
                pointerEvents: isAnswer ? "auto" : "none",
              }}
              initial={false}
              animate={{ opacity: isAnswer ? 1 : 0 }}
              transition={{
                duration: GLYPH_FADE_DURATION,
                delay: isAnswer ? GLYPH_FADE_AFTER_SLIDE_DELAY : 0,
              }}
            >
              <HelpGlyph size={G.buttonGlyphSizePx} />
            </motion.button>
          </>
        )}
      </HoverCluster>

      {/* Bottom-right cluster — X (close) + hover-reveal Trash (clear).
       * The cluster wrapper extends LEFT so the cursor can move between
       * the two buttons without leaving the group. Trash renders only
       * when there's text to clear. */}
      <HoverCluster side="right" widthPx={G.buttonSizePx * 2 + 8} heightPx={G.buttonSizePx}>
        {({ shown }) => (
          <>
            {/* Hover-revealed Trash — only in composing with text to clear. */}
            {typingStarted && isComposing ? (
              <button
                type="button"
                aria-label="Clear all text"
                onClick={(e) => {
                  e.stopPropagation();
                  onComposerTextChange("");
                }}
                className={cn(
                  "absolute top-0 right-0 flex cursor-pointer items-center justify-center rounded-full border border-(--color-ink)/40 bg-transparent text-(--color-ink)/60 transition-all duration-300 ease-out hover:border-(--color-ink)/70 hover:text-(--color-ink)",
                  shown ? "-translate-x-[var(--reveal)] opacity-100" : "opacity-0",
                )}
                style={
                  {
                    width: `${G.buttonSizePx}px`,
                    height: `${G.buttonSizePx}px`,
                    "--reveal": `${REVEAL_SLIDE_PX}px`,
                  } as React.CSSProperties
                }
              >
                <TrashGlyph size={G.buttonGlyphSizePx} />
              </button>
            ) : null}

            {/* Right corner: cross-fade X pair during typing/answer, plain
             * Send arrow at rest (no chats yet). pointerEvents route to the
             * incoming variant so clicks always land on the visible button.
             *
             * Both variants render <XGlyph>: the fade is purely a rhythm sync
             * with the left paperclip↔"?" pair (no visual glyph change on the
             * right). Keeps left/right cluster timing identical. */}
            {typingMode || isAnswer || hasAnswered ? (
              <>
                <motion.button
                  type="button"
                  aria-label="Close"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose?.();
                  }}
                  className="absolute top-0 right-0 flex cursor-pointer items-center justify-center rounded-full border border-(--color-ink)/40 bg-transparent text-(--color-ink)/60 transition-colors duration-[200ms] hover:border-(--color-ink)/70 hover:text-(--color-ink)"
                  style={{
                    width: `${G.buttonSizePx}px`,
                    height: `${G.buttonSizePx}px`,
                    pointerEvents: isAnswer ? "none" : "auto",
                  }}
                  initial={false}
                  animate={{ opacity: isAnswer ? 0 : 1 }}
                  transition={{
                    duration: GLYPH_FADE_DURATION,
                    delay: isAnswer ? 0 : GLYPH_FADE_AFTER_SLIDE_DELAY,
                  }}
                >
                  <XGlyph size={G.buttonGlyphSizePx} />
                </motion.button>
                <motion.button
                  type="button"
                  aria-label="Close"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose?.();
                  }}
                  className="absolute top-0 right-0 flex cursor-pointer items-center justify-center rounded-full border border-(--color-ink)/40 bg-transparent text-(--color-ink)/60 transition-colors duration-[200ms] hover:border-(--color-ink)/70 hover:text-(--color-ink)"
                  style={{
                    width: `${G.buttonSizePx}px`,
                    height: `${G.buttonSizePx}px`,
                    pointerEvents: isAnswer ? "auto" : "none",
                  }}
                  initial={false}
                  animate={{ opacity: isAnswer ? 1 : 0 }}
                  transition={{
                    duration: GLYPH_FADE_DURATION,
                    delay: isAnswer ? GLYPH_FADE_AFTER_SLIDE_DELAY : 0,
                  }}
                >
                  <XGlyph size={G.buttonGlyphSizePx} />
                </motion.button>
              </>
            ) : (
              <button
                type="button"
                aria-label="Send"
                onClick={(e) => {
                  e.stopPropagation();
                  onSend?.();
                }}
                className="absolute top-0 right-0 flex cursor-pointer items-center justify-center rounded-full border border-(--color-ink)/40 bg-transparent text-(--color-ink)/60 transition-colors duration-[200ms] hover:border-(--color-ink)/70 hover:text-(--color-ink)"
                style={{ width: `${G.buttonSizePx}px`, height: `${G.buttonSizePx}px` }}
              >
                <SendArrow size={G.buttonGlyphSizePx} />
              </button>
            )}
          </>
        )}
      </HoverCluster>

      {/* Bottom-center send — only while typing in the open box. */}
      <motion.button
        type="button"
        aria-label="Send"
        onClick={(e) => {
          e.stopPropagation();
          onSend?.();
        }}
        className="absolute left-1/2 flex items-center justify-center rounded-full border border-(--color-ink)/60 text-(--color-ink) transition-colors duration-[200ms] hover:border-(--color-ink-bright)/80 hover:text-(--color-ink-bright)"
        initial={{ x: "-50%", scale: 0, opacity: 0 }}
        animate={{
          x: "-50%",
          scale: typingMode || isAnswer ? 1 : 0,
          opacity: typingMode || isAnswer ? 1 : 0,
          bottom: isAnswer ? -(CENTER_SEND_SIZE_PX + 12) : G.buttonBottomPx,
        }}
        transition={{
          ...MORPH,
          bottom: isAnswer ? SEND_GLIDE : { duration: 0 },
        }}
        style={{
          width: `${CENTER_SEND_SIZE_PX}px`,
          height: `${CENTER_SEND_SIZE_PX}px`,
          pointerEvents: typingMode ? "auto" : "none",
        }}
      >
        <SendArrow size={CENTER_SEND_GLYPH_PX} />
      </motion.button>

      <motion.button
        type="button"
        aria-label={isStreaming ? "Stop answering" : "New message"}
        onClick={(e) => {
          e.stopPropagation();
          if (isStreaming) {
            onStopStream?.();
            return;
          }
          onNewMessage?.();
        }}
        className="absolute left-1/2 flex items-center justify-center rounded-full border border-(--color-ink)/60 text-(--color-ink) transition-colors duration-[200ms] hover:border-(--color-ink-bright)/80 hover:text-(--color-ink-bright)"
        initial={{ x: "-50%", bottom: -(CENTER_SEND_SIZE_PX + 12), opacity: 0 }}
        animate={{
          x: "-50%",
          bottom: isAnswer ? G.buttonBottomPx : -(CENTER_SEND_SIZE_PX + 12),
          opacity: isAnswer ? 1 : 0,
        }}
        transition={{
          bottom: isAnswer ? PLUS_RISE : { duration: 0.3, ease: [0.25, 0.1, 0.25, 1] as const },
          opacity: isAnswer
            ? { duration: 0.2, delay: PLUS_RISE.delay, ease: "easeOut" }
            : { duration: 0.18, ease: "easeOut" },
        }}
        style={{
          width: `${CENTER_SEND_SIZE_PX}px`,
          height: `${CENTER_SEND_SIZE_PX}px`,
          pointerEvents: isAnswer ? "auto" : "none",
        }}
      >
        {isStreaming ? (
          <>
            <motion.svg
              width={CENTER_SEND_SIZE_PX}
              height={CENTER_SEND_SIZE_PX}
              viewBox="0 0 34 34"
              className="absolute inset-0"
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
              aria-hidden="true"
            >
              <path
                d="M17 2 A 15 15 0 0 1 32 17"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </motion.svg>
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <rect width="10" height="10" rx="1.5" fill="currentColor" />
            </svg>
          </>
        ) : (
          <PlusGlyph size={CENTER_SEND_GLYPH_PX} />
        )}
      </motion.button>
      </div>
    </motion.div>
  );
}

/** Cluster wrapper with JS-driven hover-reveal state. Mouse enter
 * immediately shows; leave schedules a 500ms hide that's cancelled on
 * re-enter so a quick pass-through always plays the full slide. The
 * wider wrapper bridges the dead zone between the two buttons so the
 * cursor never has to leave the cluster to traverse between them. */
function HoverCluster({
  side,
  widthPx,
  heightPx,
  children,
}: {
  side: "left" | "right";
  widthPx: number;
  heightPx: number;
  children: (state: { shown: boolean }) => React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let hideTimer: number | null = null;
    const cancel = () => {
      if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
    };
    const onEnter = () => {
      cancel();
      setShown(true);
    };
    const onLeave = () => {
      cancel();
      hideTimer = window.setTimeout(() => {
        setShown(false);
        hideTimer = null;
      }, HOVER_GRACE_MS);
    };
    el.addEventListener("mouseenter", onEnter);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mouseenter", onEnter);
      el.removeEventListener("mouseleave", onLeave);
      cancel();
    };
  }, []);
  return (
    <div
      ref={ref}
      className="absolute"
      style={{
        bottom: `${G.buttonBottomPx}px`,
        [side]: `${G.insetPx}px`,
        width: `${widthPx}px`,
        height: `${heightPx}px`,
      }}
    >
      {children({ shown })}
    </div>
  );
}

function SendArrow({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 13V3M3 8l5-5 5 5" />
    </svg>
  );
}

function PaperclipGlyph({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14.3 7.4l-6.1 6.1a4 4 0 01-5.7-5.7l6.1-6.1a2.7 2.7 0 013.8 3.8l-6.1 6.1a1.3 1.3 0 01-1.9-1.9l5.7-5.7" />
    </svg>
  );
}

function HelpGlyph({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5.5 6a2.5 2.5 0 015 0c0 1.5-2.5 1.8-2.5 3.5M8 12h.01" />
    </svg>
  );
}

function TrashGlyph({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1 5h14M6 5V3h4v2M3 5l1 9M13 5l-1 9M4 14h8M6 7v5M8 7v5M10 7v5" />
    </svg>
  );
}

function XGlyph({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 3l10 10M3 13L13 3" />
    </svg>
  );
}

function PlusGlyph({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 3v10M3 8h10" />
    </svg>
  );
}
