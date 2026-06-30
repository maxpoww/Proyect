"use client";

import type { CSSProperties } from "react";
import { HERO_GEOMETRY } from "@/lib/constants/hero-geometry";

const CB = HERO_GEOMETRY.commandBar;
const RAIL = HERO_GEOMETRY.rail;

interface RailArrowProps {
  side: "left" | "right";
  /** Visible label for assistive tech (e.g. "Previous prompts"). */
  ariaLabel: string;
  onClick?: () => void;
  /** Button diameter in px. Defaults to the CommandBar +/send size so
   * the chip rail keeps perfect family symmetry with no override. The
   * logo rail passes a larger value. */
  sizePx?: number;
  /** SVG chevron size in px. Defaults to the CommandBar glyph size. */
  glyphSizePx?: number;
  /** Inset from the rail edge to the near edge of the button, in px.
   * Defaults to the chip-rail value (`rail.arrowInsetPx`). */
  insetPx?: number;
  /** Rest-state background opacity (0–100). Defaults to 100 (solid).
   * Logo rail dials this down so its arrows read as a softer overlay
   * over the busy logo backdrop. Hover always lands on the solid bright
   * surface defined in globals.css. */
  bgOpacity?: number;
}

/** Hover-revealed arrow button used on both the chip rail and the
 * university-logo rail. Mirrors the CommandBar +/send circles in size
 * and treatment so all four rail-edge controls read as one family on
 * the chip rail; the logo rail bumps size + inset via the optional
 * props for a chunkier control proportional to its taller content.
 *
 * Visibility is driven by CSS in `globals.css`: the rail (`.cmps-rail`)
 * `:has()` a hovered pill (`.cmps-chip`), logo (`.cmps-logo`), or arrow
 * (`.cmps-rail-arrow`). Placement here is purely structural — the parent
 * rail decides whether to host the button inside or alongside the
 * scrolling strip; this component just paints + handles the click. */
export function RailArrow({
  side,
  ariaLabel,
  onClick,
  sizePx = CB.buttonSizePx,
  glyphSizePx = CB.buttonGlyphSizePx,
  insetPx = RAIL.arrowInsetPx,
  bgOpacity = 100,
}: RailArrowProps) {
  const isLeft = side === "left";
  const style: CSSProperties & Record<`--${string}`, string> = {
    width: `${sizePx}px`,
    height: `${sizePx}px`,
    [isLeft ? "left" : "right"]: `${insetPx}px`,
  };
  if (bgOpacity < 100) {
    style["--rail-arrow-bg"] = `color-mix(in srgb, var(--color-ink) ${bgOpacity}%, transparent)`;
  }
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      className="cmps-rail-arrow absolute top-1/2 z-10 flex items-center justify-center rounded-full border border-(--color-canvas)/30 text-(--color-canvas)/70 opacity-0 hover:border-(--color-canvas) hover:text-(--color-canvas) hover:shadow-[var(--shadow-chip-hover)] focus-visible:opacity-100"
      style={style}
    >
      <Chevron direction={side} size={glyphSizePx} />
    </button>
  );
}

function Chevron({ direction, size }: { direction: "left" | "right"; size: number }) {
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
      <path d={direction === "left" ? "M10 13L5 8l5-5" : "M6 3l5 5-5 5"} />
    </svg>
  );
}
