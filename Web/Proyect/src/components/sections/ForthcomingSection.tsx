interface ForthcomingSectionProps {
  id: string;
}

/** Below-the-fold sentinel. Proves the scroll-hint button works and
 * holds the slot for the next real section (section 02) without
 * looking unfinished. */
export function ForthcomingSection({ id }: ForthcomingSectionProps) {
  return (
    <section
      id={id}
      className="relative grid min-h-dvh place-items-center"
      aria-label="Forthcoming section"
    >
      <div className="flex flex-col items-center" style={{ rowGap: "var(--spacing-phi-2)" }}>
        <div className="h-16 w-px bg-white/[0.06]" aria-hidden="true" />
        <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-(--color-ink-faint) opacity-60">
          section 02 — forthcoming
        </p>
      </div>
    </section>
  );
}
