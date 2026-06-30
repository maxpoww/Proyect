# /shapes Send Animation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a 700ms send animation on the `/shapes` wireframe so clicking the center send circle slides the divider + typed text down and out the box, fades the input-mode buttons (paperclip, send, X) out, and fades in an "answer-box" trio (`?`, `+`, `x`). The interior of the box ends empty — answer-box content is a future beat.

**Architecture:** Single-file change in `src/app/shapes/page.tsx`. A new `phase` state ("composing" | "answer") drives Framer Motion targets on the existing divider, textarea, button clusters, and chip rail; a new "ghost text" element holds a snapshot of the just-sent message so it can paint while the live `composerText` is cleared. No new files, no production-component changes, no new geometry tokens. Iteration stays in `/shapes` per the standing chat-layout-in-shapes-only flow.

**Tech Stack:** Next.js 15 + React 19, TypeScript strict, Framer Motion (component-level state per the existing animation-library boundary), Biome lint, Vitest (not used here — see verification note below). `pnpm` for installs.

**Verification model:** This plan is for visual iteration on a wireframe page. Vitest is configured with `environment: "node"` and no jsdom/RTL setup, so component-level animation tests would require new test scaffolding disproportionate to the work. Instead, each task ends with a *visual verification* in the live dev server plus `pnpm typecheck` and `pnpm lint`. Spec section `Acceptance` is the human verification checklist at the end of the plan.

**Working directory:** All commands run from `~/Projects/Proyect/Web/Proyect/`.

---

## File Structure

| File | Action | Responsibility |
|---|---|---|
| `src/app/shapes/page.tsx` | Modify | All work happens here. Add `phase`/`sentText` state, `handleSend`, gate existing elements on `phase`, add the ghost text element + new button trio, wire reset paths on Escape, pointerdown-outside, the new `x`, and the new `+`. |

No other files change. No new constants in `hero-geometry.ts` — all sizes reuse existing `G.commandBar.*` tokens.

---

## Constants used in this plan

These are existing values from `src/lib/constants/hero-geometry.ts` and from local consts at the top of `src/app/shapes/page.tsx` — referenced throughout so you can plug them in literally:

- `OPEN_BOX_HEIGHT_TYPING` — height of the box in typing mode (the height the box stays at during the send animation and after).
- `G.commandBar.insetPx` (= 26) — horizontal inset for bottom-row buttons.
- `G.commandBar.buttonBottomPx` (= 16) — vertical inset from box bottom for buttons.
- `G.commandBar.buttonSizePx` (= 26) — diameter for circle buttons.
- `G.commandBar.buttonGlyphSizePx` (= 14) — SVG glyph size.
- `MORPH` (= `{ duration: 0.7, ease: [0.25, 0.1, 0.25, 1] }`) — existing morph timing, reused for the slide.

---

## Task 1: Add `phase`, `sentText`, and `handleSend`

**Files:**
- Modify: `src/app/shapes/page.tsx` (state hooks block near the top of `ShapesPage`, around lines 155–175)

- [ ] **Step 1: Add the `Phase` type and the two new useState hooks**

Insert at the top of the `ShapesPage` component body, immediately after `const [isOpen, setIsOpen] = useState(false);`:

```tsx
type Phase = "composing" | "answer";
const [phase, setPhase] = useState<Phase>("composing");
const [sentText, setSentText] = useState("");
```

- [ ] **Step 2: Add `handleSend` near the other handlers (above `handlePillClick`, around line 417)**

```tsx
const handleSend = () => {
  if (composerText.trim() === "") return;
  setSentText(composerText);
  setComposerText("");
  setPhase("answer");
};
```

- [ ] **Step 3: Centralize the reset (used by Escape, click-outside, the new `x`, and a fresh `+`)**

Add immediately below `handleSend`:

```tsx
const resetToComposing = () => {
  setPhase("composing");
  setSentText("");
};

const closeBox = () => {
  setIsOpen(false);
  resetToComposing();
};
```

- [ ] **Step 4: Verify it compiles**

Run: `pnpm typecheck`
Expected: PASS (no usages of the new state yet, but the types resolve).

- [ ] **Step 5: Commit**

```bash
git add src/app/shapes/page.tsx
git commit -m "feat(shapes): add phase + sentText state and send handlers"
```

---

## Task 2: Derive `typingMode` and `boxIsTall` against `phase`

The existing `typingMode` variable currently flips the chip rail off, fades the center send in, and swaps send→X on the right cluster. During `phase === "answer"` we want most of those effects to stay (chip rail hidden, box tall) but the live buttons to fade out instead. We introduce a derivation that lets each consumer pick what it needs.

**Files:**
- Modify: `src/app/shapes/page.tsx` (around line 408–411, where `typingStarted` and `typingMode` are derived)

- [ ] **Step 1: Replace the existing `typingMode` derivation**

Find:
```tsx
const typingStarted = composerText.length > 0;
const typingMode = typingStarted && isOpen;
```

Replace with:
```tsx
const typingStarted = composerText.length > 0;
const isAnswer = phase === "answer";
const isComposing = phase === "composing";
// Live input-mode visuals: faded chip rail, center send, X glyph on the right.
// Only true while the user is actively composing (not after a send).
const typingMode = typingStarted && isOpen && isComposing;
// Box stays at the tall typing-mode height once a send has fired so the
// answer state inherits the same silhouette — no resize jolt mid-animation.
const boxIsTall = typingStarted || isAnswer;
// Chip rail stays hidden in answer phase too.
const chipsHidden = typingMode || isAnswer;
```

- [ ] **Step 2: Use `boxIsTall` to drive box height**

Find the `motion.div` for the box `animate` block (around lines 555–562):
```tsx
animate={{
  top: isOpen ? OPEN.boxTop : CLOSED.boxTop,
  height: isOpen
    ? typingStarted
      ? OPEN_BOX_HEIGHT_TYPING
      : OPEN.boxHeight
    : CLOSED.boxHeight,
}}
```

Replace with:
```tsx
animate={{
  top: isOpen ? OPEN.boxTop : CLOSED.boxTop,
  height: isOpen
    ? boxIsTall
      ? OPEN_BOX_HEIGHT_TYPING
      : OPEN.boxHeight
    : CLOSED.boxHeight,
}}
```

- [ ] **Step 3: Use `chipsHidden` for the chip rail**

Find the chip rail `motion.div` `animate` block (around lines 899–905) — the `opacity: typingMode ? 0 : 1` line and the `pointerEvents: typingMode ? "none" : "auto"` style.

Replace `typingMode` with `chipsHidden` in both places:
```tsx
animate={{
  top: isOpen ? OPEN.chipTop : CLOSED.chipTop,
  left: `${isOpen ? OPEN.chipLeftPct : CLOSED_CHIP_LEFT_PCT}%`,
  width: `${isOpen ? OPEN.chipWidthPct : CLOSED_CHIP_WIDTH_PCT}%`,
  opacity: chipsHidden ? 0 : 1,
}}
transition={MORPH}
style={{ pointerEvents: chipsHidden ? "none" : "auto" }}
```

Also update the edge-glow `motion.span` top animation (around lines 590–595) which still uses `typingStarted` for height — that one stays unchanged, but verify it's still `typingStarted` (NOT `typingMode`) so the glow tracks box height correctly during answer phase.

- [ ] **Step 4: Verify it compiles and visually nothing changed yet**

Run: `pnpm typecheck`
Expected: PASS.

Open `http://localhost:3000/shapes` in a browser. Click the box, type some text, watch box behavior. Expected: identical to before — the new derivations are inert until `phase` flips.

- [ ] **Step 5: Commit**

```bash
git add src/app/shapes/page.tsx
git commit -m "refactor(shapes): derive box-tall / chips-hidden from phase"
```

---

## Task 3: Wire the center send circle to `handleSend` and gate it on composing phase

**Files:**
- Modify: `src/app/shapes/page.tsx` (center send `motion.span` block, around lines 862–891)

- [ ] **Step 1: Add an `onClick` on the center send circle that calls `handleSend`**

The existing `<motion.span>` for the center send is `aria-hidden="true"` and has no click handler — it's a visual placeholder. Convert it into an interactive button (the right-corner X retains its own close handler).

Find:
```tsx
<motion.span
  aria-hidden="true"
  className="absolute left-1/2 flex items-center justify-center rounded-full border border-white/60 text-white/60"
  initial={{ x: "-50%", scale: 0, opacity: 0 }}
  animate={{
    x: "-50%",
    scale: typingMode ? 1 : 0,
    opacity: typingMode ? 1 : 0,
  }}
  transition={MORPH}
  style={{
    bottom: `${G.commandBar.buttonBottomPx}px`,
    width: `${CENTER_SEND_SIZE_PX}px`,
    height: `${CENTER_SEND_SIZE_PX}px`,
  }}
>
```

Replace with:
```tsx
<motion.button
  type="button"
  aria-label="Send"
  onClick={(e) => {
    e.stopPropagation();
    handleSend();
  }}
  className="absolute left-1/2 flex cursor-pointer items-center justify-center rounded-full border border-white/60 bg-transparent text-white/60 hover:text-white/90"
  initial={{ x: "-50%", scale: 0, opacity: 0 }}
  animate={{
    x: "-50%",
    scale: typingMode ? 1 : 0,
    opacity: typingMode ? 1 : 0,
  }}
  transition={MORPH}
  style={{
    bottom: `${G.commandBar.buttonBottomPx}px`,
    width: `${CENTER_SEND_SIZE_PX}px`,
    height: `${CENTER_SEND_SIZE_PX}px`,
    pointerEvents: typingMode ? "auto" : "none",
  }}
>
```

And the closing tag changes from `</motion.span>` to `</motion.button>`.

The `pointerEvents` gate ensures the invisible-scaled-out button isn't a click target.

- [ ] **Step 2: Verify**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

Visual check at `http://localhost:3000/shapes`: open the box, type, the center send circle appears as before. **Click it.** Expected: nothing visibly changes yet because the elements aren't gated on `phase` yet — but `phase` and `sentText` are now set (you can verify with React DevTools, or trust that the next tasks will surface it).

- [ ] **Step 3: Commit**

```bash
git add src/app/shapes/page.tsx
git commit -m "feat(shapes): wire center send circle to handleSend"
```

---

## Task 4: Slide the divider out

**Files:**
- Modify: `src/app/shapes/page.tsx` (divider `motion.span`, around lines 569–576)

- [ ] **Step 1: Animate the divider's `bottom` value from its current 25%-of-box position down to `-12px`**

Find:
```tsx
<motion.span
  aria-hidden="true"
  className="pointer-events-none absolute inset-x-0 border-t border-solid border-(--color-ink-faint)"
  initial={false}
  animate={{ opacity: isOpen ? 1 : 0 }}
  transition={MORPH}
  style={{ bottom: "25%" }}
/>
```

Replace with:
```tsx
<motion.span
  aria-hidden="true"
  className="pointer-events-none absolute inset-x-0 border-t border-solid border-(--color-ink-faint)"
  initial={false}
  animate={{
    opacity: isOpen ? 1 : 0,
    bottom: isAnswer ? -12 : 0.25 * OPEN_BOX_HEIGHT_TYPING,
  }}
  transition={{
    opacity: MORPH,
    bottom: { duration: 0.6, ease: [0.25, 0.1, 0.25, 1], delay: 0.1 },
  }}
/>
```

Notes for the engineer:
- The 100ms `delay` on `bottom` is the lead time so the old buttons (Task 6) can fade out first.
- The `0.25 * OPEN_BOX_HEIGHT_TYPING` literal replaces the old `"25%"` so Framer interpolates between two px values (mixing `%` and `px` endpoints in Framer Motion is unreliable).
- The box has `overflow: hidden` so the divider clips cleanly at `-12px`.

- [ ] **Step 2: Verify**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

Visual at `http://localhost:3000/shapes`:
1. Click the box, type "hello world"
2. Click the center send circle
3. Expected: the horizontal divider line slides down and disappears below the bottom edge of the box. Everything else still looks like before (text still there, buttons still there) — those are wired in later tasks.

- [ ] **Step 3: Commit**

```bash
git add src/app/shapes/page.tsx
git commit -m "feat(shapes): slide divider out on send"
```

---

## Task 5: Add the ghost text + hide the live textarea during answer phase

**Files:**
- Modify: `src/app/shapes/page.tsx` (textarea block around lines 625–672, and add a sibling ghost element)

- [ ] **Step 1: Hide the live textarea during answer phase**

Find the `<motion.textarea>` `animate` block (around lines 650–665):
```tsx
animate={{
  top: !isOpen
    ? 0
    : typingStarted
      ? OPEN_BOX_HEIGHT_TYPING * 0.75
      : OPEN_BOX_HEIGHT * 0.75,
  bottom: G.commandBar.buttonBottomPx + G.commandBar.buttonSizePx + 8,
  paddingTop: !isOpen ? G.commandBar.insetPx : G.commandBar.insetPx - 6,
}}
```

Add an `opacity` and a `pointer-events` gate. Replace with:
```tsx
animate={{
  top: !isOpen
    ? 0
    : typingStarted || isAnswer
      ? OPEN_BOX_HEIGHT_TYPING * 0.75
      : OPEN_BOX_HEIGHT * 0.75,
  bottom: G.commandBar.buttonBottomPx + G.commandBar.buttonSizePx + 8,
  paddingTop: !isOpen ? G.commandBar.insetPx : G.commandBar.insetPx - 6,
  opacity: isAnswer ? 0 : 1,
}}
```

And add `pointerEvents: isAnswer ? "none" : "auto"` to its `style` object:
```tsx
style={{
  left: `32px`,
  right: `32px`,
  fontSize: `${G.commandBar.textSizePx}px`,
  pointerEvents: isAnswer ? "none" : "auto",
}}
```

The transition stays `MORPH` so the opacity fade rides the same 700ms.

- [ ] **Step 2: Add the ghost text element**

Immediately AFTER the closing `</motion.textarea>` tag, insert this new `motion.div`:

```tsx
{/* Ghost text — a read-only paint of the just-sent message that
 * slides down with the divider during the send animation. Matches the
 * textarea's typography exactly so the user can't tell the live
 * textarea has already been cleared. Only rendered in answer phase
 * (or while sentText is non-empty so the slide can paint). */}
{sentText !== "" ? (
  <motion.div
    aria-hidden="true"
    className="pointer-events-none absolute whitespace-pre-wrap leading-snug text-left text-white/85"
    initial={false}
    animate={{
      top: isAnswer
        ? OPEN_BOX_HEIGHT_TYPING + 12
        : OPEN_BOX_HEIGHT_TYPING * 0.75,
    }}
    transition={{ duration: 0.6, ease: [0.25, 0.1, 0.25, 1], delay: 0.1 }}
    style={{
      left: `32px`,
      right: `32px`,
      fontSize: `${G.commandBar.textSizePx}px`,
      paddingTop: `${G.commandBar.insetPx - 6}px`,
    }}
  >
    {sentText}
  </motion.div>
) : null}
```

Notes:
- `whitespace-pre-wrap` (Tailwind `whitespace-pre-wrap`) so newlines in `sentText` render the same as in the textarea.
- Same `top` start position as the textarea's typing-mode resting position.
- End position: `OPEN_BOX_HEIGHT_TYPING + 12` (12px below the box bottom — the box clips it via `overflow: hidden`).
- Same `delay: 0.1` and `duration: 0.6` as the divider — they slide as a locked pair.

- [ ] **Step 3: Verify**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

Visual at `http://localhost:3000/shapes`:
1. Click the box, type "hello world"
2. Click the center send circle
3. Expected: text slides down and out of the box right alongside the divider line. The live textarea fades out simultaneously — but you might still see the OLD buttons (paperclip/X/send) hanging around. That's Task 6.

- [ ] **Step 4: Commit**

```bash
git add src/app/shapes/page.tsx
git commit -m "feat(shapes): add ghost text that slides out with the divider"
```

---

## Task 6: Fade out the old buttons (paperclip cluster, X cluster, center send) when phase flips

The center send already gates on `typingMode` which now flips false in answer phase — so it fades out automatically. The two side clusters do NOT yet. Wrap each cluster in a `motion.div` opacity gate.

**Files:**
- Modify: `src/app/shapes/page.tsx` (attach wrapper around line 679–741, trash wrapper around line 753–856)

- [ ] **Step 1: Convert the attach wrapper to a `motion.div` with phase-driven opacity**

Find the `<div ref={attachWrapperRef} className="absolute" ...>` at line ~679.

Change the tag to `<motion.div>` and add the animate prop. The new opening tag:

```tsx
<motion.div
  ref={attachWrapperRef}
  className="absolute"
  initial={false}
  animate={{ opacity: isAnswer ? 0 : 1 }}
  transition={{ duration: 0.15, ease: "easeOut" }}
  style={{
    bottom: `${G.commandBar.buttonBottomPx}px`,
    left: `${G.commandBar.insetPx}px`,
    width: `${G.commandBar.buttonSizePx * 2 + 8}px`,
    height: `${G.commandBar.buttonSizePx}px`,
    pointerEvents: isAnswer ? "none" : "auto",
  }}
>
```

Closing tag becomes `</motion.div>`.

- [ ] **Step 2: Convert the trash wrapper to a `motion.div` with phase-driven opacity**

Find the `<div ref={trashWrapperRef} className="absolute" ...>` at line ~753.

Same change. New opening tag:

```tsx
<motion.div
  ref={trashWrapperRef}
  className="absolute"
  initial={false}
  animate={{ opacity: isAnswer ? 0 : 1 }}
  transition={{ duration: 0.15, ease: "easeOut" }}
  style={{
    bottom: `${G.commandBar.buttonBottomPx}px`,
    right: `${G.commandBar.insetPx}px`,
    width: `${G.commandBar.buttonSizePx * 2 + 8}px`,
    height: `${G.commandBar.buttonSizePx}px`,
    pointerEvents: isAnswer ? "none" : "auto",
  }}
>
```

Closing tag becomes `</motion.div>`.

- [ ] **Step 3: Tighten the center send fade timing to match (override the MORPH duration on opacity/scale)**

Find the center send `motion.button` (modified in Task 3, around lines 862–891) and change its `transition` prop from `transition={MORPH}` to:

```tsx
transition={
  isComposing
    ? MORPH
    : { duration: 0.15, ease: "easeOut" }
}
```

This keeps the send appearing with the same 700ms feel when typing starts, but exits in 150ms when the phase flips — matching the side clusters.

- [ ] **Step 4: Verify**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

Visual at `http://localhost:3000/shapes`:
1. Click box, type, click send
2. Expected:
   - Old buttons (paperclip/help cluster, X/trash cluster, center send) fade out in the first 150ms
   - Divider + ghost text slide out starting at 100ms, completing at 700ms
   - Box interior ends EMPTY — no buttons, no text, no divider
3. After the animation, the box just sits there empty. That's correct — new buttons arrive in Task 7.

- [ ] **Step 5: Commit**

```bash
git add src/app/shapes/page.tsx
git commit -m "feat(shapes): fade out input-mode buttons on send"
```

---

## Task 7: Add the answer-phase button trio (`?`, `+`, `x`) and fade in

**Files:**
- Modify: `src/app/shapes/page.tsx` — add a new sibling block inside the box `motion.div`, ideally placed immediately before the closing `</motion.div>` of the box (after the center send button, around line 891).

- [ ] **Step 1: Insert the new trio**

After the center send `</motion.button>` and before the closing `</motion.div>` of the box, insert:

```tsx
{/* Answer-phase button trio — fades in once the divider + text have slid
 * out. Three evenly-spaced circles along the bottom row:
 *   · ? (help, left)       — stub, no-op for this iteration
 *   · + (new message, center) — returns to composing phase, focuses textarea
 *   · x (close, right)     — closes the box and resets phase
 * All three share the same circle size + glyph stroke as the composing-
 * phase buttons so they read as the same family. */}
<motion.div
  className="pointer-events-none absolute inset-x-0"
  initial={false}
  animate={{ opacity: isAnswer ? 1 : 0 }}
  transition={{ duration: 0.2, ease: "easeOut", delay: isAnswer ? 0.5 : 0 }}
  style={{
    bottom: `${G.commandBar.buttonBottomPx}px`,
    height: `${G.commandBar.buttonSizePx}px`,
    pointerEvents: isAnswer ? "auto" : "none",
  }}
>
  {/* ? — help */}
  <button
    type="button"
    aria-label="Help"
    onClick={(e) => e.stopPropagation()}
    className="absolute flex cursor-pointer items-center justify-center rounded-full border border-white/40 bg-transparent text-white/40 hover:text-white/70"
    style={{
      left: `${G.commandBar.insetPx}px`,
      top: 0,
      width: `${G.commandBar.buttonSizePx}px`,
      height: `${G.commandBar.buttonSizePx}px`,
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
      <path d="M5.5 6a2.5 2.5 0 015 0c0 1.5-2.5 1.8-2.5 3.5M8 12h.01" />
    </svg>
  </button>

  {/* + — new message */}
  <button
    type="button"
    aria-label="New message"
    onClick={(e) => {
      e.stopPropagation();
      resetToComposing();
      window.setTimeout(() => {
        const el = composerRef.current;
        if (!el) return;
        el.focus();
      }, 100);
    }}
    className="absolute left-1/2 flex -translate-x-1/2 cursor-pointer items-center justify-center rounded-full border border-white/40 bg-transparent text-white/40 hover:text-white/70"
    style={{
      top: 0,
      width: `${G.commandBar.buttonSizePx}px`,
      height: `${G.commandBar.buttonSizePx}px`,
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
      <path d="M8 3v10M3 8h10" />
    </svg>
  </button>

  {/* x — close */}
  <button
    type="button"
    aria-label="Close"
    onClick={(e) => {
      e.stopPropagation();
      closeBox();
    }}
    className="absolute flex cursor-pointer items-center justify-center rounded-full border border-white/40 bg-transparent text-white/40 hover:text-white/70"
    style={{
      right: `${G.commandBar.insetPx}px`,
      top: 0,
      width: `${G.commandBar.buttonSizePx}px`,
      height: `${G.commandBar.buttonSizePx}px`,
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
      <path d="M3 3l10 10M3 13L13 3" />
    </svg>
  </button>
</motion.div>
```

Notes:
- The wrapper is `pointer-events: none` until `isAnswer` is true so the invisible-at-opacity-0 buttons aren't click targets during the slide.
- The 500ms delay on the fade-in starts the appearance right as the slide finishes.
- The `+`'s `onClick` calls `resetToComposing()` then focuses the textarea (matches the existing focus-after-state-change pattern at lines 425–431).
- The `x` calls the new `closeBox()` helper from Task 1.

- [ ] **Step 2: Verify**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

Visual at `http://localhost:3000/shapes`:
1. Click box, type, click send
2. Expected sequence:
   - 0–150ms: paperclip/help/X/trash/center-send fade out
   - 100–700ms: divider + text slide down and out
   - 500–700ms: the new `?`, `+`, `x` trio fades in along the bottom row
3. Click `+` → box returns to typing mode with empty textarea, cursor in textarea
4. Click `x` (without clicking `+` first) → box closes and resets

- [ ] **Step 3: Commit**

```bash
git add src/app/shapes/page.tsx
git commit -m "feat(shapes): add answer-phase button trio with fade-in"
```

---

## Task 8: Reset paths — Escape and pointerdown-outside reset phase

The Escape and pointerdown-outside handlers currently call `setIsOpen(false)` only. After this work, they must also clear `phase` + `sentText` so re-opening the box starts in composing mode.

**Files:**
- Modify: `src/app/shapes/page.tsx` (around lines 377–391)

- [ ] **Step 1: Update the Escape + pointerdown-outside effect**

Find the effect (around lines 377–391):
```tsx
useEffect(() => {
  if (!isOpen) return;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") setIsOpen(false);
  };
  const onPointerDown = (e: PointerEvent) => {
    if (!compositionRef.current?.contains(e.target as Node)) setIsOpen(false);
  };
  ...
}, [isOpen]);
```

Replace both `setIsOpen(false)` calls with `closeBox()`:

```tsx
useEffect(() => {
  if (!isOpen) return;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") closeBox();
  };
  const onPointerDown = (e: PointerEvent) => {
    if (!compositionRef.current?.contains(e.target as Node)) closeBox();
  };
  document.addEventListener("keydown", onKey);
  document.addEventListener("pointerdown", onPointerDown);
  return () => {
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("pointerdown", onPointerDown);
  };
}, [isOpen]);
```

Because `closeBox` is recreated every render and the effect closes over a stale reference, two safe options:
- (a) Keep `closeBox` as defined in Task 1 and add an `eslint-disable-next-line react-hooks/exhaustive-deps` if Biome flags it. Cleanest in practice because `closeBox` only calls setters — its identity drift is harmless inside the effect.
- (b) Define `closeBox` with `useCallback` and add it to the dep array.

Use (a) — simpler. If Biome flags it, add the disable comment above the `}, [isOpen]);` line.

- [ ] **Step 2: Verify**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

Visual at `http://localhost:3000/shapes`:
1. Click box, type, click send → enter answer phase
2. Press Escape → box closes
3. Click box again → opens in composing mode (empty textarea, original buttons, divider visible). PASS.
4. Repeat with click-outside instead of Escape. PASS.

- [ ] **Step 3: Commit**

```bash
git add src/app/shapes/page.tsx
git commit -m "feat(shapes): reset phase on Escape and click-outside"
```

---

## Task 9: End-to-end visual verification

This task has no code change — it walks through the acceptance checklist from the spec against the running dev server.

- [ ] **Step 1: Ensure dev server is up**

Run: `pnpm dev` (or confirm an existing background server is serving `localhost:3000`).

- [ ] **Step 2: Walk the acceptance checklist**

At `http://localhost:3000/shapes`, verify each of the following from the spec:

1. **Trigger** — Click the box, type "hello there", click the center send circle. The 700ms animation plays.
2. **End state** — After the animation completes:
   - Divider is gone
   - "hello there" text is gone
   - Three new buttons are visible along the bottom row: `?` (left), `+` (center), `x` (right)
3. **`+` returns to composer** — Click `+`. The new trio fades out, the box returns to its composing state with an empty textarea, cursor in the textarea (you can type immediately).
4. **`x` closes** — From the answer phase, click `x`. The box closes and resets to its initial closed state.
5. **Escape and click-outside reset phase** — From the answer phase, press Escape (or click outside the composition). The box closes; re-opening it shows the composing state.
6. **No mid-animation jumps** — Run the animation a couple of times watching for any visual stutter, layout shift, or element overlap. The slide should feel continuous and the buttons should swap cleanly.
7. **Box dimensions unchanged** — The box stays at `OPEN_BOX_HEIGHT_TYPING` throughout the send animation and in the answer phase. The wordmark and chip rail positions don't move.

- [ ] **Step 3: Cross-viewport check**

Resize the browser between narrow (≤800px) and wide (>800px) and rerun the send animation in each. Expected: the animation behaves the same in both viewports (the `WIDE_BREAKPOINT_PX` switch only affects the open-morph positions, not the send slide).

- [ ] **Step 4: Edge cases**

1. Open the box with no text typed → the center send circle never appears (existing behavior, should still hold). Clicking inside the box without typing doesn't fire `handleSend`.
2. Type, then trigger Escape mid-animation: the box should close and the animation interrupts cleanly (Framer's interpolation handles this; no error in the console).

- [ ] **Step 5: Final lint + typecheck**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 6: Final commit (if any tweaks were needed during verification)**

```bash
git status   # if clean, skip
git add src/app/shapes/page.tsx
git commit -m "fix(shapes): verification tweaks"
```

---

## Self-Review Notes

This plan was self-reviewed against the spec at `docs/superpowers/specs/2026-06-03-shapes-send-animation-design.md`. Coverage map:

| Spec section | Covered by |
|---|---|
| State (phase, sentText, handleSend, resets) | Task 1, Task 8 |
| Beat A (old crew fades 0–150ms) | Task 6 |
| Beat B (slide 100–700ms) | Task 4 (divider), Task 5 (ghost text) |
| Beat C (new crew fades 500–700ms) | Task 7 |
| Layout — answer phase (height, isOpen, interior) | Task 2 (height), Task 5 (textarea hidden) |
| Button-trio behaviors (`?`, `+`, `x`) | Task 7 |
| Edge cases (empty send guard, Escape, click-outside) | Task 1 (guard), Task 8 (resets) |
| Files affected — only `src/app/shapes/page.tsx` | File structure table |
| Out of scope items | Not implemented — spec was explicit and tasks honor scope |

No placeholders, every code step shows the change, file:line ranges are approximate (the file is ~990 lines and may have shifted by a few lines after refactors — engineer should grep for the anchor strings).
