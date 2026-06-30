# /shapes — Send Animation (beat 1)

**Date:** 2026-06-03
**Surface:** `src/app/shapes/page.tsx`
**Scope:** Beat 1 only — the moment the user clicks the center send circle in typing mode. Ends with an empty "answer box" awaiting later beats (user/AI message rendering, streaming response). No production CommandBar changes; iterate here first per the standing chat-layout-in-shapes-only flow.

---

## Goal

Add a single 700ms animation on the `/shapes` wireframe that fires when the user clicks the center send button. The horizontal divider and the typed text slide downward as a locked pair, exit through the bottom of the box, and the box re-roles as an "answer box" with a new bottom button trio (`?`, `+`, `x`). The box does not resize, the wordmark does not move, the chip rail stays hidden. The animation is the visual handoff from "input mode" to "answer mode".

## State

A new `phase` joins `isOpen` and `composerText`:

```ts
type Phase = "composing" | "answer";
const [phase, setPhase] = useState<Phase>("composing");
const [sentText, setSentText] = useState("");
```

- **`composing`** — current behavior. Live textarea, divider at `bottom: 25%`, paperclip/help left cluster, center send circle (when typing), X/trash right cluster.
- **`answer`** — divider has slid out, live textarea is unmounted (or hidden + cleared), bottom row shows three evenly-spaced circle buttons (`?`, `+`, `x`), interior of the box is empty.

`sentText` holds the text snapshot at the moment of send so a "ghost" copy of the text can paint and slide while the live `composerText` is already cleared.

### Send click handler

```ts
const handleSend = () => {
  setSentText(composerText);
  setComposerText("");
  setPhase("answer");
};
```

Fired by the center send circle's `onClick`. Replaces its current "close on click" behavior (the typing-state X on the right keeps closing).

### Reset paths

When the box closes (Escape, click-outside, the new bottom-right `x`), reset both:

```ts
setIsOpen(false);
setPhase("composing");
setSentText("");
```

When the new `+` button is clicked in answer mode:

```ts
setPhase("composing");
setSentText("");
// focus the textarea so the user can immediately type the next message
```

## Animation (700ms, ease-out-quint = MORPH curve)

Three layered motions inside one budget. All driven by Framer Motion (component-level state, no scroll involvement — matches the existing animation library boundary in `CLAUDE.md`).

### Beat A — old crew fades (0–150ms, ease-out)

Three elements fade `opacity: 1 → 0` simultaneously, no movement:

- Left cluster wrapper (paperclip + hover-revealed `?`)
- Right cluster wrapper (X + hover-revealed trash)
- Center send circle

They stay in their bottom corners during the fade so the box layout doesn't drift. After 150ms they're invisible; their containers can stay mounted (their content is gated on `phase === "composing"`).

### Beat B — slide (100–700ms, MORPH ease)

Two elements share the same `top`/`bottom` delta so they move as a locked pair:

- **Divider** (`<motion.span>` currently at `bottom: 25%`): convert the resting position to pixels (`0.25 * OPEN_BOX_HEIGHT_TYPING`) so Framer Motion has same-unit endpoints, then animate `bottom` from that value to `-12px` (the divider's bottom sits just past the box bottom). The box's `overflow-hidden` clips it.
- **Ghost text** — a new `<motion.div>` rendered only while `sentText !== ""` and `phase === "answer"`, styled to match the textarea exactly (same `left: 32px`, `right: 32px`, `font-size`, `line-height`, `color`, `padding`, `text-align`, and `white-space: pre-wrap` so line breaks in `sentText` render the same way the textarea drew them). Its content is `sentText`. Its `top` animates from the textarea's resting top in typing mode (`OPEN_BOX_HEIGHT_TYPING * 0.75`) to `OPEN_BOX_HEIGHT_TYPING` (one box-quarter further down — same delta as the divider). The box clips it.

The 100ms head-start on the slide (relative to the fade) is enough lead time for the old buttons to be visually clear before the descending text reaches their row. There's no element collision at any frame.

The live `<motion.textarea>` is hidden during `phase === "answer"` (e.g., `opacity: 0` + `pointer-events: none`, or conditionally unmounted). It's not visible during or after the slide; the ghost is doing the painting.

### Beat C — new crew fades in (500–700ms, ease-out)

Three new circle buttons fade `opacity: 0 → 1`. No translation (a translate-in would compete visually with the slide that's just landing). All use the existing `G.commandBar.buttonSizePx` and `G.commandBar.buttonGlyphSizePx` so they read as the same family as the originals.

Positioning along the bottom row:
- `?` (help) — `left: G.commandBar.insetPx`, `bottom: G.commandBar.buttonBottomPx`
- `+` (new message) — `left: 50%`, `transform: translateX(-50%)`, `bottom: G.commandBar.buttonBottomPx`
- `x` (close) — `right: G.commandBar.insetPx`, `bottom: G.commandBar.buttonBottomPx`

Border, stroke color, hover color all identical to the existing buttons.

### Timeline summary

```
ms       0   100   150   500   700
old      ▓▓▓▓▓▓▓▓▓▓▓▒▒
slide        ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
new                       ▒▒▓▓▓▓▓▓▓▓
```

## Layout — answer phase

The box itself is **unchanged in shape**:
- Height stays at `OPEN_BOX_HEIGHT_TYPING` (no resize jolt — it was already this tall in typing mode)
- `isOpen` stays `true`
- Border, radius, position unchanged
- Interior is empty above the new button row (no textarea, no streaming-response placeholder — that's a future beat)

The wordmark, the chip rail (hidden), and the scroll hint (faded out) all keep their open-state values. The φ-line overlay stays faded out.

## Button-trio behaviors

- **`?` (help)** — `aria-label="Help"`, hover lightens stroke. Click handler is a stub (no-op) for this iteration. Same hover treatment as the existing reveal-help.
- **`+` (new message)** — `aria-label="New message"`. Click → `setPhase("composing")`, `setSentText("")`, then focus the textarea (deferred via `setTimeout(..., 100)` like the existing focus pattern after the morph). Returns the box to the composer state visually and behaviorally.
- **`x` (close)** — `aria-label="Close"`. Click → `setIsOpen(false)`, `setPhase("composing")`, `setSentText("")`. Same close path as the existing X.

The `+` does **not** play the inverse of the send animation (divider sliding back up). It's a clean state swap: the answer-box buttons fade out, the composer buttons + divider + textarea fade/return into place. Reverse choreography is out of scope for this iteration.

## Edge cases

- **Send with empty text** — guarded at the handler: if `composerText.trim() === ""`, do nothing. The center send circle is only visible in `typingMode` (which requires non-empty text), but keep the guard.
- **Escape during animation** — Escape closes the box and resets phase to `composing`. If pressed mid-animation, the slide is interrupted and the close morph plays from current state (Framer handles the interpolation). `sentText` resets.
- **Click outside during animation** — same as Escape.
- **Click on the box during `answer` phase** — does nothing. The box-click `onClick` is gated on `!isOpen`, and `isOpen` remains true.
- **Keyboard Enter to send** — out of scope for this iteration. Send is click-only.
- **`prefers-reduced-motion`** — for this iteration, the animation still runs at 700ms. A reduced-motion variant (instant phase swap, no slide) is a follow-up.

## Files affected

- `src/app/shapes/page.tsx` — add `phase`, `sentText` state; add `handleSend`; gate old button clusters / textarea / center send on `phase === "composing"`; add ghost text element; add new button trio gated on `phase === "answer"`; wire reset paths on Escape, click-outside, `x`, `+`.

No changes to:
- `src/lib/constants/hero-geometry.ts` — no new geometry tokens; reuse existing `commandBar.insetPx`, `commandBar.buttonBottomPx`, `commandBar.buttonSizePx`, `commandBar.buttonGlyphSizePx`.
- Any production component (CommandBar, HeroSection). Iteration stays in `/shapes` per the standing flow; values promote later.
- `src/styles/globals.css` — uses existing tokens.

## Out of scope

- What fills the answer box after the slide (user message rendering, streaming AI response, message history).
- Reverse animation for `+` (closing the answer back to composer).
- `prefers-reduced-motion` reduced variant.
- Production CommandBar promotion.
- Streaming integration with Vercel AI SDK.

## Acceptance

- Click the center send button with text in the composer → 700ms animation plays as specified.
- After the animation: divider gone, text gone, three new buttons (`?`, `+`, `x`) sit along the bottom row.
- Pressing `+` returns to the composer state with empty text and focus restored.
- Pressing `x` (or Escape, or clicking outside) closes the box and resets phase.
- No visible jump at any frame; no element overlaps another mid-animation.
- Box dimensions, wordmark position, chip rail visibility unchanged across the transition.
