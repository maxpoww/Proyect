import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Canonical class-composition helper. `clsx` for conditionals, `twMerge`
 * to resolve conflicting Tailwind classes (later wins as if specificity
 * were source-order, which is what a designer expects). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
