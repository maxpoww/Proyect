/**
 * Hero geometry — the canonical design tokens for the landing hero.
 *
 * Edited and agreed iteratively on `/shapes` (the wireframe page).
 * Imported by BOTH `/shapes` and the production hero components so a
 * single edit here updates every place the geometry is used.
 *
 * Every value derives from φ (golden ratio ≈ 1.618). Invariants:
 *
 *   • Hero composition sits at the upper-φ horizontal (38.2% from top);
 *     ScrollHint sits at the lower-φ horizontal (61.8%); SectionTitle
 *     hugs the bottom edge to read as a scroll cue ("the page continues").
 *   • CommandBar aspect ratio was originally φ³ (752×178); per request the
 *     box is now 10% shorter (752×160 ≈ 4.7:1), trading the pure φ³ ratio
 *     for a leaner silhouette while keeping all interior insets unchanged.
 *
 * Reference φ powers:
 *   φ⁰ = 1       φ¹ = 1.618    φ² = 2.618    φ³ = 4.236
 *   φ⁴ = 6.854   φ⁵ = 11.09    φ⁶ = 17.94    φ⁸ = 46.98
 *   1/φ¹ = 0.618  1/φ² = 0.382  1/φ³ = 0.236  1/φ⁴ = 0.146
 *   1/φ⁵ = 0.090  1/φ⁶ = 0.056
 */

/** Upper-φ horizontal from top — where the hero composition centers. */
export const PHI_MINOR_PCT = 38.2; // 100 − 100/φ

/** Lower-φ horizontal from top — where the scroll hint centers. */
export const PHI_MAJOR_PCT = 61.8; // 100/φ

export const HERO_GEOMETRY = {
  /** "mentor" brand wordmark — the centerpiece sitting just above the
   * CommandBar. Font-size is a `clamp(minRem, fluidVw, maxRem)` so it
   * scales between narrow / wide viewports. The final "r" is rendered
   * separately so the ® mark can hang off its top-right corner. */
  wordmark: {
    /** All letters except the final "r" (which hosts the ® child). */
    letters: ["m", "e", "n", "t", "o"] as const,
    fontSizeMinRem: 6,
    fontSizeFluidVw: 14,
    fontSizeMaxRem: 7,
    /** Vertical pull-up so the wordmark hugs the top of its row. */
    yOffsetEm: -0.15,
    /** Brand-color text stroke width that thickens the silhouette. */
    strokeWidthPx: 3,
    /** ® mark, sized + positioned relative to the wordmark em. */
    rSizeEm: 0.21,
    rTopEm: 0.65,
    rRightEm: -0.5,
  },

  /** Outer wrapper for the CommandBar + chip rail stack. */
  composition: {
    maxWidthPx: 752, // = 16 × φ⁸ — pure φ-progression from base rem
    vwCap: 91, // ≈ 100 × (1 − 1/φ⁵) — leaves ~9% margin on narrow viewports
    rowGapPx: 10, // = 16/φ — chip row sits close under the box
  },

  /** Hero "command bar" — the deeply rounded card with the prompt input. */
  commandBar: {
    heightPx: 160, // 10% shorter than the original 178 (was 752 / φ³)
    radiusPx: 26, // = phi-2 in px ≈ 16 × φ
    /**
     * Interior layout (3 absolutely-positioned children at insetPx from edges):
     *   · top-left:    placeholder text
     *   · bottom-left: + button (secondary action)
     *   · bottom-right: send button (primary action)
     */
    insetPx: 26, // = phi-2 — matches corner radius
    buttonBottomPx: 16, // = phi-1 — buttons nudged closer to the bottom
    textSizePx: 16, // = phi-1 — placeholder text size
    buttonSizePx: 26, // = phi-2 — diameter of BOTH circles (symmetrical)
    buttonGlyphSizePx: 14, // glyph (text + or SVG arrow) inside each circle
  },

  /** University-logo rail (further down the hero). Same RailArrow control
   * model as the chip rail, but the rail itself is much taller (84px logos
   * vs 28px chips) so the arrow buttons read better at a larger size. */
  logoRail: {
    arrowSizePx: 40, // ≈ 84/φ² — chunkier control, scaled to rail height
    arrowGlyphSizePx: 22, // glyph (SVG chevron) inside the circle
    arrowInsetPx: 40, // moved well inside, away from the rail edge
  },

  /** Horizontal chip rail beneath the CommandBar. */
  rail: {
    widthPct: 82, // ~16px gap from the INSIDE edges of the +/send buttons
    // (button inside edge = insetPx + buttonSizePx = 52 from each box edge;
    // at 82% of 752 the rail's edge is ~68 from box edge, leaving ~16 of air)
    /** Inset from the rail edge to the NEAR edge of each hover-revealed
     * arrow button. 0 = flush with the rail edge. Cannot go negative
     * (would clip against the rail's overflow-hidden); to overhang the
     * rail edge, the buttons need to be re-parented outside the marquee
     * wrapper. The button itself mirrors the CommandBar +/send circle:
     * size + glyph reference `commandBar.buttonSizePx` & `buttonGlyphSizePx`
     * directly so any retune to those propagates here automatically. */
    arrowInsetPx: 0,
  },

  /** Individual chip pill inside the rail. Width auto-sizes to label content. */
  chip: {
    heightPx: 28, // tighter pill — reads as a quiet rail under the box
    radiusPx: 8, // ≈ height/φ³ — subtle rounding (NOT a pill shape)
    gapPx: 5, // gap between chips
    paddingXPx: 12, // horizontal breathing around the label
    fontSizePx: 14, // label size — still a step below CommandBar (16px)
  },

  /** Section title — hugs the viewport bottom edge to read as a scroll cue. */
  sectionTitle: {
    text: "" as string,
    fontSizePx: 36,
    trackingEm: 0.056, // = 1/φ⁶ — letters close together
    bottomPx: 0, // hugs the very bottom edge
    logoRailGapPx: 150, // vertical gap above the title where the university rail floats
  },

  /** Floating chevron at lower-φ horizontal — invites scrolling. */
  scrollHint: {
    sizePx: 42, // = phi-3 in px (2.618rem)
  },
} as const;

export type HeroGeometry = typeof HERO_GEOMETRY;
