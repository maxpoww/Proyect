/** Easing curves — canonical motion library per CLAUDE.md "CINEMATIC
 * ANIMATIONS SPEC". GSAP timelines, Framer Motion transitions, and CSS
 * variables all consume from this single source.
 *
 * NEVER use Framer Motion's `ease: "easeOut"` string shortcuts or raw
 * cubic-beziers inline — import from here so a future tuning is one edit.
 */

type Bezier = [number, number, number, number];

export const EASE_OUT_QUINT: Bezier = [0.25, 0.1, 0.25, 1];
export const EASE_OUT_EXPO: Bezier = [0.16, 1, 0.3, 1];
export const EASE_IN_OUT_QUART: Bezier = [0.76, 0, 0.24, 1];
export const EASE_SPRING: Bezier = [0.34, 1.56, 0.64, 1];

/** CSS cubic-bezier() string form, for use in inline styles or GSAP. */
export const easeToCss = (e: Bezier): `cubic-bezier(${string})` => `cubic-bezier(${e.join(", ")})`;

/** Canonical reveal duration — 0.8s per spec. */
export const REVEAL_DURATION = 0.8;

/** Canonical stagger between children — 0.1s per spec. */
export const STAGGER = 0.1;
