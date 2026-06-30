"use client";

import Lenis from "lenis";
import { createContext, useContext, useEffect, useRef, useState } from "react";

/** Smooth-scroll context. `null` until the Lenis instance mounts, or
 * permanently `null` when `prefers-reduced-motion` is set — consumers
 * MUST handle the null case (fall back to native `scrollIntoView` etc.). */
const LenisContext = createContext<Lenis | null>(null);

export const useLenis = (): Lenis | null => useContext(LenisContext);

export function LenisProvider({ children }: { children: React.ReactNode }) {
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const instance = new Lenis({
      duration: 1.2,
      // Quintic ease-out (polynomial form — matches the feel of the CSS
      // cubic-bezier(0.25, 0.1, 0.25, 1) used elsewhere).
      easing: (t) => 1 - (1 - t) ** 5,
      lerp: 0.1,
      smoothWheel: true,
    });

    setLenis(instance);

    const raf = (time: number) => {
      instance.raf(time);
      rafRef.current = requestAnimationFrame(raf);
    };
    rafRef.current = requestAnimationFrame(raf);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      instance.destroy();
      setLenis(null);
    };
  }, []);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}
