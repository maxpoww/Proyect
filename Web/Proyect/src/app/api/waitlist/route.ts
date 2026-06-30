import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

/** Waitlist signup — Phase 0 endpoint.
 *
 * v1 validates the payload shape with Zod and returns 501 Not Implemented
 * until the Supabase target is wired. Picking the persistence target is a
 * design decision (per CLAUDE.md section 4, "Phase 0 scoping"); once the
 * decision is made, replace the TODO block with the actual insert call —
 * everything around it (validation, error shape, response contract) is
 * already in place.
 */

/** Exported for unit testing — keeps the validation contract verifiable
 * without booting the edge runtime. */
export const PayloadSchema = z.object({
  email: z.string().email().max(254),
  // Future: door preference, price-tier preference, source attribution, etc.
});

export const runtime = "edge";

// --- Rate limit ---
// Module-level token-bucket keyed by client IP. Persists per edge isolate;
// when the deploy spans multiple regions/replicas this becomes per-replica
// (good enough for Phase 0; swap for Upstash/Redis when persistence lands).
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_HITS = 5;
const hits = new Map<string, number[]>();

function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() ?? "unknown";
  return req.headers.get("x-real-ip") ?? "unknown";
}

function rateLimit(ip: string): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const recent = (hits.get(ip) ?? []).filter((t) => t > cutoff);
  if (recent.length >= RATE_MAX_HITS) {
    const oldest = recent[0] ?? now;
    return { ok: false, retryAfterSec: Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000) };
  }
  recent.push(now);
  hits.set(ip, recent);
  return { ok: true };
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const gate = rateLimit(clientIp(req));
  if (!gate.ok) {
    return NextResponse.json(
      { error: "rate_limited", retryAfterSec: gate.retryAfterSec },
      { status: 429, headers: { "Retry-After": String(gate.retryAfterSec) } },
    );
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = PayloadSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_failed", issues: parsed.error.flatten() },
      { status: 422 },
    );
  }

  // TODO(phase-0): Wire the persistence target chosen during design
  // (Supabase row, Resend audience, plain SMTP, or a flat file).
  // Until then, surface a clear 501 so the form's failure state is testable.
  return NextResponse.json(
    { error: "not_implemented", message: "Persistence target not yet wired." },
    { status: 501 },
  );
}
