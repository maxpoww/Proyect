/** Wordmark — "app.ai", 36px. "app" reads in --color-ink-medium so the
 * mark feels alive; ".ai" muted to --color-ink-mute to distinguish brand
 * from TLD-meaning without making it feel decorative. Lowercase, weight
 * just above regular, opacity-75 to keep it quiet against the hero. */
export function Logo() {
  return (
    <a
      href="/"
      aria-label="app.ai — home"
      className="inline-flex h-[56px] select-none items-center text-[36px] font-medium leading-none tracking-[-0.025em] text-(--color-ink) opacity-75"
    >
      <span className="text-(--color-ink-soft)">app</span>
      <span className="text-(--color-ink-mute)">.ai</span>
    </a>
  );
}
