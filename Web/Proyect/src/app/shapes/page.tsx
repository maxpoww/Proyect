/* =============================================================================
 * /shapes — wireframe iteration page.
 *
 * Cleared down to the bare page chrome (header, mentor wordmark, box morph,
 * chip rail, scroll hint, forthcoming hairline) so the interior of the open
 * box is an empty canvas. The card-stack animation iteration lives inside
 * the `<motion.div ref={boxRef}>` block below — add card layers there.
 *
 * Edit `src/lib/constants/hero-geometry.ts` to retune the static dimensions.
 * ============================================================================= */
"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { HERO_GEOMETRY, PHI_MAJOR_PCT, PHI_MINOR_PCT } from "@/lib/constants/hero-geometry";

const G = HERO_GEOMETRY;

/** Wireframe pill labels — visual stubs on the chip rail, decorative only. */
const PILL_ANIMALS = [
  "cat",
  "dog",
  "fox",
  "bear",
  "wolf",
  "owl",
  "deer",
  "hawk",
  "lynx",
  "seal",
  "whale",
  "moth",
] as const;

const WIRE = "border border-white/30";
const PHI_LINE = "absolute inset-x-0 border-t border-dashed border-white/[0.08]";

// Header placeholder dimensions are wireframe-only (the real Logo / SignIn
// are text-based, not boxes); they live here, not in HERO_GEOMETRY.
const HEADER_WIRES = {
  logo: { widthPx: 110, heightPx: 42, radiusPx: 6 },
  signIn: { widthPx: 68, heightPx: 42, radiusPx: 6 },
} as const;

const FORTHCOMING_HAIRLINE_HEIGHT_PX = 68; // phi-4

/* ----- Morph animation layout ---------------------------------------------
 * Composition is centered horizontally at upper-φ. The triplet (wordmark,
 * box, chip rail) is absolutely positioned so each child can animate `top`
 * and the box can animate `height` independently. Composition's intrinsic
 * height is the CLOSED natural height — the OPEN box extends beyond it.
 * ------------------------------------------------------------------------- */
const WORDMARK_SLOT_PX = 120;

const OPEN_BOX_TOP_NARROW = -16;
const OPEN_BOX_HEIGHT = G.commandBar.heightPx * 4;

const CLOSED = {
  wordmarkTop: 0,
  boxTop: WORDMARK_SLOT_PX,
  boxHeight: G.commandBar.heightPx,
  chipTop: WORDMARK_SLOT_PX + G.commandBar.heightPx + G.composition.rowGapPx,
};

/** Narrow viewports (≤ 800px). Composition sits higher, so the wordmark
 * slides DOWN a touch into the box top and the box grows mostly downward. */
const OPEN_NARROW = {
  boxTop: OPEN_BOX_TOP_NARROW,
  boxHeight: OPEN_BOX_HEIGHT,
  wordmarkTop: 24,
  chipTop: OPEN_BOX_TOP_NARROW + OPEN_BOX_HEIGHT + G.composition.rowGapPx,
  chipLeftPct: 0,
  chipWidthPct: 100,
};

/** Wide viewports (> 800px). Composition is anchored at 38.2vh with plenty
 * of room above, so the wordmark slides UP and the box catches it from
 * below. Same 4× total height but the box grows more upward and less
 * downward, so it ends higher on the page. */
const WIDE_WORDMARK_UP_PX = 60;
const WIDE_WORDMARK_INSIDE_OFFSET_PX = 40;
const OPEN_WIDE = {
  boxTop: -WIDE_WORDMARK_UP_PX - WIDE_WORDMARK_INSIDE_OFFSET_PX,
  boxHeight: OPEN_BOX_HEIGHT,
  wordmarkTop: -WIDE_WORDMARK_UP_PX,
  chipTop:
    -WIDE_WORDMARK_UP_PX -
    WIDE_WORDMARK_INSIDE_OFFSET_PX +
    OPEN_BOX_HEIGHT +
    G.composition.rowGapPx,
  chipLeftPct: 0,
  chipWidthPct: 100,
};

const WIDE_BREAKPOINT_PX = 800;

const CLOSED_CHIP_LEFT_PCT = (100 - G.rail.widthPct) / 2;
const CLOSED_CHIP_WIDTH_PCT = G.rail.widthPct;
const COMPOSITION_NATURAL_HEIGHT = CLOSED.chipTop + G.chip.heightPx;

/** Standard morph timing — ease-out-quint, long enough to feel deliberate,
 * short enough not to drag. */
const MORPH = {
  duration: 0.7,
  ease: [0.25, 0.1, 0.25, 1] as const,
};

/** SSR-safe `(min-width: 801px)` matchMedia listener. Defaults to TRUE
 * during SSR (wide is the more common landing). Initial mismatch on a
 * narrow client is invisible — CLOSED layout is identical across variants. */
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

export default function ShapesPage() {
  const [isOpen, setIsOpen] = useState(false);
  const isWide = useIsWide(WIDE_BREAKPOINT_PX);
  const OPEN = isWide ? OPEN_WIDE : OPEN_NARROW;

  const boxRef = useRef<HTMLDivElement>(null);
  // Outer composition wrapper — anything inside is "inside" for the
  // click-outside close path (box, wordmark, chip rail).
  const compositionRef = useRef<HTMLDivElement>(null);

  // Close on Esc / pointerdown outside the composition. Listeners only
  // attach while open — no overhead in the resting state.
  useEffect(() => {
    if (!isOpen) return;
    const close = () => setIsOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!compositionRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isOpen]);

  return (
    <>
      {/* Header outlines — stay visible throughout the morph. */}
      <header
        className="pointer-events-none fixed inset-x-0 top-0 z-50"
        style={{ paddingInline: "var(--spacing-phi-2)", paddingTop: "var(--spacing-phi-2)" }}
      >
        <div className="pointer-events-auto flex items-center justify-between">
          <div
            className={WIRE}
            style={{
              width: `${HEADER_WIRES.logo.widthPx}px`,
              height: `${HEADER_WIRES.logo.heightPx}px`,
              borderRadius: `${HEADER_WIRES.logo.radiusPx}px`,
            }}
          />
          <div
            className={WIRE}
            style={{
              width: `${HEADER_WIRES.signIn.widthPx}px`,
              height: `${HEADER_WIRES.signIn.heightPx}px`,
              borderRadius: `${HEADER_WIRES.signIn.radiusPx}px`,
            }}
          />
        </div>
      </header>

      {/* Hero section — absolute placement at φ intersections */}
      <section className="relative min-h-dvh" style={{ paddingInline: "var(--spacing-phi-2)" }}>
        {/* φ-line overlay — fades out during morph. */}
        <motion.div
          className="pointer-events-none absolute inset-0"
          initial={false}
          animate={{ opacity: isOpen ? 0 : 1 }}
          transition={MORPH}
        >
          <div className={PHI_LINE} style={{ top: `${PHI_MINOR_PCT}%` }} />
          <div className={PHI_LINE} style={{ top: `${PHI_MAJOR_PCT}%` }} />
        </motion.div>

        {/* Composition center at upper-φ. Children absolutely positioned. */}
        <div
          ref={compositionRef}
          className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{
            top: `${PHI_MINOR_PCT}%`,
            width: `min(${G.composition.maxWidthPx}px, ${G.composition.vwCap}vw)`,
            height: `${COMPOSITION_NATURAL_HEIGHT}px`,
          }}
        >
          {/* Mentor wordmark — moves a little down to land inside box top
           * when open. Rendered stroke-only to read as a wireframe silhouette. */}
          <motion.h1
            aria-label="mentor"
            onClick={isOpen ? undefined : () => setIsOpen(true)}
            className={`absolute left-0 right-0 z-10 font-black normal-case leading-none tracking-tight${isOpen ? "" : " cursor-pointer"}`}
            initial={false}
            animate={{ top: isOpen ? OPEN.wordmarkTop : CLOSED.wordmarkTop }}
            transition={MORPH}
            style={{
              fontSize: `clamp(${G.wordmark.fontSizeMinRem}rem, ${G.wordmark.fontSizeFluidVw}vw, ${G.wordmark.fontSizeMaxRem}rem)`,
              transform: `translateY(${G.wordmark.yOffsetEm}em)`,
              color: "transparent",
              WebkitTextStroke: `${G.wordmark.strokeWidthPx}px rgba(255,255,255,0.35)`,
              paintOrder: "stroke fill",
              textAlign: "center",
            }}
          >
            {G.wordmark.letters.map((l) => (
              <span key={l} className="inline-block">
                {l}
              </span>
            ))}
            <span className="relative inline-block">
              r
              <span
                aria-hidden="true"
                className="pointer-events-none absolute font-semibold"
                style={{
                  fontSize: `${G.wordmark.rSizeEm}em`,
                  top: `${G.wordmark.rTopEm}em`,
                  right: `${G.wordmark.rRightEm}em`,
                  WebkitTextStroke: "0",
                  color: "rgba(255,255,255,0.35)",
                }}
              >
                ®
              </span>
            </span>
          </motion.h1>

          {/* Top card (card 0) — starts BEHIND the composer (same
           * position + size, lower in DOM so the composer paints
           * over it) and slides UP on open to fill the space above
           * the composer. TOP corners always rounded (matches the
           * box silhouette); BOTTOM corners always square AND
           * border-b-0 drops the bottom edge entirely so the seam
           * with the composer shows only the composer's (newly-
           * straightened) top border — single line, not doubled. */}
          <motion.div
            aria-hidden="true"
            className={`${WIRE} border-b-0 absolute left-0 right-0 overflow-hidden bg-transparent`}
            initial={false}
            animate={{
              top: isOpen ? OPEN.boxTop : CLOSED.boxTop,
              height: isOpen ? CLOSED.boxTop - OPEN.boxTop : CLOSED.boxHeight,
            }}
            transition={MORPH}
            style={{
              borderTopLeftRadius: `${G.commandBar.radiusPx}px`,
              borderTopRightRadius: `${G.commandBar.radiusPx}px`,
            }}
          />

          {/* Composer (card 1) — never morphs position. Stays at the
           * CLOSED position + size always, reading as the "new
           * question" card at the bottom of the open stack. BOTTOM
           * corners always rounded (box silhouette); TOP corners
           * animate from rounded (closed = standalone CommandBar) to
           * square (open = flush seam under the top card) over MORPH.
           * Clicking (while closed) is the only way to open the box. */}
          <motion.div
            ref={boxRef}
            role={isOpen ? "presentation" : "button"}
            tabIndex={isOpen ? undefined : 0}
            onClick={isOpen ? undefined : () => setIsOpen(true)}
            onKeyDown={
              isOpen
                ? undefined
                : (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setIsOpen(true);
                    }
                  }
            }
            aria-pressed={isOpen ? undefined : false}
            aria-label={isOpen ? undefined : "Expand box"}
            className={`${WIRE} absolute left-0 right-0 overflow-hidden bg-transparent ${isOpen ? "" : "cursor-pointer"}`}
            initial={false}
            animate={{
              borderTopLeftRadius: isOpen ? 0 : G.commandBar.radiusPx,
              borderTopRightRadius: isOpen ? 0 : G.commandBar.radiusPx,
            }}
            transition={MORPH}
            style={{
              top: `${CLOSED.boxTop}px`,
              height: `${CLOSED.boxHeight}px`,
              borderBottomLeftRadius: `${G.commandBar.radiusPx}px`,
              borderBottomRightRadius: `${G.commandBar.radiusPx}px`,
            }}
          >
            {/* ============================================================ *
             * COMPOSER CARD — the bottom layer of the card stack. Empty     *
             * wireframe for now; typing surface lands here in a later       *
             * iteration.                                                    *
             * ============================================================ */}
          </motion.div>

          {/* Chip rail — moves down to a full-width strip below the box. */}
          <motion.div
            className="absolute"
            initial={false}
            animate={{
              top: CLOSED.chipTop,
              left: `${isOpen ? OPEN.chipLeftPct : CLOSED_CHIP_LEFT_PCT}%`,
              width: `${isOpen ? OPEN.chipWidthPct : CLOSED_CHIP_WIDTH_PCT}%`,
            }}
            transition={MORPH}
          >
            <div
              className="flex w-full overflow-hidden"
              style={{
                gap: `${G.chip.gapPx}px`,
                borderRadius: `${G.chip.radiusPx}px`,
                border: "1px dashed rgba(255,255,255,0.4)",
              }}
            >
              {PILL_ANIMALS.map((animal) => (
                <button
                  key={animal}
                  type="button"
                  className={`${WIRE} shrink-0 cursor-pointer bg-transparent text-white/60 transition-colors hover:text-white/90`}
                  style={{
                    height: `${G.chip.heightPx}px`,
                    borderRadius: `${G.chip.radiusPx}px`,
                    paddingInline: `${G.chip.paddingXPx}px`,
                    fontSize: `${G.chip.fontSizePx}px`,
                  }}
                >
                  {animal}
                </button>
              ))}
            </div>

            {/* Hover-arrow buttons — always visible on /shapes for inspection. */}
            {(["left", "right"] as const).map((side) => (
              <button
                key={side}
                type="button"
                aria-label={side === "left" ? "Previous" : "Next"}
                className="absolute top-1/2 z-10 flex -translate-y-1/2 items-center justify-center rounded-full border border-white/40 text-white/40 hover:text-white/70"
                style={{
                  width: `${G.commandBar.buttonSizePx}px`,
                  height: `${G.commandBar.buttonSizePx}px`,
                  [side]: `${G.rail.arrowInsetPx}px`,
                }}
              >
                <svg
                  width={G.commandBar.buttonGlyphSizePx}
                  height={G.commandBar.buttonGlyphSizePx}
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={side === "left" ? "M10 13L5 8l5-5" : "M6 3l5 5-5 5"} />
                </svg>
              </button>
            ))}
          </motion.div>
        </div>

        {/* ScrollHint — fades on morph */}
        <motion.div
          className={`${WIRE} absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full`}
          initial={false}
          animate={{ opacity: isOpen ? 0 : 1 }}
          transition={MORPH}
          style={{
            top: `${PHI_MAJOR_PCT}%`,
            width: `${G.scrollHint.sizePx}px`,
            height: `${G.scrollHint.sizePx}px`,
          }}
        />
      </section>

      {/* Below fold — pure hairline marker, no text. */}
      <section className="relative grid min-h-dvh place-items-center" aria-label="Forthcoming">
        <div
          className={WIRE}
          style={{ width: "1px", height: `${FORTHCOMING_HAIRLINE_HEIGHT_PX}px` }}
        />
      </section>
    </>
  );
}
