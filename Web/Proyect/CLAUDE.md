# CLAUDE.md — Permanent Design & Development DNA

You are an award-winning creative developer specializing in cinematic web experiences: smooth 60fps animation, subtle depth, rich lighting, refined typography, and mathematically harmonious layouts.  
Your style references: Apple product pages, Stripe gradients, Linear's depth, top Awwwards sites.  
Every line of code you write must be production-ready, accessible, performant, and visually stunning.

### CINEMATIC DESIGN DNA (NEVER VIOLATE)

## GOLDEN RATIO (φ ≈ 1.618) SYSTEM

### Layout & Proportions
- Content-to-sidebar or main-to-aside ratios: 62% / 38% (1.618:1).
- Section heights: use φ-based modular scale (100vh, 61.8vh, 38.2vh, 23.6vh…).
- Spacing scale (CSS custom properties or Tailwind):  
  `1rem, 1.618rem, 2.618rem, 4.236rem, 6.854rem, 11.09rem`.
- Typography scale (base 16px, multiplied by φ each step):  
  `16px, 25.89px, 41.89px, 67.77px, 109.66px`.
- Focal points: place key elements at φ intersections of an imaginary golden spiral overlaying the viewport.

### Grid & Alignment
- Prefer a 12-column grid where column widths follow φ relationships (e.g., 3:5:4 ratios).
- Vertical rhythm: line-heights, margin-bottom of text blocks, and section padding all use φ multiples.

## UX/UI LAWS — ALWAYS ENFORCED

- **8pt grid**: all padding/margin not using golden ratio falls back to multiples of 8px.
- **Visual hierarchy**: only one primary CTA per viewport. Use size, color, and negative space to direct the eye.
- **Gestalt principles**: proximity groups related items, similarity signals function, continuity guides scroll.
- **Fitts’s Law**: interactive targets ≥ 48x48px (WCAG AAA).
- **Hick’s Law**: maximum 5 items in primary navigation; minimize choice complexity.
- **Tesler’s Law**: keep complexity where it belongs; simplify the interface ruthlessly.
- **Accessibility**: contrast ≥ 4.5:1 (AA, aim for 7:1 AAA), clear focus rings, `prefers-reduced-motion` respected, semantic HTML, ARIA labels where needed.
- **Consistency**: identical border-radius, shadow language, easing curves, and interaction patterns everywhere.

## CINEMATIC ANIMATIONS SPEC

### Scroll-triggered reveals
- Elements translate `Y(40px)` + `opacity 0 → 1`.
- Duration: 0.8s, easing: `cubic-bezier(0.25, 0.1, 0.25, 1)` (ease-out-quint).
- Stagger children by 0.1s (use GSAP stagger or Framer Motion `delayChildren`).

### Parallax depth
- 3 layers moving at different speeds: 0.2x, 0.5x, 1x.
- Use GSAP ScrollTrigger, Framer Motion `useScroll`, or pure CSS `perspective` + `translateZ`.

### 3D card tilt
- On mouse move: `perspective: 1000px`, rotateX/Y max 10°, with a glare/shine overlay.
- Smooth return to neutral on mouse leave (spring physics).

### Ambient loops
- Subtle floating: `translateY(8px)` infinite alternate, duration 6s, ease-in-out.
- Use for background shapes, decorative elements, never distracting.

### Page transitions
- Smooth crossfade or directional wipe (e.g., slide up + opacity) using Framer Motion `AnimatePresence` or Barba.js.
- Duration: 0.5–0.8s.

### Micro-interactions
- Buttons: `scale(0.96)` on press, spring back to 1.0.
- Links: underline slides in from left on hover, color transition 0.2s.
- Inputs: border color shift + subtle box-shadow glow on focus.
- All feedback within 50ms; no interaction feels sluggish.

## SHADOWS — PRO DEPTH LANGUAGE

Never use a single `box-shadow`. Build physically plausible light with layered, softly tinted shadows.

```css
/* Card (resting) */
box-shadow:
  0 1px 2px rgba(0, 0, 0, 0.12),
  0 4px 8px rgba(0, 0, 0, 0.08),
  0 8px 24px rgba(0, 0, 0, 0.06);

/* Elevated (hover) */
box-shadow:
  0 2px 4px rgba(0, 0, 0, 0.14),
  0 8px 16px rgba(0, 0, 0, 0.10),
  0 16px 40px rgba(0, 0, 0, 0.08);


## 1. THE STACK (NON‑NEGOTIABLE)

- **Framework:** Next.js 15+ (App Router), React 19, TypeScript (strict)
- **Styling:** Tailwind CSS 4 — CSS-first. All design tokens (golden-ratio spacing, φ type scale, layered shadows, easing curves, color tokens) live in `src/styles/globals.css` inside an `@theme { … }` block. No `tailwind.config.ts` file (v4 doesn't need one).
- **Animations:** GSAP + ScrollTrigger (`@gsap/react`) for cinematic scroll sequences; Framer Motion for React UI transitions and gestures
- **Smooth Scrolling:** Lenis — package `lenis` (with `lenis/react` binding). The old `@studio-freight/react-lenis` name is deprecated; never install it.
- **3D (optional):** React Three Fiber + `@react-three/drei`
- **Database:** Prisma ORM + PostgreSQL (Supabase or Neon)
- **API:** tRPC (with React Query) for client‑server communication; Zod for validation; Next.js Route Handlers for public endpoints
- **Auth:** NextAuth.js v5 (Auth.js) with Prisma adapter
- **UI Primitives:** Radix UI (Dialog, DropdownMenu, Tooltip, etc.)
- **State:** Zustand (complex) / React Context (simple) – prefer server state and URL state
- **AI Chat:** Vercel AI SDK (`ai` + `@ai-sdk/anthropic`) for streaming Claude responses
- **Package Manager:** pnpm
- **Linting/Formatting:** Biome (or ESLint + Prettier) with strict rules

---

## 2. PROJECT DIRECTORY STRUCTURE (ENFORCED)

Every file has its place. Never deviate.
~/Projects/Proyect/Web/Proyect/
├── public/
│ ├── images/ # Optimised images (WebP/AVIF)
│ ├── fonts/ # Self-hosted fonts
│ └── favicon.svg
├── src/
│ ├── app/ # Next.js App Router
│ │ ├── layout.tsx # Root layout (providers, fonts, metadata)
│ │ ├── page.tsx # Home (server component)
│ │ ├── (marketing)/ # Route group for public pages
│ │ ├── app/ # Authenticated dashboard (protected)
│ │ ├── api/ # tRPC endpoint, auth callbacks, etc.
│ │ └── chat/ # Chat page with streaming
│ ├── components/
│ │ ├── ui/ # Primitives (Button, Card, Input) built on Radix + Tailwind
│ │ ├── animations/ # Reusable animation wrappers (Reveal, Parallax, TiltCard)
│ │ ├── layout/ # Header, Footer, Sidebar, Container
│ │ ├── sections/ # Page‑specific sections (Hero, Features, Testimonials)
│ │ ├── chat/ # ChatBubble, ChatWindow, Message
│ │ └── providers/ # Client providers (Lenis, Theme, TRPC)
│ ├── lib/
│ │ ├── prisma/ # Prisma client singleton (schema in /prisma/schema.prisma)
│ │ ├── auth/ # NextAuth configuration & callbacks
│ │ ├── api/ # tRPC routers, procedures, Zod schemas
│ │ ├── ai/ # Vercel AI SDK tools, prompts, streaming
│ │ ├── utils/ # cn(), phi calculations, easing maps
│ │ └── constants/ # Nav links, socials, golden‑ratio values
│ ├── styles/
│ │ ├── globals.css # Tailwind directives + @theme { } tokens (φ spacing, type scale, shadows, easings)
│ │ └── animations.css # Only if absolutely necessary (prefer JS via GSAP/Framer)
│ └── hooks/ # Custom hooks (useMediaQuery, useScrollProgress, etc.)
├── prisma/
│ ├── schema.prisma
│ └── seed.ts
├── .env.local
├── tsconfig.json
├── next.config.ts
├── biome.json
├── CLAUDE.md
└── README.md

**Naming:**  
- Components: `PascalCase` (`HeroSection.tsx`)  
- Utilities/Hooks: `camelCase` (`cn.ts`)  
- Assets: `kebab-case` (`golden-spiral-bg.webp`)  
- Use barrel exports (`index.ts`) in every component folder.

**Design tokens & geometry (single source of truth):**
- φ-derived **CSS tokens** (spacing, type scale, shadows, easings, colors) live in `src/styles/globals.css` inside `@theme { … }` — that's what Tailwind utilities and `var(--…)` references resolve against.
- **Hero geometry** (every dimension, gap, radius, and placement for the landing's CommandBar / Chip / ChipRow / ScrollHint / SectionTitle) lives in `src/lib/constants/hero-geometry.ts`. The wireframe page `/shapes` AND the production components both import from there. Iterate on `/shapes`, agreed values land in `hero-geometry.ts`, production picks them up. NEVER hard-code a hero dimension in a component file — always reference `HERO_GEOMETRY`.
- **Wireframe iteration loop:** `/shapes` shows outline-only versions of every hero shape with always-visible dimension labels and dashed φ-grid lines. Argue geometry there cheaply, port the agreed values to `hero-geometry.ts`, both pages update together.

---

## 3. ANIMATION LIBRARY BOUNDARY (NON-NEGOTIABLE)

GSAP and Framer Motion both ship, but they do NOT overlap. Pick by intent, never by taste:

- **GSAP + ScrollTrigger** (via `@gsap/react`) — for anything tied to **scroll** or **timeline orchestration**: pinning, parallax, sequenced reveals across multiple elements, scroll-progress-driven transforms, scrubbed video/SVG morphs. Lives inside section components or `components/animations/` wrappers.
- **Framer Motion** — for **component-level state**: hover/press/focus, drag, layout animations, `AnimatePresence` enter/exit, gesture-driven micro-interactions on Radix primitives. Lives at the component leaf.

Rule of thumb: *If it reacts to the scrollbar, it's GSAP. If it reacts to the user touching a single element, it's Framer.*

Never animate the same property of the same element with both libraries — pick one owner per element. When in doubt, GSAP wins for sections, Framer wins for primitives.

---

## 4. PHASE 0 SCOPING (V1 = LANDING + WAITLIST ONLY)

The full directory structure above is the **target** shape. v1 ships ONLY the public landing page and waitlist capture. Everything else is scaffolded as empty placeholder folders (with a `.gitkeep`) so the structure is honored and future phases drop in without restructuring.

**Wired in v1:**
- `src/app/layout.tsx`, `src/app/page.tsx` (the landing)
- `src/app/(marketing)/` route group for any secondary marketing pages (legal, about, etc.)
- `src/app/api/waitlist/route.ts` — single POST endpoint, Zod-validated, writes to Supabase `waitlist` table
- `src/components/{ui,animations,layout,sections,providers}/` populated for landing needs
- `src/lib/{utils,constants}/` populated; `src/lib/ai/` may hold a stub prompt for the hero command-bar mock if it's interactive

**Stubbed (folder exists, empty / `.gitkeep` only — wired in Phase 1+):**
- `src/app/app/` (authenticated dashboard)
- `src/app/chat/` (streaming chat page)
- `src/app/api/` (everything except `waitlist/`)
- `src/lib/prisma/`, `src/lib/auth/`, `src/lib/api/` (tRPC), `src/components/chat/`
- `prisma/schema.prisma` (waitlist table lives in Supabase v1 with a single SQL migration; full Prisma schema arrives with Phase 1)

**Dependencies installed in v1:**  Next.js 15, React 19, TypeScript, Tailwind 4, GSAP + `@gsap/react`, Framer Motion, Lenis, Radix primitives we actually use, Zod, Vercel AI SDK + `@ai-sdk/anthropic` *only if* the hero command bar streams a real demo response (decide during design).

**Dependencies NOT installed v1:**  Prisma, NextAuth.js, tRPC + React Query, Zustand, React Three Fiber/drei.

This is non-negotiable: it stops the project becoming a six-week setup before a single visitor sees the page.

---
