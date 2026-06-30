import { Logo } from "./Logo";
import { SignInGhost } from "./SignInGhost";

/** Fixed top bar.
 *   Logo (app.ai) — LEFT
 *   SignInGhost   — RIGHT (deliberately quiet, premium feel)
 *
 * Padding from the φ scale — top + horizontal both `--spacing-phi-2`.
 * Sits above all content (z-50). Intentionally NOT bordered or backdrop-
 * blurred — depth on the canvas comes from the hero itself. */
export function SiteHeader() {
  return (
    <header className="cmps-site-header pointer-events-none fixed inset-x-0 top-0 z-50 px-phi-2 pt-phi-2">
      <div className="pointer-events-auto flex items-center justify-between">
        <Logo />
        <SignInGhost />
      </div>
    </header>
  );
}
