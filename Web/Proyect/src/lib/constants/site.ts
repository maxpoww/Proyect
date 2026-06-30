/** Site-wide constants. Brand name = "Mentor" (matches the wordmark
 * on the hero). */

export const SITE = {
  name: "Mentor",
  shortName: "Mentor",
  tagline: "The smartest advisor you'll ever have. And it works for you.",
  description:
    "An AI agent for the college journey — two doors, one financial guardian, your family in the loop.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  locale: "en-US",
} as const;

export const NAV = {
  // Hick's law — ≤5 primary items
  primary: [
    { label: "How it works", href: "#how-it-works" },
    { label: "Financial guardian", href: "#guardian" },
    { label: "For families", href: "#families" },
    { label: "Pricing", href: "#pricing" },
  ],
} as const;
