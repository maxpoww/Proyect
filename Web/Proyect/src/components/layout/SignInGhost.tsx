/** Top-right "Sign in" — premium / hidden-in-plain-sight treatment.
 *
 * Sentence-case, ~13px regular weight. Rendered as an inert <span> with
 * aria-disabled until Phase 1 wires the auth route (CLAUDE.md §4) —
 * otherwise it links to /sign-in which 404s. */
export function SignInGhost() {
  return (
    <button
      type="button"
      disabled
      title="Sign in — coming soon"
      className="inline-flex h-[44px] cursor-not-allowed select-none items-center bg-transparent px-1 text-[14px] font-medium tracking-tight text-(--color-ink-soft) opacity-90"
    >
      Sign in
    </button>
  );
}
