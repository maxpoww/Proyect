# Port `/shapes` Answer-Phase Send Animation to Production CommandBar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Promote today's 22-commit `/shapes` "send → answer phase" iteration into the production `CommandBar` + `HeroSection` so clicking the send button (or Enter handling later) drives the same choreography on the landing page.

**Architecture:** Phase + sent-message state lifts to `HeroSection` (mirroring how it already owns `composerText`, paste/Esc/click-outside cleanup, pill/logo handlers). `CommandBar` gains four new props (`phase`, `sentText`, `sentScrollTop`, `onNewMessage`) plus the visual layer: ghost-text element, slide-down divider, textarea fade, glyph cross-fades, two-button center (send + "+"). Drag/drop in `CommandBar` learns the answer-phase branch (replace-with-text). No new files; no new dependencies.

**Tech Stack:** React 19, Framer Motion 12, Tailwind 4 (CSS-first), `HERO_GEOMETRY` constants from `src/lib/constants/hero-geometry.ts`.

**Conventions inherited from `/shapes` (verbatim, do not re-pick):**
- `MORPH = { duration: 0.7, ease: [0.25, 0.1, 0.25, 1] }`
- Slide pair (divider + ghost + center send down): `{ duration: 0.6, delay: 0.1, ease: [0.25, 0.1, 0.25, 1] }`
- Glyph cross-fade: `GLYPH_FADE_DURATION = 0.15`, `GLYPH_FADE_AFTER_SLIDE_DELAY = 0.7`
- `+` button rise: `{ duration: 0.4, delay: 1.2, ease: [0.25, 0.1, 0.25, 1] }`
- `+` button return: `{ duration: 0 }` (snap, never slide back up — the visible send takes over)
- `CENTER_SEND_SIZE_PX = 34`, `CENTER_SEND_GLYPH_PX = 18`
- Send-button down-bottom target: `-(CENTER_SEND_SIZE_PX + 12)` (sits just below box)
- Divider rest while open: `bottom: 0.25 * boxHeight`; divider down target: `bottom: -12`
- Ghost-text down target: `y: 0.25 * boxHeight + 12`

**Source of truth:** `src/app/shapes/page.tsx` at commit `5cc75fa` (HEAD as of 2026-06-03). When in doubt about pixel values or timing, read that file. Visual parity with `/shapes` is the acceptance bar.

**Out of scope:**
- Real message history / API call (this is animation choreography only — `onSend` still has no backend wired)
- Replacing the existing right-corner X with the cross-fade pair in the **resting** (non-typing) state; the resting send-arrow stays as today
- Changing `hero-geometry.ts` values
- Editing `/shapes` (the iteration page stays as the source of truth — don't touch it)

---

## Files Map

**Modify only:**
- `src/components/sections/HeroSection.tsx` — add phase + sent state, handlers, prop wiring, extend chip-rail unmount gate and paste handler to know about answer phase.
- `src/components/ui/CommandBar.tsx` — add 4 new props, implement the answer-phase visuals and drop-replace branch.

**Do NOT modify:**
- `src/app/shapes/page.tsx` (iteration source of truth)
- `src/lib/constants/hero-geometry.ts` (no dimension changes)
- Any other consumer of `CommandBar` (check via `find src -name "*.tsx" | xargs grep -l CommandBar` — HeroSection is the only one besides shapes; if a new consumer appears, all new props have defaults so it stays compatible)

---

## Pre-flight

- [ ] **Step P1: Confirm clean working tree**

Run: `git -C /home/max/Projects/Proyect/Web/Proyect status`
Expected: Only `docs/` (this plan) untracked; no other modifications.

- [ ] **Step P2: Open `/shapes` in a browser as the visual reference**

Run: `pnpm -C /home/max/Projects/Proyect/Web/Proyect dev` (in background)
Open: `http://localhost:3000/shapes` (the iteration page).
Click the closed CommandBar to open it, type "hello world\nsecond line", click the center send arrow. Confirm you see: divider + ghost text + send button slide down past the bottom edge; left paperclip cross-fades to "?"; right X cross-fade rhythm; "+" rises into the send position ~1.2s later. Press Esc to close, press Esc again to reset. This is the spec — every later step must match it.

- [ ] **Step P3: Read both files in full before editing**

Read `src/app/shapes/page.tsx` (1265 lines — the spec).
Read `src/components/ui/CommandBar.tsx` (653 lines — the port target).
Read `src/components/sections/HeroSection.tsx` (616 lines — the parent).

---

## Task 1: Lift phase + sentText state into `HeroSection`

**Files:**
- Modify: `src/components/sections/HeroSection.tsx`

State + helpers only; no visual change yet (CommandBar ignores the new props until Task 2). This step compiles + lints + runs but does nothing user-visible.

- [ ] **Step 1.1: Add Phase type and state at the top of `HeroSection`**

Find the block (around line 147):

```tsx
const [isOpen, setIsOpen] = useState(false);
// Composer text lives here so pills, university logos, and outside-paste
// targets can all drive the same composer. Persists across open/close;
// the closed CommandBar shows it as a read-only scrollable preview.
const [composerText, setComposerText] = useState("");
const composerTyping = composerText.length > 0;
```

Insert immediately after `const [composerText, setComposerText] = useState("");`:

```tsx
type Phase = "composing" | "answer";
const [phase, setPhase] = useState<Phase>("composing");
const [sentText, setSentText] = useState("");
// Snapshot of the textarea's scrollTop at the moment of send. The ghost
// translates its inner content up by this much so the visible portion of
// the message matches what was visible in the textarea — no jump-to-top
// when the textarea handoff happens.
const [sentScrollTop, setSentScrollTop] = useState(0);
const isAnswer = phase === "answer";
```

- [ ] **Step 1.2: Extend `composerTyping`-derived chip-rail gate to include answer**

Find (around line 152):

```tsx
const composerTyping = composerText.length > 0;
```

Add right below it:

```tsx
const chipsHidden = composerTyping || isAnswer;
```

Find every occurrence of `!composerTyping` inside the JSX of HeroSection (there is one `AnimatePresence` gate around `chip-rail` near line 497) and replace the gate expression `!composerTyping` with `!chipsHidden`. There should be exactly one match. Use Grep first to confirm:

Run: `grep -n "!composerTyping" src/components/sections/HeroSection.tsx`
Expected: one match around line 497.

Edit that line:
```tsx
{!composerTyping && (
```
becomes
```tsx
{!chipsHidden && (
```

- [ ] **Step 1.3: Add send / new-message / answer-replace handlers**

Find the existing `handleSelect` callback (around line 187). Insert *above* it (so they sit alongside other parent-owned handlers):

```tsx
// Send → snapshot scroll, freeze text into the ghost, blur (so the
// document paste handler can take over in answer phase), clear composer,
// flip phase. Box height stays tall (answer inherits the typing
// silhouette via `boxIsTall` inside CommandBar).
const handleSend = useCallback(() => {
  if (composerText.trim() === "") return;
  setSentScrollTop(composerRef.current?.scrollTop ?? 0);
  composerRef.current?.blur();
  setSentText(composerText);
  setComposerText("");
  setPhase("answer");
}, [composerText]);

// Reset back to composing without text — clears the ghost and re-focuses
// the live textarea so the user can keep typing. Used by the center "+"
// button and by the close path.
const resetToComposing = useCallback(() => {
  setPhase("composing");
  setSentText("");
  setSentScrollTop(0);
}, []);

// Drop / paste while in answer phase → start a new message with the
// dropped/pasted text. Same reset as `resetToComposing` plus a text set
// and refocus to caret-end.
const handleAnswerReplace = useCallback(
  (text: string) => {
    setSentText("");
    setSentScrollTop(0);
    setPhase("composing");
    setComposerText(text);
    focusComposerAtEnd();
  },
  [focusComposerAtEnd],
);

// + button (answer-phase reset) → clear + refocus.
const handleNewMessage = useCallback(() => {
  resetToComposing();
  focusComposerAtEnd();
}, [resetToComposing, focusComposerAtEnd]);
```

`composerRef` is already defined just below this block (around line 172). The forward reference works because `useCallback` captures by closure at call time, not at declaration — but to keep readability, MOVE these new handlers to sit AFTER the `composerRef` + `focusComposerAtEnd` block (so reading top-to-bottom is sequential). Place them between `focusComposerAtEnd` and `handleSelect`.

- [ ] **Step 1.4: Reset phase on existing close paths**

Find the Esc/click-outside effect (around line 214):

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

Replace both `setIsOpen(false)` calls so they ALSO clear the answer phase. Define a single close helper inside the effect to keep both branches consistent:

```tsx
useEffect(() => {
  if (!isOpen) return;
  const closeAll = () => {
    setIsOpen(false);
    setPhase("composing");
    setSentText("");
    setSentScrollTop(0);
  };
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
}, [isOpen]);
```

Also extend the CommandBar `onClose` prop wire-up (around line 545 today):

```tsx
onClose={() => setIsOpen(false)}
```

becomes:

```tsx
onClose={() => {
  setIsOpen(false);
  setPhase("composing");
  setSentText("");
  setSentScrollTop(0);
}}
```

Or, cleaner: extract `closeAll` to a `useCallback` at the top alongside the other handlers and use it in BOTH places.

Refactor — define above `handleSend`:

```tsx
const closeAll = useCallback(() => {
  setIsOpen(false);
  setPhase("composing");
  setSentText("");
  setSentScrollTop(0);
}, []);
```

Then the Esc/click-outside effect becomes:

```tsx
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
```

And the CommandBar JSX (around line 542):

```tsx
onClose={closeAll}
```

- [ ] **Step 1.5: Extend the paste handler to branch on phase**

Find the document-paste effect (around line 255):

```tsx
useEffect(() => {
  const handler = (e: ClipboardEvent) => {
    if (!compositionHoveredRef.current) return;
    if (isOpenRef.current) return;
    const active = document.activeElement;
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
    const text = e.clipboardData?.getData("text/plain") ?? "";
    if (!text) return;
    e.preventDefault();
    setComposerText((prev) => {
      const sep = prev.length === 0 || prev.endsWith(" ") ? "" : " ";
      return `${prev}${sep}${text}`;
    });
    setIsOpen(true);
    focusComposerAtEnd();
  };
  document.addEventListener("paste", handler);
  return () => document.removeEventListener("paste", handler);
}, [focusComposerAtEnd]);
```

Add a `phaseRef` mirror (so native listeners read the current phase without re-attaching):

Above the existing `isOpenRef` block (around line 251), add:

```tsx
const phaseRef = useRef(phase);
useEffect(() => {
  phaseRef.current = phase;
}, [phase]);
```

Then change the paste handler — in `answer` phase, paste fires regardless of hover/box-open, and replaces instead of appends:

```tsx
useEffect(() => {
  const handler = (e: ClipboardEvent) => {
    const isAnswerPhase = phaseRef.current === "answer";
    if (!isAnswerPhase) {
      if (!compositionHoveredRef.current) return;
      if (isOpenRef.current) return;
    }
    const active = document.activeElement;
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
    const text = e.clipboardData?.getData("text/plain") ?? "";
    if (!text) return;
    e.preventDefault();
    if (isAnswerPhase) {
      setSentText("");
      setSentScrollTop(0);
      setPhase("composing");
      setComposerText(text);
    } else {
      setComposerText((prev) => {
        const sep = prev.length === 0 || prev.endsWith(" ") ? "" : " ";
        return `${prev}${sep}${text}`;
      });
      setIsOpen(true);
    }
    focusComposerAtEnd();
  };
  document.addEventListener("paste", handler);
  return () => document.removeEventListener("paste", handler);
}, [focusComposerAtEnd]);
```

- [ ] **Step 1.6: Run typecheck + lint**

Run: `pnpm -C /home/max/Projects/Proyect/Web/Proyect typecheck`
Expected: PASS (CommandBar new props don't exist yet, so we haven't wired them — typecheck still passes because we haven't added any prop refs that would fail).

Run: `pnpm -C /home/max/Projects/Proyect/Web/Proyect lint`
Expected: PASS (biome) — may flag the unused `isAnswer`, `sentText`, `sentScrollTop`, `phaseRef`, `handleSend`, `handleAnswerReplace`, `handleNewMessage`, `resetToComposing` since none are passed to CommandBar yet. That's expected; Task 2 wires them.

If lint fails on unused: prefix the locals with `_` is the WRONG fix — Task 2 will use them. Add an inline biome-ignore comment ONLY if lint blocks commit:

```tsx
// biome-ignore lint/correctness/noUnusedVariables: wired to CommandBar in Task 2 of the answer-phase port
```

Prefer to just complete Task 2 immediately so the warning resolves naturally. Do not commit between Task 1 and Task 2.

- [ ] **Step 1.7: Hold the commit for after Task 2**

Do NOT commit yet — the state plumbing is meaningless until CommandBar uses it. Continue to Task 2.

---

## Task 2: Extend `CommandBar` props (no visuals yet)

**Files:**
- Modify: `src/components/ui/CommandBar.tsx`

Add the four new optional props, mirror them into derived state inside the component, and gate the existing chip-fade / typingMode behavior on phase. This step lands the type surface so HeroSection passes typecheck end-to-end and the next tasks can layer visuals on top.

- [ ] **Step 2.1: Add new props to the `CommandBarProps` interface**

Find (around line 8):

```tsx
interface CommandBarProps {
  ...
  composerRef?: React.RefObject<HTMLTextAreaElement | null>;
  className?: string;
}
```

Add directly above `composerRef`:

```tsx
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
```

- [ ] **Step 2.2: Destructure new props with defaults**

Find the function signature (around line 82):

```tsx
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
  composerRef: externalComposerRef,
  className,
}: CommandBarProps) {
```

Add the four new props with defaults:

```tsx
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
  composerRef: externalComposerRef,
  className,
}: CommandBarProps) {
```

- [ ] **Step 2.3: Derive phase-aware locals**

Find (around line 100):

```tsx
const typingStarted = composerText.length > 0;
// Typing-mode visuals (faded chips elsewhere, center send, X+Trash
// cluster expanded) only apply in the open box.
const typingMode = typingStarted && isOpen;
```

Replace with:

```tsx
const typingStarted = composerText.length > 0;
const isAnswer = phase === "answer";
const isComposing = phase === "composing";
// Typing-mode visuals (center send glyph, X-corner cluster expanded,
// hover-revealed Help/Trash) gate on composing — once a send fires, the
// answer phase owns the bottom strip's look.
const typingMode = typingStarted && isOpen && isComposing;
// Box stays tall once a send fires so the answer state inherits the
// typing silhouette — no height jolt mid-send.
const boxIsTall = typingStarted || isAnswer;
```

- [ ] **Step 2.4: Switch box height to use `boxIsTall`**

Find (around line 227):

```tsx
const targetHeight = isOpen
  ? typingStarted
    ? baseOpenHeight + typingExtraHeight
    : baseOpenHeight
  : G.heightPx;
```

Replace with:

```tsx
const targetHeight = isOpen
  ? boxIsTall
    ? baseOpenHeight + typingExtraHeight
    : baseOpenHeight
  : G.heightPx;
```

- [ ] **Step 2.5: Switch textarea + top-glow `top` calc to use `boxIsTall`**

Two motion calls reference `typingStarted` inside their `top` calc for divider-line alignment. They should both follow the tall silhouette during answer.

Find (around line 289 — top glow):

```tsx
top: !isOpen
  ? 0
  : typingStarted
    ? (baseOpenHeight + typingExtraHeight) * 0.75
    : baseOpenHeight * 0.75,
```

Replace `typingStarted` with `boxIsTall` (same expression).

Find (around line 355 — textarea):

```tsx
top: !isOpen
  ? 0
  : typingStarted
    ? (baseOpenHeight + typingExtraHeight) * 0.75
    : baseOpenHeight * 0.75,
```

Same replacement — `typingStarted` → `boxIsTall`.

Also tell the `data-lenis-prevent` attribute to keep blocking Lenis in answer (so wheel events still work over the open answer box):

Find (around line 247):

```tsx
data-lenis-prevent={isOpen || typingStarted || undefined}
```

`isOpen` already covers the answer case (you can't be in answer without `isOpen`), so leave this line as-is. Sanity-check by reading the line.

- [ ] **Step 2.6: Run typecheck end-to-end**

Run: `pnpm -C /home/max/Projects/Proyect/Web/Proyect typecheck`
Expected: PASS. (HeroSection's unused warnings should resolve once Task 3 passes the props — they're tolerated by `tsc --noEmit` either way.)

---

## Task 3: Wire `HeroSection` → `CommandBar` props

**Files:**
- Modify: `src/components/sections/HeroSection.tsx`

- [ ] **Step 3.1: Pass new props in the CommandBar JSX**

Find (around line 542):

```tsx
<CommandBar
  isOpen={isOpen}
  onToggle={isOpen ? undefined : () => setIsOpen(true)}
  onClose={closeAll}
  composerText={composerText}
  onComposerTextChange={setComposerText}
  composerRef={composerRef}
/>
```

Add the new props:

```tsx
<CommandBar
  isOpen={isOpen}
  onToggle={isOpen ? undefined : () => setIsOpen(true)}
  onClose={closeAll}
  onSend={handleSend}
  onNewMessage={handleNewMessage}
  phase={phase}
  sentText={sentText}
  sentScrollTop={sentScrollTop}
  composerText={composerText}
  onComposerTextChange={setComposerText}
  composerRef={composerRef}
/>
```

- [ ] **Step 3.2: Lint + typecheck**

Run: `pnpm -C /home/max/Projects/Proyect/Web/Proyect typecheck`
Expected: PASS.

Run: `pnpm -C /home/max/Projects/Proyect/Web/Proyect lint`
Expected: PASS. `handleAnswerReplace` is still unused (drag/drop port comes in Task 9) — if biome flags it, add the inline ignore comment OR keep it as a function with a TODO comment for Task 9. Cleanest: add an `// eslint-disable` or `biome-ignore` only as a last resort. Prefer to define `handleAnswerReplace` later (delete it from Task 1.3 and reintroduce it in Task 9). Adjust Task 1.3 if you're executing this plan inline — but if you've already typed it, just leave the biome-ignore in for now.

- [ ] **Step 3.3: Browser smoke test (no visual change yet expected)**

Open `http://localhost:3000/`. The hero should still look the same — typing into the box still works, X closes, no answer-phase visuals exist yet. Verify nothing regressed.

---

## Task 4: Implement the divider slide in `CommandBar`

**Files:**
- Modify: `src/components/ui/CommandBar.tsx`

- [ ] **Step 4.1: Animate the divider's `bottom` based on `isAnswer`**

Find (around line 271):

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
    // While open: rest at 25% from box bottom (above the buttons line).
    // On send: slide DOWN past the buttons line and out through the
    // box bottom. The slide is the divider's part of the locked
    // text+divider+center-send triple.
    bottom: isAnswer
      ? -12
      : 0.25 * (baseOpenHeight + typingExtraHeight),
  }}
  transition={{
    opacity: MORPH,
    bottom: { duration: 0.6, ease: [0.25, 0.1, 0.25, 1], delay: 0.1 },
  }}
  style={{}}
/>
```

Note: the `style={{ bottom: "25%" }}` is dropped because the divider now drives `bottom` via `animate`. Also note we hard-code the tall-box height in the rest target (`0.25 * (baseOpenHeight + typingExtraHeight)`) — once a send has fired, `boxIsTall` is true and the box is at the tall height anyway, so this matches the actual box at the moment the divider needs to be at the 25% line.

Caveat: for the non-typing OPEN-but-empty state, the divider's rest is also `0.25 * (baseOpenHeight + typingExtraHeight)`, which is slightly above the real 25%-of-shorter-box line. This is a minor visual delta from today's behavior. If the user notices, switch to:

```tsx
bottom: isAnswer
  ? -12
  : 0.25 * (boxIsTall ? baseOpenHeight + typingExtraHeight : baseOpenHeight),
```

Use this variant — it preserves today's geometry exactly.

- [ ] **Step 4.2: Browser check — divider rest unchanged, no answer phase yet**

Open `http://localhost:3000/`. Click to open, type "test". The divider should still rest at the 25% line. Don't click send yet (it doesn't slide anything yet). Confirm no regression.

---

## Task 5: Fade the textarea in `isAnswer`

**Files:**
- Modify: `src/components/ui/CommandBar.tsx`

- [ ] **Step 5.1: Add opacity + pointerEvents to the textarea**

Find the `motion.textarea` (around line 321). Add `pointerEvents` and `opacity` into its `style`:

```tsx
style={{
  left: `${G.insetPx}px`,
  right: `${G.insetPx}px`,
  fontSize: `${G.textSizePx}px`,
  pointerEvents: isAnswer ? "none" : "auto",
  opacity: isAnswer ? 0 : 1,
}}
```

This is the same pattern `/shapes` uses — fade is instant via `style` (no animation prop), so the textarea is gone the moment the phase flips and the ghost takes over.

- [ ] **Step 5.2: Browser smoke test — textarea hidden when fake-toggling phase**

This is hard to verify without a working send button. Temporarily force `phase === "answer"` by adding `phase="answer"` directly to the JSX in HeroSection's CommandBar, type something, observe the textarea disappears. REVERT the test change before proceeding.

---

## Task 6: Ghost text overlay

**Files:**
- Modify: `src/components/ui/CommandBar.tsx`

- [ ] **Step 6.1: Render the ghost element above the textarea**

Find the closing tag of `motion.textarea` (around line 370 — the line `/>` right after `style={…}`). Immediately AFTER it, insert:

```tsx
{/* Ghost text — read-only paint of the just-sent message that slides
 * out with the divider during the send animation. Bounded top + bottom
 * to the SAME area as the live textarea (divider line down to the
 * buttons line) so the handoff doesn't cause text to reflow. The slide
 * is a `y` translate so the bounded area moves as a rigid block. */}
{sentText !== "" ? (
  <motion.div
    aria-hidden="true"
    className="pointer-events-none absolute overflow-hidden whitespace-pre-wrap leading-snug text-left text-(--color-ink-bright)"
    initial={{ y: 0 }}
    animate={{
      y: isAnswer ? 0.25 * (baseOpenHeight + typingExtraHeight) + 12 : 0,
    }}
    transition={{ duration: 0.6, ease: [0.25, 0.1, 0.25, 1], delay: 0.1 }}
    style={{
      left: `${G.insetPx}px`,
      right: `${G.insetPx}px`,
      top: `${(baseOpenHeight + typingExtraHeight) * 0.75}px`,
      bottom: `${G.buttonBottomPx + G.buttonSizePx + 8}px`,
      fontSize: `${G.textSizePx}px`,
      paddingTop: `${G.insetPx - 6}px`,
    }}
  >
    {/* Inner content translated up by the captured scrollTop so the
     * visible portion of the ghost matches what the user saw in the
     * textarea at the moment of send. */}
    <div style={{ transform: `translateY(-${sentScrollTop}px)` }}>
      {sentText}
    </div>
  </motion.div>
) : null}
```

- [ ] **Step 6.2: Browser smoke test (via temp prop override)**

Same temp override as Task 5.2 — set `phase="answer"` and `sentText="hello world\nsecond line\nthird"` in HeroSection's CommandBar JSX. Confirm the ghost paints in the textarea's old position. REVERT the test changes.

---

## Task 7: Center send arrow slides down on send + center "+" button rises

**Files:**
- Modify: `src/components/ui/CommandBar.tsx`

- [ ] **Step 7.1: Animate the existing center send `bottom` on `isAnswer`**

Find the existing center-send `motion.button` (around line 474):

```tsx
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
    scale: typingMode ? 1 : 0,
    opacity: typingMode ? 1 : 0,
  }}
  transition={MORPH}
  style={{
    bottom: `${G.buttonBottomPx}px`,
    width: `${CENTER_SEND_SIZE_PX}px`,
    height: `${CENTER_SEND_SIZE_PX}px`,
    pointerEvents: typingMode ? "auto" : "none",
  }}
>
  <SendArrow size={CENTER_SEND_GLYPH_PX} />
</motion.button>
```

Replace with:

```tsx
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
    bottom: isAnswer
      ? -(CENTER_SEND_SIZE_PX + 12)
      : G.buttonBottomPx,
  }}
  transition={{
    ...MORPH,
    // Slide-down locks to the divider/ghost timing (delay 0.1s,
    // duration 0.6s). Return path: button is invisible (scale 0), so
    // snap the bottom value instantly to avoid a stray slide-up flash.
    bottom: isAnswer
      ? { duration: 0.6, ease: [0.25, 0.1, 0.25, 1], delay: 0.1 }
      : { duration: 0 },
  }}
  style={{
    width: `${CENTER_SEND_SIZE_PX}px`,
    height: `${CENTER_SEND_SIZE_PX}px`,
    pointerEvents: typingMode ? "auto" : "none",
  }}
>
  <SendArrow size={CENTER_SEND_GLYPH_PX} />
</motion.button>
```

Two important changes:
1. `bottom` moved from `style` to `animate` (so Framer interpolates it).
2. `pointerEvents` keeps gating on `typingMode` only (NOT `typingMode || isAnswer`), because while the send button is mid-slide-out we don't want the user to be able to click it and re-fire `onSend`.

- [ ] **Step 7.2: Add the "+" rise button right after the send button**

Directly AFTER the closing `</motion.button>` of the center send (the one you just edited), insert:

```tsx
{/* Center "+" — lives below the box bottom at rest; on phase → answer,
 * waits 1.2s (so divider/ghost/send have cleared and settled) then
 * slides UP into the resting send-button position. On return to
 * composing it snaps back down instantly (no stray slide-up). */}
<motion.button
  type="button"
  aria-label="New message"
  onClick={(e) => {
    e.stopPropagation();
    onNewMessage?.();
  }}
  className="absolute left-1/2 flex items-center justify-center rounded-full border border-(--color-ink)/60 text-(--color-ink) transition-colors duration-[200ms] hover:border-(--color-ink-bright)/80 hover:text-(--color-ink-bright)"
  initial={{ x: "-50%", bottom: -(CENTER_SEND_SIZE_PX + 12) }}
  animate={{
    x: "-50%",
    bottom: isAnswer ? G.buttonBottomPx : -(CENTER_SEND_SIZE_PX + 12),
  }}
  transition={{
    bottom: isAnswer
      ? { duration: 0.4, ease: [0.25, 0.1, 0.25, 1], delay: 1.2 }
      : { duration: 0 },
  }}
  style={{
    width: `${CENTER_SEND_SIZE_PX}px`,
    height: `${CENTER_SEND_SIZE_PX}px`,
    pointerEvents: isAnswer ? "auto" : "none",
  }}
>
  <PlusGlyph size={CENTER_SEND_GLYPH_PX} />
</motion.button>
```

- [ ] **Step 7.3: Add a `PlusGlyph` SVG component at the bottom of the file**

Find the existing `XGlyph` function at the bottom (around line 637). Add directly below it (still at module scope):

```tsx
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
```

- [ ] **Step 7.4: Browser check — full send animation works (without glyph cross-fades yet)**

Open `http://localhost:3000/`. Click to open, type "hello world", click the center send arrow. Expected:
1. Textarea fades to invisible (instant).
2. Divider + ghost + send button slide down past the buttons line over 0.6s (delay 100ms).
3. At ~1.2s, the "+" button rises into the send position over 0.4s.
4. Click "+" → snaps back, textarea is empty and focused.

The left paperclip and right X are still rendered as today — the cross-fade comes in Task 8.

---

## Task 8: Bottom-row glyph cross-fades

**Files:**
- Modify: `src/components/ui/CommandBar.tsx`

The bottom-row buttons currently render via two `HoverCluster` instances. For the answer-phase port, the two circle anchors (paperclip-left, X-right) need to become CROSS-FADE PAIRS: the resting visible glyph (paperclip / X) fades out at 0–150ms; the answer-phase incoming glyph (?  / X) fades in at 700–850ms. The hover-revealed buttons (Help-left, Trash-right) only appear in `isComposing`.

- [ ] **Step 8.1: Add the cross-fade timing constants near the other constants**

Find (around line 56):

```tsx
const HOVER_GRACE_MS = 500;

/** Distance the hover-revealed button slides (one button width + 8px
 * visual gap). */
const REVEAL_SLIDE_PX = G.buttonSizePx + 8;
```

Add directly below:

```tsx
/** Glyph cross-fade timing for the bottom-row circles when phase
 * flips. The OUTGOING glyph fades out at the start of the phase
 * change (0–150ms); the INCOMING glyph waits for the text+divider
 * slide to land before fading in (700–850ms). Mirrors `/shapes`. */
const GLYPH_FADE_DURATION = 0.15;
const GLYPH_FADE_AFTER_SLIDE_DELAY = 0.7;
```

- [ ] **Step 8.2: Rewrite the bottom-LEFT cluster (paperclip ↔ help-revealed Help; paperclip cross-fades with `?` on phase)**

Find the existing left `HoverCluster` (around line 372):

```tsx
<HoverCluster side="left" widthPx={G.buttonSizePx * 2 + 8} heightPx={G.buttonSizePx}>
  {({ shown }) => (
    <>
      <button
        type="button"
        aria-label="Help"
        ...
      >
        <HelpGlyph size={G.buttonGlyphSizePx} />
      </button>
      <button
        type="button"
        aria-label="Attach"
        onClick={(e) => {
          e.stopPropagation();
          onNew?.();
        }}
        ...
      >
        <PaperclipGlyph size={G.buttonGlyphSizePx} />
      </button>
    </>
  )}
</HoverCluster>
```

Replace with:

```tsx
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
```

- [ ] **Step 8.3: Rewrite the bottom-RIGHT cluster (X cross-fades with X; resting Send only in `!typingMode && !isAnswer`)**

Find the existing right `HoverCluster` (around line 416). Replace its children with:

```tsx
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
       * incoming variant so clicks always land on the visible button. */}
      {typingMode || isAnswer ? (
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
```

- [ ] **Step 8.4: Browser check — full glyph cross-fade**

Click open, type "hello", click center send. Expected after the slide:
- Paperclip fades out at start, `?` fades in after 0.7s.
- Right corner X fades out then a second X fades in (subtle blink — rhythmic, not jarring).
- Hover-revealed Help and Trash do NOT appear in answer phase (hover over the clusters and confirm).

---

## Task 9: Drag/drop in answer phase replaces composer text

**Files:**
- Modify: `src/components/ui/CommandBar.tsx`

- [ ] **Step 9.1: Add a `phaseRef` mirror inside CommandBar**

Find the existing `isOpenRef` mirror (around line 108):

```tsx
const isOpenRef = useRef(isOpen);
useEffect(() => {
  isOpenRef.current = isOpen;
}, [isOpen]);
```

Directly below it, add:

```tsx
const phaseRef = useRef(phase);
useEffect(() => {
  phaseRef.current = phase;
}, [phase]);
```

- [ ] **Step 9.2: Branch drag/drop on phase**

Find the existing drag/drop handlers inside the wheel/drag effect (around line 185):

```tsx
const onDragOver = (e: DragEvent) => {
  if (!e.dataTransfer || isOpenRef.current) return;
  const types = e.dataTransfer.types;
  if (!types.includes("text/plain") && !types.includes("text/uri-list")) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "copy";
};
const onDrop = (e: DragEvent) => {
  if (!e.dataTransfer || isOpenRef.current) return;
  const text = e.dataTransfer.getData("text/plain") || e.dataTransfer.getData("text/uri-list");
  if (!text) return;
  e.preventDefault();
  appendTextRef.current(text, /* openIfClosed */ true);
};
```

Replace with:

```tsx
const onDragOver = (e: DragEvent) => {
  if (!e.dataTransfer) return;
  const isAnswerPhase = phaseRef.current === "answer";
  // composing + open: textarea handles natively, bail
  if (isOpenRef.current && !isAnswerPhase) return;
  const types = e.dataTransfer.types;
  if (!types.includes("text/plain") && !types.includes("text/uri-list")) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "copy";
};
const onDrop = (e: DragEvent) => {
  if (!e.dataTransfer) return;
  const isAnswerPhase = phaseRef.current === "answer";
  if (isOpenRef.current && !isAnswerPhase) return;
  const text = e.dataTransfer.getData("text/plain") || e.dataTransfer.getData("text/uri-list");
  if (!text) return;
  e.preventDefault();
  if (isAnswerPhase) {
    replaceTextRef.current(text);
  } else {
    appendTextRef.current(text, /* openIfClosed */ true);
  }
};
```

- [ ] **Step 9.3: Add a `replaceTextRef` helper next to `appendTextRef`**

Find the existing `appendTextRef` block (around line 213):

```tsx
const appendTextRef = useRef<(text: string, openIfClosed: boolean) => void>(() => {});
appendTextRef.current = (text: string, openIfClosed: boolean) => {
  const sep = composerText.length === 0 || composerText.endsWith(" ") ? "" : " ";
  onComposerTextChange(`${composerText}${sep}${text}`);
  if (openIfClosed && !isOpen) onToggle?.();
  window.setTimeout(() => {
    const el = composerRef.current;
    if (!el) return;
    el.focus();
    const end = el.value.length;
    el.setSelectionRange(end, end);
  }, 100);
};
```

Directly below, add:

```tsx
const replaceTextRef = useRef<(text: string) => void>(() => {});
replaceTextRef.current = (text: string) => {
  // Parent owns the answer-phase reset (clear sent + flip phase + set
  // composer to the dropped text). Walk back through onNewMessage isn't
  // enough — we also need to populate the text. The "right" contract
  // is a single parent callback that does both; in HeroSection that's
  // `handleAnswerReplace(text)`. CommandBar carries it as a new prop
  // wired in Task 1.3 (HeroSection) + Task 9.4 below.
  onAnswerReplace?.(text);
};
```

- [ ] **Step 9.4: Add `onAnswerReplace` to the CommandBar props**

Find the `CommandBarProps` interface (around line 8). Add directly below `onNewMessage?:` (added in Task 2.1):

```tsx
/** Drop / answer-phase paste → replace the message with this text.
 * Parent (`HeroSection`) clears sent + flips phase + sets composer. */
onAnswerReplace?: (text: string) => void;
```

Find the destructure (Task 2.2 added `onNewMessage`). Add `onAnswerReplace` right after it:

```tsx
onNewMessage,
onAnswerReplace,
```

- [ ] **Step 9.5: Wire `onAnswerReplace` from HeroSection**

Find the CommandBar JSX in `HeroSection.tsx` (modified in Task 3.1). Add `onAnswerReplace`:

```tsx
<CommandBar
  isOpen={isOpen}
  onToggle={isOpen ? undefined : () => setIsOpen(true)}
  onClose={closeAll}
  onSend={handleSend}
  onNewMessage={handleNewMessage}
  onAnswerReplace={handleAnswerReplace}
  phase={phase}
  sentText={sentText}
  sentScrollTop={sentScrollTop}
  composerText={composerText}
  onComposerTextChange={setComposerText}
  composerRef={composerRef}
/>
```

- [ ] **Step 9.6: Add `onAnswerReplace` to the wheel/drag effect's deps**

Find the effect's dep array — currently `[triggerGlow, composerRef]`. Leave as-is — `replaceTextRef.current` is read at event time via the ref, not at effect-attach time, so the effect doesn't need `onAnswerReplace` in deps. Sanity-check by reading the cleanup path.

- [ ] **Step 9.7: Browser check — drop a URL onto the box while in answer phase**

Open `http://localhost:3000/`. Open the box, type "first", click send. While "first" is shown as the answer-phase ghost, drag a URL from your tab's address bar onto the box. Expected: phase resets to composing, composer is populated with the URL, textarea is focused with the caret at the end.

---

## Task 10: Verification + commit

- [ ] **Step 10.1: Final lint + typecheck pass**

Run: `pnpm -C /home/max/Projects/Proyect/Web/Proyect typecheck`
Expected: PASS, no errors.

Run: `pnpm -C /home/max/Projects/Proyect/Web/Proyect lint`
Expected: PASS, no warnings about the new code. (Any pre-existing warnings outside the touched files are not in scope.)

- [ ] **Step 10.2: Full visual diff against `/shapes`**

Open BOTH tabs side by side: `http://localhost:3000/` and `http://localhost:3000/shapes`. For each scenario, perform the same steps in both tabs and confirm visual parity:

1. Open box → type "hello\nworld\n…overflow…" → click center send.
   - Same divider/ghost/send-down slide timing.
   - Same paperclip→? cross-fade rhythm.
   - Same right-X blink.
   - Same "+" rise delay.
2. Answer phase + click "+".
   - Same instant snap-back, same refocus.
3. Answer phase + Esc.
   - Same close-everything reset.
4. Answer phase + click outside the composition.
   - Same close + reset.
5. Composing closed + Ctrl/Cmd+V (with cursor over the composition).
   - Same paste-into-composer behavior (no answer involvement).
6. Answer phase + Ctrl/Cmd+V (cursor anywhere).
   - Same: reset + populate composer with pasted text.
7. Answer phase + drop a URL on the box.
   - Same: reset + populate composer with the URL.

If any step differs visibly, capture the difference and fix before committing. If a difference is intentional (e.g. production typography colors vs `/shapes` outline-only), note it and proceed.

- [ ] **Step 10.3: Confirm chip rail stays hidden in answer**

After clicking send, the chip rail (under the closed box position) should remain unmounted via `AnimatePresence` until the user resets to composing. Verify by inspecting the DOM — no `[key="chip-rail"]` node should be present while in answer phase.

- [ ] **Step 10.4: Confirm no regression in non-typing-mode resting state**

Reload `http://localhost:3000/`. Don't type. Hover the bottom-left cluster → Help should slide out. Click the closed box → box opens with empty placeholder. Esc → close. This is the resting-state path that must be untouched.

- [ ] **Step 10.5: Commit (single commit, follows the user's "port in a separate commit" pattern)**

```bash
git -C /home/max/Projects/Proyect/Web/Proyect add \
  src/components/sections/HeroSection.tsx \
  src/components/ui/CommandBar.tsx
git -C /home/max/Projects/Proyect/Web/Proyect commit -m "$(cat <<'EOF'
feat(hero): promote /shapes send→answer phase to production

Ports today's 22-commit /shapes iteration into CommandBar +
HeroSection. Phase + sentText + sentScrollTop lift to HeroSection
alongside composerText. CommandBar gains the answer-phase visuals:
ghost-text overlay (bounded to the textarea's area, scrollTop-aware),
divider slide-down, textarea fade-out, paperclip↔? + X↔X cross-fades,
two-button center (send arrow slides out, "+" rises 1.2s later).
Drag/drop and document paste branch on phase so both can start a new
message from the answer state. Closes (Esc / click-outside / X) reset
phase along with isOpen.

No geometry changes — every dimension still resolves through
HERO_GEOMETRY. /shapes stays untouched as the iteration source.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

- [ ] **Step 10.6: Confirm clean tree**

Run: `git -C /home/max/Projects/Proyect/Web/Proyect status`
Expected: Working tree clean (modulo `docs/` which is the plan file).

---

## Self-review checklist (reviewer scan before declaring done)

- [ ] Every constant from `/shapes` survives: `MORPH`, `0.6 duration + 0.1 delay` slide pair, `0.15` glyph fade, `0.7` after-slide delay, `1.2` plus-rise delay, `0.4` plus-rise duration, `CENTER_SEND_SIZE_PX = 34`, `CENTER_SEND_GLYPH_PX = 18`, `-(CENTER_SEND_SIZE_PX + 12)` slide-down target.
- [ ] Phase resets on ALL close paths: Esc, click-outside, X button, "+" button. Verify by grep: `git -C /home/max/Projects/Proyect/Web/Proyect grep -nE "(setPhase|closeAll|resetToComposing)" src/components/sections/HeroSection.tsx`.
- [ ] Chip rail stays unmounted in answer (gate is `!chipsHidden`, not `!composerTyping`).
- [ ] Hover-revealed Help and Trash are gated on `isComposing` — never appear in answer.
- [ ] `pointerEvents` on the cross-fade pairs routes to the INCOMING variant at each phase (otherwise clicks hit a transparent button).
- [ ] `phaseRef` mirror exists in both HeroSection (for paste) and CommandBar (for drop).
- [ ] `+` button uses `duration: 0` on the return path so it doesn't slide back up.
- [ ] Center send `pointerEvents` only enabled in `typingMode` (not `typingMode || isAnswer`) — mid-slide-out send must not re-fire.
- [ ] Ghost element renders only when `sentText !== ""` so it doesn't sit invisible in composing.

## Execution

Plan complete and saved to `docs/superpowers/plans/2026-06-03-port-answer-phase-to-commandbar.md`.

Two execution options:

1. **Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.
2. **Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?
