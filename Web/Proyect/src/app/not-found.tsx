import Link from "next/link";
import { SITE } from "@/lib/constants/site";

/** Branded 404 — covers /sign-in (Phase-1 stub) and the prod-gated dev
 * routes (/logo, /shapes). Quiet treatment that matches the hero canvas. */
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-phi-2 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-(--color-ink-faint)">404</p>
      <h1 className="mt-phi-1 text-[clamp(2.5rem,6vw,4rem)] font-black leading-none tracking-tight text-(--color-brand)">
        not found
      </h1>
      <p className="mt-phi-2 max-w-md text-(--color-ink) text-balance">
        That page isn&apos;t wired yet. The {SITE.shortName} agent is still being built.
      </p>
      <Link
        href="/"
        className="mt-phi-3 inline-flex h-[44px] items-center px-phi-2 text-sm font-medium text-(--color-ink-bright) underline underline-offset-4 transition-opacity duration-[250ms] [transition-timing-function:var(--ease-out-quint)] hover:opacity-80"
      >
        Back home
      </Link>
    </main>
  );
}
