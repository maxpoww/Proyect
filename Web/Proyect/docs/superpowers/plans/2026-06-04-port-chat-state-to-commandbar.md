# Port `/shapes` Chat-State UX to Production CommandBar + HeroSection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Promote the 15-commit `/shapes` iteration that added the chat-state UX (question summary + streamed answer + spinner/stop + follow-up composing) into the production `CommandBar` + `HeroSection`, so the landing page demos the full send → stream → ask-again loop.

**Architecture:** Same parent-owns-state / child-owns-UI split as the prior port. `HeroSection` adds `typedAnswer`, `isStreaming`, typewriter timer refs, the `TEST_ANSWER` placeholder, and a `stopTyping` helper. `CommandBar` gains four new props (`typedAnswer`, `isStreaming`, `onStopStream` callback, plus an internal `hasAnswered` derivation off the existing `sentText` prop) and the new visual layers: mentor kill, top divider + question summary entry from above, answer area with streamed typewriter target + custom scrollbar, opaque composer bg, and a `+`-vs-spinner-stop branch on the center button. `globals.css` gains a shared scrollbar class. `/shapes` stays untouched as the iteration source of truth.

**Tech Stack:** React 19, Framer Motion 12 (`AnimatePresence`, `motion.span/div/button/svg`), Tailwind 4 (CSS-first; `bg-(--color-surface-1)`, arbitrary variants), `HERO_GEOMETRY` constants.

**Conventions inherited from `/shapes` (verbatim, do not re-pick):**
- `MORPH = { duration: 0.7, ease: [0.25, 0.1, 0.25, 1] }` — already defined in `CommandBar.tsx`.
- `SEND_GLIDE = { duration: 0.6, delay: 0.1, ease: [0.25, 0.1, 0.25, 1] }` — already defined in `CommandBar.tsx`. Reused by the new top-divider + question-summary entry from above.
- `PLUS_RISE = { duration: 0.4, delay: 1.2, ease: [0.25, 0.1, 0.25, 1] }` — already defined.
- `QUESTION_AREA_HEIGHT_PX = 0.15 * (baseOpenHeight + typingExtraHeight)` — new constant inside `CommandBar` (declared in the component body where `baseOpenHeight` is already in scope).
- `QUESTION_AREA_SLIDE_DELTA_PX = QUESTION_AREA_HEIGHT_PX + 12` — new constant inside `CommandBar`.
- `TYPING_START_DELAY_MS = 700`, `TYPING_CHAR_INTERVAL_MS = 10` — new module-scope constants in `HeroSection.tsx`.
- `TEST_ANSWER` — long placeholder string, copy verbatim from `/shapes/page.tsx`.
- Scrollbar styles — shared class in `globals.css` used by both `/shapes` (existing) and the new production answer area.

**Source of truth:** `src/app/shapes/page.tsx` at commit `07b7563` (HEAD). When in doubt about pixel values, timing, or render gates, read that file. Visual parity with `/shapes` is the acceptance bar.

**Out of scope:**
- Wiring a real chat API (the typewriter loops a hardcoded `TEST_ANSWER` — same demo state as `/shapes`).
- Modifying `src/app/shapes/page.tsx`. It stays exactly as it is.
- Modifying `src/lib/constants/hero-geometry.ts`. No new geometry tokens.
- Cleanup of pre-existing `CommandBar` issues unrelated to this port.

---

## Files Map

**Modify only:**
- `src/components/sections/HeroSection.tsx` — adds `typedAnswer`/`isStreaming` state, typing timer refs, `TEST_ANSWER` constant, typewriter logic inside `handleSend`, `stopTyping` helper, `handleStopStream` callback, refactors `resetToComposing` / `handleAnswerReplace`, extends `closeAll` + `chipsHidden`, wraps mentor wordmark in `AnimatePresence` gated on `!hasAnswered`, wires the four new props into `<CommandBar />`.
- `src/components/ui/CommandBar.tsx` — adds four new props (`typedAnswer`, `isStreaming`, `onStopStream`, plus internal `hasAnswered`), `isStreamingRef` mirror, extends `boxIsTall`, gates `onDragOver`+`onDrop` on streaming, swaps textarea `bg-transparent` → `bg-(--color-surface-1)`, adds the top-divider motion.span + question-summary motion.div + answer-area div + spinner+stop branch on the `+` button. Adds new module-scope constants `QUESTION_AREA_HEIGHT_PX` and `QUESTION_AREA_SLIDE_DELTA_PX` inside the component body (they depend on `baseOpenHeight`/`typingExtraHeight` which are derived per-render).
- `src/styles/globals.css` — adds a `.cmps-commandbar-answer-scroll` class with the same body as the existing `.cmps-shapes-answer-scroll` rules. Cleanest: combine both class names in a single rule selector list so the body lives once.

**Do NOT modify:**
- `src/app/shapes/page.tsx`
- `src/lib/constants/hero-geometry.ts`
- Any other consumer of `CommandBar` (only `HeroSection` uses it besides `shapes`; new props all have defaults so older consumers stay compatible).

---

## Pre-flight

- [ ] **Step P1: Confirm clean working tree**

Run: `git -C /home/max/Projects/Proyect/Web/Proyect status`
Expected: Only `docs/superpowers/plans/2026-06-04-...` (this plan) untracked; no other modifications.

- [ ] **Step P2: Open `/shapes` in a browser as the visual reference**

Run: `pnpm -C /home/max/Projects/Proyect/Web/Proyect dev` (probably already running per the user's session).
Open: `http://localhost:3000/shapes`. Click the closed CommandBar to open it, type "hello world", click the center send arrow. Confirm you see: mentor fade-out + unmount, top divider + bold question summary slide in from above, answer area streams `TEST_ANSWER` (default-weight) below it, `+` button is a rotating quarter-arc with a stop square; click stop → it swaps to `+`; click `+` → composer slides up over the answer. This is the spec.

- [ ] **Step P3: Read the three target files in full before editing**

Read `src/app/shapes/page.tsx` (the spec — ~1400 lines).
Read `src/components/sections/HeroSection.tsx` (port target).
Read `src/components/ui/CommandBar.tsx` (port target).
Read `src/styles/globals.css` tail (the existing `.cmps-shapes-answer-scroll` block at the bottom).

---

## Task 1: State plumbing — HeroSection state + CommandBar prop surface + opaque textarea + wire

**Files:**
- Modify: `src/components/sections/HeroSection.tsx`
- Modify: `src/components/ui/CommandBar.tsx`

Bundles the scaffold across both files into one commit so there are no `void`-placeholder unused-variable detours (mirrors the lesson from the prior port's Task 1).

- [ ] **Step 1.1: Add `TEST_ANSWER` + typing constants at module scope in `HeroSection.tsx`**

Find the existing module-scope constants block in `HeroSection.tsx` (just before the component, around the `MORPH` declaration). Add the three new module-scope constants — copy `TEST_ANSWER` verbatim from `src/app/shapes/page.tsx` lines 180–249 (the multi-line template literal):

```tsx
/** Wait one slide-and-cross-fade beat before the typewriter starts so the
 * answer area's first character arrives just as the new question lands. */
const TYPING_START_DELAY_MS = 700;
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
```

Verify by `wc -l` that the resulting `TEST_ANSWER` string has the same line count as the `/shapes` source. (It should — copied verbatim.)

- [ ] **Step 1.2: Add `typedAnswer` + `isStreaming` state + typing timer refs in `HeroSection`**

Find the existing state block (around the existing `composerText` / `phase` / `sentText` declarations). Insert directly after the existing `setSentScrollTop` line:

```tsx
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
```

Then find the existing ref declarations block (where `composerRef` and similar live). Add the typing timer refs and a derived `hasAnswered` boolean — actually `hasAnswered` is a derived value, not a ref. Add it just below `composerTyping` (around line 162 today, where `chipsHidden` is also declared). For the refs:

Add directly above the `closeAll` declaration:

```tsx
// Typewriter timer refs. The typing runs independent of phase so a
// follow-up "+" / paste / drop doesn't interrupt the streaming answer.
// handleSend kicks them off; closeAll + the component-unmount effect
// clear them.
const typingStartTimerRef = useRef<number | null>(null);
const typingIntervalRef = useRef<number | null>(null);
```

- [ ] **Step 1.3: Extend `chipsHidden` and add `hasAnswered`**

Find:

```tsx
const composerTyping = composerText.length > 0;
const chipsHidden = composerTyping || isAnswer;
```

Replace with:

```tsx
const composerTyping = composerText.length > 0;
// True once the user has sent at least one question. Persists across
// "+" / paste / drop return-to-composing so the question + (partial)
// answer stay visible during follow-up composing.
const hasAnswered = sentText !== "";
const chipsHidden = composerTyping || isAnswer || hasAnswered;
```

- [ ] **Step 1.4: Add `stopTyping` helper + component-unmount cleanup**

Just above `closeAll`'s `useCallback`:

```tsx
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
```

Then add a component-unmount cleanup effect (group with other effects, near the existing close-on-Esc/click-outside effect):

```tsx
// Stop the typewriter on unmount so an outgoing setInterval doesn't
// fire setTypedAnswer after the component is gone.
useEffect(() => stopTyping, [stopTyping]);
```

- [ ] **Step 1.5: Refactor `closeAll` to do a full clear including typedAnswer + isStreaming**

Find the existing `closeAll`:

```tsx
const closeAll = useCallback(() => {
  setIsOpen(false);
  setPhase("composing");
  setSentText("");
  setSentScrollTop(0);
}, []);
```

Replace with:

```tsx
const closeAll = useCallback(() => {
  setIsOpen(false);
  setPhase("composing");
  setSentText("");
  setSentScrollTop(0);
  setTypedAnswer("");
  stopTyping();
}, [stopTyping]);
```

- [ ] **Step 1.6: Modify `resetToComposing` so it ONLY flips phase**

Find the existing `resetToComposing`:

```tsx
const resetToComposing = useCallback(() => {
  setPhase("composing");
  setSentText("");
  setSentScrollTop(0);
}, []);
```

Replace with:

```tsx
// "+" / paste-in-answer / drop-in-answer return path. Only flips phase;
// sentText, sentScrollTop, typedAnswer, and any in-flight typing all
// persist so the question + streaming answer stay visible while the
// bottom composer slides back up. closeAll is the only path that clears.
const resetToComposing = useCallback(() => {
  setPhase("composing");
}, []);
```

- [ ] **Step 1.7: Modify `handleAnswerReplace` so it doesn't clear sentText**

Find the existing `handleAnswerReplace`:

```tsx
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
```

Replace with:

```tsx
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
```

- [ ] **Step 1.8: Kick the typewriter off inside `handleSend`**

Find the existing `handleSend`. Currently it sets `sentScrollTop`, blurs, sets sentText, clears composer, flips phase. Append the typewriter kickoff at the end (after the existing `setPhase("answer")`):

```tsx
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
```

Make sure to include `stopTyping` in the `useCallback` deps for `handleSend` (current deps include `composerText` etc.). New deps array: `[composerText, stopTyping]`.

- [ ] **Step 1.9: Add `handleStopStream` callback in `HeroSection`**

Just below the existing `handleNewMessage` (or `handleAnswerReplace`):

```tsx
// Center spinner-stop button → halt the typewriter and flip the button
// content back to "+". sentText + typedAnswer stay so the (partial)
// answer remains visible.
const handleStopStream = useCallback(() => {
  stopTyping();
}, [stopTyping]);
```

- [ ] **Step 1.10: Extend the document paste handler with a streaming guard**

Find the existing document-paste `useEffect` (the one that reads `phaseRef.current === "answer"` and calls `handleAnswerReplace`). Above the `phaseRef` declaration, mirror a fresh `isStreamingRef`:

```tsx
const isStreamingRef = useRef(isStreaming);
useEffect(() => {
  isStreamingRef.current = isStreaming;
}, [isStreaming]);
```

Then inside the paste handler, immediately after the existing `isOpenRef.current` bail and `active instanceof HTMLInputElement` bail, add the streaming guard:

```tsx
// Don't let paste sneak a follow-up in mid-stream. The user has to
// click the stop button first.
if (isAnswerPhase && isStreamingRef.current) return;
```

(The existing handler reads `phaseRef.current` as `isAnswerPhase`. If it doesn't use that exact variable name, follow the existing handler's local naming.)

- [ ] **Step 1.11: Add the four new props to `CommandBarProps` in `CommandBar.tsx`**

Find the existing `CommandBarProps` interface (around line 8). Directly below the existing `onAnswerReplace?: (text: string) => void;` line:

```tsx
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
```

In the destructure list (around line 95–147), add the three new props with defaults:

```tsx
typedAnswer = "",
isStreaming = false,
onStopStream,
```

Group them visually with the related `onAnswerReplace` prop.

- [ ] **Step 1.12: Mirror `isStreaming` and extend the drag/drop guard in `CommandBar`**

Find the existing `isOpenRef` mirror inside the component (just above the wheel/drag effect). Add a streaming mirror right below it:

```tsx
const isStreamingRef = useRef(isStreaming);
useEffect(() => {
  isStreamingRef.current = isStreaming;
}, [isStreaming]);
```

Find the `phaseRef` mirror that the prior port added. Below it, inside the wheel/drag effect's `onDragOver` and `onDrop` handlers, gate the answer-phase branch on streaming:

In `onDragOver`, add a streaming bail BEFORE the `e.preventDefault()`:

```tsx
if (phaseRef.current === "answer" && isStreamingRef.current) return;
```

In `onDrop`, add the same guard BEFORE the `replaceTextRef.current(text)` call so the drop is bypassed silently while streaming:

```tsx
if (phaseRef.current === "answer" && isStreamingRef.current) return;
```

- [ ] **Step 1.13: Add `hasAnswered` derivation inside `CommandBar`**

Find the existing `typingStarted` / `isAnswer` / `isComposing` derivations (around line 154–158). Directly below them:

```tsx
// Once any question has been sent, the box stays in chat-shape — top
// question + answer remain visible across follow-up composing. Gated
// off the parent-owned sentText prop so HeroSection doesn't need to
// pass an extra flag.
const hasAnswered = sentText !== "";
```

- [ ] **Step 1.14: Extend `boxIsTall` to include `hasAnswered`**

Find the existing `boxIsTall`:

```tsx
const boxIsTall = typingStarted || isAnswer;
```

Replace with:

```tsx
const boxIsTall = typingStarted || isAnswer || hasAnswered;
```

- [ ] **Step 1.15: Swap textarea `bg-transparent` → `bg-(--color-surface-1)`**

Find the `motion.textarea` element's `className`. The current substring `bg-transparent` should be replaced with `bg-(--color-surface-1)`. The textarea now reads as an opaque panel in the box's surface color, so typed text doesn't bleed into the answer area behind it during follow-up composing.

- [ ] **Step 1.16: Wire the four new props in `HeroSection`'s `<CommandBar />` JSX**

Find the existing `<CommandBar />` element. Add the three forward props (the fourth — `hasAnswered` — is derived inside CommandBar, not passed):

```tsx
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
/>
```

- [ ] **Step 1.17: Verify the bundle compiles cleanly**

Run from `/home/max/Projects/Proyect/Web/Proyect`:
```
pnpm typecheck
pnpm lint
```
Both must exit 0. No unused-locals or unused-parameters warnings — every state, ref, prop, callback added above is consumed somewhere (the new visuals come in later tasks, but Task 1 is the wire-up that makes them addressable).

If lint flags any unused parameters in `CommandBar` (e.g. `typedAnswer`, `isStreaming`, `onStopStream` are destructured but the body doesn't use them yet because the new visuals come in later tasks), the same trick as the prior port works: a single `void typedAnswer; void isStreaming; void onStopStream;` block at the top of the body with a one-line comment "wired into JSX in Tasks 3–5". The block disappears as later tasks consume them.

- [ ] **Step 1.18: Single commit for the bundle**

```bash
git add src/components/sections/HeroSection.tsx src/components/ui/CommandBar.tsx
git commit -m "$(cat <<'EOF'
feat(hero,commandbar): scaffold chat-state state + props for /shapes port

Adds typedAnswer + isStreaming state, the TEST_ANSWER placeholder, and
the typewriter loop inside HeroSection's handleSend so the parent owns
the stream. closeAll does the full clear (sentText, sentScrollTop,
typedAnswer, stopTyping); resetToComposing only flips phase so "+" /
paste / drop keep the chat surface visible. handleAnswerReplace stops
clearing sentText for the same reason. New stopTyping helper covers
the spinner-stop click and natural completion.

CommandBar gains typedAnswer / isStreaming / onStopStream props +
internal hasAnswered = sentText !== "". boxIsTall now stays true
through hasAnswered so the silhouette holds during follow-up
composing. Drag/drop gain an isStreamingRef guard. Textarea swaps
bg-transparent → bg-(--color-surface-1) so typed text doesn't bleed
into the answer behind during follow-up composing.

No visual change yet — visuals layer on in Tasks 2–5.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: Mentor wordmark "killed" via `AnimatePresence` in `HeroSection`

**Files:**
- Modify: `src/components/sections/HeroSection.tsx`

The mentor wordmark (the big "mentor®" text above the box) currently stays visible through the answer phase. In `/shapes` it's wrapped in `AnimatePresence` and unmounted when `hasAnswered`, with a MORPH fade-out. Same pattern here.

- [ ] **Step 2.1: Wrap the mentor wordmark `motion.div` in `AnimatePresence`**

Find the existing wordmark structure inside the composition div. It's a `motion.div` (the outer wrapper that animates `top`) containing a `motion.h1` with letter staggers. The whole `motion.div` block is what gets wrapped.

Currently:

```tsx
<motion.div
  className={`absolute inset-x-0 z-10${isOpen ? "" : " cursor-pointer"}`}
  initial={false}
  animate={{ top: M.wordmarkTop }}
  transition={MORPH}
  onClick={isOpen ? undefined : () => setIsOpen(true)}
>
  <motion.h1
    ...
  >
    {/* letters, ®, etc. */}
  </motion.h1>
</motion.div>
```

Replace with:

```tsx
<AnimatePresence>
  {!hasAnswered && (
    <motion.div
      key="mentor"
      className={`absolute inset-x-0 z-10${isOpen ? "" : " cursor-pointer"}`}
      initial={false}
      animate={{ top: M.wordmarkTop }}
      exit={{ opacity: 0, transition: MORPH }}
      transition={MORPH}
      onClick={isOpen ? undefined : () => setIsOpen(true)}
    >
      <motion.h1
        ...
      >
        {/* letters, ®, etc. — unchanged */}
      </motion.h1>
    </motion.div>
  )}
</AnimatePresence>
```

Three things changed:
1. Outer `<AnimatePresence>` wrapper.
2. Conditional render gate `!hasAnswered` (= `sentText === ""` — wordmark visible only before any question has been sent).
3. New `key="mentor"` on the `motion.div` (required for `AnimatePresence` to identify the child).
4. New `exit={{ opacity: 0, transition: MORPH }}` so it fades out on send (MORPH duration locks the fade alongside the question-summary slide-in landing at t=700ms).

Make sure `AnimatePresence` is in the existing `framer-motion` import. (It already is — `HeroSection` uses it for `chip-rail` and `uni-logos` AnimatePresence wrappers.)

- [ ] **Step 2.2: Typecheck + lint**

```
pnpm typecheck
pnpm lint
```
Both must exit 0.

- [ ] **Step 2.3: Browser smoke test**

Open `http://localhost:3000/`. Click to open the box, type "hello", click center send. Expected: mentor wordmark fades out alongside the existing answer-phase slide animations. After fade completes, the wordmark is gone (DOM-unmounted via `AnimatePresence`). Click "+" → wordmark stays gone (because sentText is still set). Press X / Esc / click-outside → full close → wordmark re-mounts (because closeAll clears sentText, AnimatePresence sees the gate flip back to true, mentor renders fresh).

- [ ] **Step 2.4: Commit**

```bash
git add src/components/sections/HeroSection.tsx
git commit -m "$(cat <<'EOF'
feat(hero): kill mentor wordmark when there is a question on screen

Wrap the wordmark in AnimatePresence and conditionally render only
when !hasAnswered. On send the exit prop runs a MORPH-timed opacity
fade-out and then unmounts the element so the question summary
landing in from above doesn't have to fight z-index against an
invisible-but-still-painted wordmark. Restores on closeAll the moment
sentText clears.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: Top divider + question summary entry from above in `CommandBar`

**Files:**
- Modify: `src/components/ui/CommandBar.tsx`

Adds two new elements inside the box's content area: a thin divider that slides DOWN from above the box top into rest at 15% of the tall-box height, and a 3-line clamped question summary that rides with it as a locked pair. Both gated on `hasAnswered`. Both use `SEND_GLIDE` timing (already a constant in the file). Bold question text.

- [ ] **Step 3.1: Add the two new constants inside the component body**

Find the existing derived locals — `typingExtraHeight`, `targetHeight`, `dividerRestBottom` (around line 148–320). Directly after `dividerRestBottom`:

```tsx
/** 15% of the tall-box height — top question area where the slide-in
 * question summary lives. Sized to comfortably hold up to 3 lines of
 * line-clamped text with breathing room above and below. */
const questionAreaHeightPx = 0.15 * (baseOpenHeight + typingExtraHeight);
/** Slide delta for the top divider + question summary entry. Matches
 * the rest height so the pair starts just outside the visible box
 * edge — same visible-slide feel as the existing exit. */
const questionAreaSlideDeltaPx = questionAreaHeightPx + 12;
```

Use lowercase-first names (`questionAreaHeightPx`) since these are derived per-render inside the component body, not module-scope constants.

- [ ] **Step 3.2: Add the top divider `motion.span` directly after the existing (bottom) divider**

Find the existing divider — the `motion.span` with `border-(--color-ink-faint)` that animates `bottom`. Directly after its closing tag, insert:

```tsx
{/* Top divider — enters from above the box on send, sliding DOWN with
 * the same SEND_GLIDE timing as the existing exit (600ms / 100ms
 * delay / ease-out-quint) so the entry and exit are locked: the old
 * divider hits the bottom edge at t=700ms, exactly when this new one
 * lands at its rest top (15% of the tall-box height). y delta matches
 * the rest position so the slide starts just outside the visible box
 * edge. Gate is hasAnswered (not isAnswer) so the divider stays in
 * place across "+", paste, or drop return-to-composing paths. */}
<motion.span
  aria-hidden="true"
  className="pointer-events-none absolute inset-x-0 border-t border-solid border-(--color-ink-faint)"
  initial={false}
  animate={{
    opacity: isOpen ? 1 : 0,
    y: hasAnswered ? 0 : -questionAreaSlideDeltaPx,
  }}
  transition={{
    opacity: MORPH,
    y: SEND_GLIDE,
  }}
  style={{ top: `${questionAreaHeightPx}px` }}
/>
```

- [ ] **Step 3.3: Add the question-summary `motion.div` directly after the top divider**

Insert right below the new top divider:

```tsx
{/* Question summary — sentText clamped to 3 lines (CSS line-clamp
 * gives the "…" ellipsis automatically when content overflows).
 * Outer wrapper spans the full question area (box top → top divider)
 * and uses flex centering so the text is vertically centered
 * regardless of whether it's 1, 2, or 3 lines tall. Inner div holds
 * the line-clamp styles inlined (Tailwind's line-clamp-3 utility
 * isn't generated reliably for the only call site). Rides with the
 * top divider as a locked pair (same y delta, same timing). Render
 * gate matches the ghost: only mounted while hasAnswered. */}
{hasAnswered ? (
  <motion.div
    aria-hidden="true"
    className="pointer-events-none absolute flex items-center"
    initial={{ y: -questionAreaSlideDeltaPx }}
    animate={{ y: 0 }}
    transition={SEND_GLIDE}
    style={{
      top: 0,
      left: `${G.insetPx}px`,
      right: `${G.insetPx}px`,
      height: `${questionAreaHeightPx}px`,
    }}
  >
    <div
      className="font-bold leading-snug text-left text-(--color-ink-bright)"
      style={{
        width: "100%",
        fontSize: `${G.textSizePx}px`,
        display: "-webkit-box",
        WebkitBoxOrient: "vertical",
        WebkitLineClamp: 3,
        overflow: "hidden",
      }}
    >
      {sentText}
    </div>
  </motion.div>
) : null}
```

Note: the question summary uses `text-(--color-ink-bright)` (the production text color from `@theme` tokens) instead of `/shapes`'s wireframe `text-white/85`. Same hierarchy intent — the question reads as the user's words — but in production palette.

Also note: the outer wrapper's `left`/`right` use `G.insetPx` (= 26 in current `HERO_GEOMETRY`). `/shapes` hardcoded 32; that mismatch was a `/shapes`-only choice. Production lines up with the other insets in the file via `G.insetPx`.

- [ ] **Step 3.4: Typecheck + lint**

```
pnpm typecheck
pnpm lint
```
Both must exit 0.

- [ ] **Step 3.5: Browser smoke test**

Open `http://localhost:3000/`. Send "hello world". The top divider + bold question summary should slide in from above as a locked pair, landing right as the old divider hits the bottom edge at t=700ms. Click "+" → divider + summary stay put. Send a longer multi-line message → summary truncates at 3 lines with an ellipsis.

- [ ] **Step 3.6: Commit**

```bash
git add src/components/ui/CommandBar.tsx
git commit -m "$(cat <<'EOF'
feat(commandbar): top divider + bold question summary slide in on send

New questionAreaHeightPx + questionAreaSlideDeltaPx constants inside
the component body. Top divider motion.span enters from above the
box top, sliding DOWN through SEND_GLIDE to rest at 15% of the tall-
box height — mirror of the existing exit's 25%-from-bottom rest.
Question summary rides with it as a locked pair: outer flex wrapper
spans the full question area, inner div is line-clamped to 3 lines
with the four inlined CSS clamp props (display: -webkit-box,
WebkitBoxOrient, WebkitLineClamp, overflow) so the ellipsis fires
regardless of Tailwind utility generation. Bold + ink-bright color so
the question reads as "you asked this." Gate is hasAnswered so the
pair persists across "+", paste, drop.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Answer area in `CommandBar` + shared scrollbar class in `globals.css`

**Files:**
- Modify: `src/components/ui/CommandBar.tsx`
- Modify: `src/styles/globals.css`

Adds the streamed answer area below the new top divider, with a custom scrollbar that forces non-overlay rendering via `-webkit-appearance: none` (macOS gotcha already discovered during `/shapes` iteration).

- [ ] **Step 4.1: Extend the existing scrollbar class in `globals.css` to also cover the production CommandBar**

Find the existing `.cmps-shapes-answer-scroll` block near the bottom of `globals.css`. Update the rule selector list so both `/shapes` and the production CommandBar share the same class body (no duplication, no need to touch `/shapes/page.tsx`):

```css
/* Chat answer-area scrollbar — Tailwind arbitrary-variant utilities
 * (`[&::-webkit-scrollbar]:w-2` etc.) generate the correct CSS but on
 * macOS Chrome/Safari with overlay scrollbars set to "When scrolling"
 * the OS ignores width/color customizations unless `-webkit-appearance:
 * none` is set. This rule guarantees a visible 8px-wide thumb with the
 * rounded ink-bright/30 fill. Firefox uses the matching scrollbar-*
 * fallback. Shared by /shapes (cmps-shapes-answer-scroll) and the
 * production CommandBar (cmps-commandbar-answer-scroll) so the visual
 * is identical and rule maintenance happens once. */
.cmps-shapes-answer-scroll,
.cmps-commandbar-answer-scroll {
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.3) transparent;
}
.cmps-shapes-answer-scroll::-webkit-scrollbar,
.cmps-commandbar-answer-scroll::-webkit-scrollbar {
  -webkit-appearance: none;
  width: 8px;
}
.cmps-shapes-answer-scroll::-webkit-scrollbar-track,
.cmps-commandbar-answer-scroll::-webkit-scrollbar-track {
  background: transparent;
}
.cmps-shapes-answer-scroll::-webkit-scrollbar-thumb,
.cmps-commandbar-answer-scroll::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.3);
  border-radius: 9999px;
}
.cmps-shapes-answer-scroll::-webkit-scrollbar-thumb:hover,
.cmps-commandbar-answer-scroll::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.5);
}
```

This is a direct extension of the existing block — replace the existing rules with the version above. `/shapes` keeps working unchanged (the selector list still matches its class).

- [ ] **Step 4.2: Add the answer area `<div>` in `CommandBar`**

Find the existing ghost-text block (the `motion.div` gated on `isAnswer && sentText !== ""`). Directly after its closing `) : null}`:

```tsx
{/* Answer area — typewriter target for the assistant reply. Lives
 * in the bottom 85% of the box (just below the top divider, above
 * the buttons line). whitespace-pre-wrap so the test answer's
 * newlines + indented sub-items render with their original
 * structure. scrollTop stays at 0 — user reads from the beginning,
 * scrolls down manually when ready. The typing keeps going off-
 * screen below the visible window. Custom scrollbar via the shared
 * class — 8px thumb in ink-bright/30, forced non-overlay so it shows
 * up reliably on macOS. Gate is hasAnswered (not phase=answer) so
 * the answer stays visible during follow-up composing. */}
{hasAnswered ? (
  <div
    aria-hidden="true"
    className="cmps-commandbar-answer-scroll absolute overflow-y-auto whitespace-pre-wrap leading-snug text-left text-(--color-ink-bright)"
    style={{
      top: `${questionAreaHeightPx + 12}px`,
      bottom: `${G.buttonBottomPx + G.buttonSizePx + 8}px`,
      left: `${G.insetPx}px`,
      right: `16px`,
      // Container sits flush-right at 16px so the scrollbar tracks
      // closer to the box edge, but padding-right pushes the text
      // content back to a symmetric layout. End result: text reads
      // centered like before while the scrollbar lives outside the
      // text column.
      paddingRight: `8px`,
      fontSize: `${G.textSizePx}px`,
    }}
  >
    {typedAnswer}
  </div>
) : null}
```

- [ ] **Step 4.3: Typecheck + lint**

```
pnpm typecheck
pnpm lint
```
Both must exit 0.

- [ ] **Step 4.4: Browser smoke test**

Open `http://localhost:3000/`. Send "hello world". Expected: at t=700ms the question summary lands, the answer area starts streaming the `TEST_ANSWER` text at ~100 char/s into the bottom 85% of the box. After ~30 lines, the scrollbar appears (8px wide, rounded white/30 thumb on a transparent track, 16px from the box right edge). Scrolling works; auto-scroll-on-typing does NOT kick in — content extends below the visible window and you scroll when ready.

- [ ] **Step 4.5: Commit**

```bash
git add src/components/ui/CommandBar.tsx src/styles/globals.css
git commit -m "$(cat <<'EOF'
feat(commandbar): streamed answer area + shared scrollbar class

Renders the parent-supplied typedAnswer into a new <div> below the
top divider when hasAnswered. whitespace-pre-wrap preserves the test
answer's structure. No auto-scroll — user reads from the top and
scrolls manually. Custom 8px scrollbar 16px from the box right edge,
text padded back to a symmetric layout (paddingRight: 8) so the bar
sits outside the text column.

The /shapes scrollbar rules in globals.css are extended via a
combined selector list so the new .cmps-commandbar-answer-scroll
class shares the same body — one place to edit, /shapes stays
untouched, no CSS duplication. -webkit-appearance: none guarantees
visible thumb on macOS overlay-scrollbar systems.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: "+" button → spinner+stop branch in `CommandBar`

**Files:**
- Modify: `src/components/ui/CommandBar.tsx`

The existing center "+" `motion.button` (the one that rises at 1.2s in answer phase) gets a branch on `isStreaming`. While streaming: a rotating quarter-arc spinner + filled stop square. Click calls `onStopStream`. When not streaming: original "+" content, click calls `onNewMessage`.

- [ ] **Step 5.1: Find and replace the existing "+" button's content + onClick**

Find the existing `motion.button` with `aria-label="New message"` (the "+" rise button). Its current shape:

```tsx
<motion.button
  type="button"
  aria-label="New message"
  onClick={(e) => {
    e.stopPropagation();
    onNewMessage?.();
  }}
  className="absolute left-1/2 flex cursor-pointer items-center justify-center rounded-full border border-(--color-ink)/60 text-(--color-ink) transition-colors duration-[200ms] hover:border-(--color-ink-bright)/80 hover:text-(--color-ink-bright)"
  initial={{ x: "-50%", bottom: -(CENTER_SEND_SIZE_PX + 12) }}
  animate={{
    x: "-50%",
    bottom: isAnswer ? G.buttonBottomPx : -(CENTER_SEND_SIZE_PX + 12),
  }}
  transition={{
    bottom: isAnswer ? PLUS_RISE : { duration: 0 },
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

Replace with (changes are: `aria-label`, `onClick` branch, content branch — everything else stays):

```tsx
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
  className="absolute left-1/2 flex cursor-pointer items-center justify-center rounded-full border border-(--color-ink)/60 text-(--color-ink) transition-colors duration-[200ms] hover:border-(--color-ink-bright)/80 hover:text-(--color-ink-bright)"
  initial={{ x: "-50%", bottom: -(CENTER_SEND_SIZE_PX + 12) }}
  animate={{
    x: "-50%",
    bottom: isAnswer ? G.buttonBottomPx : -(CENTER_SEND_SIZE_PX + 12),
  }}
  transition={{
    bottom: isAnswer ? PLUS_RISE : { duration: 0 },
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
```

- [ ] **Step 5.2: Typecheck + lint**

```
pnpm typecheck
pnpm lint
```
Both must exit 0.

- [ ] **Step 5.3: Browser smoke test**

Open `http://localhost:3000/`. Send "hello world". Expected: at t=1.2s the center button rises into its rest position as a rotating quarter-arc with a small filled stop square in the middle. Wait — the spinner spins at 1 revolution / second. Click stop → button content swaps to the "+" glyph, typing halts mid-text, the partial answer stays visible. Click "+" → composer slides up, user types "second question" → click bottom-right send → new question replaces the old at top, the typewriter resets and streams the new answer, button is a spinner again. Try Ctrl/Cmd+V or dropping text while the spinner is showing → it's a no-op (gated).

- [ ] **Step 5.4: Commit**

```bash
git add src/components/ui/CommandBar.tsx
git commit -m "$(cat <<'EOF'
feat(commandbar): center button is spinner+stop while streaming

While isStreaming, the existing "+" rise button at the center bottom
swaps content to a rotating quarter-arc + filled stop square. Click
fires onStopStream (parent's stopTyping). aria-label switches to
"Stop answering". Once isStreaming flips false (natural completion
or stop click), content reverts to PlusGlyph and click fires
onNewMessage. Geometry, rise timing, and pointerEvents gating all
unchanged.

Combined with the isStreamingRef guards on paste + drop (from the
scaffold commit), the user can't slip a follow-up message in
mid-stream — they have to stop or wait first.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: Final verification (no code changes)

- [ ] **Step 6.1: Final typecheck + lint pass**

```
pnpm -C /home/max/Projects/Proyect/Web/Proyect typecheck
pnpm -C /home/max/Projects/Proyect/Web/Proyect lint
```
Expected: PASS, zero warnings.

- [ ] **Step 6.2: Full visual diff vs `/shapes`**

Open BOTH tabs side by side: `http://localhost:3000/` and `http://localhost:3000/shapes`. For each scenario, perform the same steps and confirm visual parity:

1. Open box → type "hello\nworld\n…" → click center send.
   - Mentor wordmark fades + unmounts.
   - Top divider + bold 3-line question summary slide in from above as a locked pair, landing right as the old divider hits the bottom edge.
   - Answer area starts streaming `TEST_ANSWER` after a beat.
   - Center button at the bottom is a rotating spinner with a stop square.
2. Click stop → spinner halts, button content swaps to "+". Partial answer stays.
3. Click "+" → composer slides back up (`bg-(--color-surface-1)` so it covers the answer behind), top question + answer stay put.
4. Type "follow-up" → click send → new question replaces the previous summary at top, answer area clears + restarts streaming.
5. Esc / X / click-outside → full close, mentor remounts, chat state cleared.
6. Send + Ctrl/Cmd+V (cursor anywhere) while streaming → no-op.
7. Send + drop a URL on the box while streaming → no-op.
8. Wait for streaming to finish naturally → spinner stops, swaps to "+".

If any scenario differs from `/shapes`, capture the difference and fix before committing the verification step. Intentional production-vs-`/shapes` deltas: wireframe colors (`text-white/85` etc. in `/shapes` vs. `text-(--color-ink-bright)` in production), and `/shapes`'s wider pill rail vs. production's `ChipRow`. Everything else should be pixel-locked.

- [ ] **Step 6.3: Confirm no `void` scaffolding remains**

```
git -C /home/max/Projects/Proyect/Web/Proyect grep -nE "void [a-z]+;" src/components/sections/HeroSection.tsx src/components/ui/CommandBar.tsx
```
Expected: no matches. If Task 1's optional `void` block is still in place, delete it — Tasks 3–5 should have consumed every new prop/state.

- [ ] **Step 6.4: Confirm `/shapes` is untouched**

```
git -C /home/max/Projects/Proyect/Web/Proyect diff 07b7563..HEAD -- src/app/shapes/page.tsx
```
Expected: empty (no changes to `/shapes` since `07b7563`).

- [ ] **Step 6.5: Clean tree**

```
git -C /home/max/Projects/Proyect/Web/Proyect status
```
Expected: working tree clean.

---

## Self-review checklist (reviewer scan before declaring done)

- [ ] Every `/shapes` constant survives in production: `TYPING_START_DELAY_MS = 700`, `TYPING_CHAR_INTERVAL_MS = 10`, `questionAreaHeightPx = 0.15 * (baseOpenHeight + typingExtraHeight)`, `questionAreaSlideDeltaPx = questionAreaHeightPx + 12`, `SEND_GLIDE` reused for the new entry slide, `PLUS_RISE` unchanged.
- [ ] `TEST_ANSWER` in `HeroSection` is a byte-for-byte copy of the `/shapes` version (no transcription drift).
- [ ] Mentor wordmark unmounts on `hasAnswered` (not on `isAnswer`) — re-verify via grep: `git grep -n "AnimatePresence" src/components/sections/HeroSection.tsx`.
- [ ] Phase reset / full-clear paths: only `closeAll` clears `sentText` + `typedAnswer` + calls `stopTyping`. `resetToComposing` only flips phase. `handleAnswerReplace` only flips phase + sets composer + focus. `handleNewMessage` is unchanged.
- [ ] `chipsHidden = composerTyping || isAnswer || hasAnswered` — chip rail stays unmounted through follow-up composing.
- [ ] `boxIsTall = typingStarted || isAnswer || hasAnswered` — silhouette holds through the whole chat.
- [ ] `isStreamingRef` mirror exists in BOTH `HeroSection` (for paste) AND `CommandBar` (for drop). Both gate the answer-phase branch.
- [ ] Textarea bg is `bg-(--color-surface-1)` so the composer is opaque over the answer during follow-up composing.
- [ ] `+` button: spinner+stop when `isStreaming`, `+` otherwise. `pointerEvents` still gates on `isAnswer` only (not `isAnswer && !isStreaming`) so the stop click can land.
- [ ] Component-unmount cleanup: `useEffect(() => stopTyping, [stopTyping])` is in place so a leaked `setInterval` doesn't fire after unmount.
- [ ] Scrollbar CSS class is shared via combined selector list — `/shapes` still works, no duplication.
- [ ] `/shapes/page.tsx` is byte-identical to its state at the start of this port (`07b7563`).

## Execution

Plan complete. Save path: `docs/superpowers/plans/2026-06-04-port-chat-state-to-commandbar.md`.
