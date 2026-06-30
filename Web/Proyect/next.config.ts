import type { NextConfig } from "next";

/** Baseline security headers — applied to all responses. CSP is
 * intentionally omitted; tightening it requires per-environment tuning
 * (Next dev HMR needs 'unsafe-eval', framer-motion uses inline styles).
 * Add a CSP under `headers()` once the asset surface stabilizes. */
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  // HSTS — only meaningful over HTTPS; harmless on http://localhost.
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
];

const nextConfig: NextConfig = {
  // Separate build output dir so `next build` doesn't clobber a running
  // `next dev`'s manifests in `.next/`. Set via the npm scripts below.
  distDir: process.env.NEXT_BUILD_DIR ?? ".next",
  reactStrictMode: true,
  poweredByHeader: false,

  // Allow phone-on-LAN testing against `next dev` — without this, Next 15+
  // blocks cross-origin requests to /_next/* from the host the browser used,
  // and client components silently fail to hydrate.
  allowedDevOrigins: ["192.168.1.152"],

  images: {
    formats: ["image/avif", "image/webp"],
  },

  experimental: {
    optimizePackageImports: ["framer-motion"],
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
    ];
  },
};

export default nextConfig;
