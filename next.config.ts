import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const config: NextConfig = {
  output: "standalone",
  // Lets a second dev server run beside the production build without sharing .next (NEXT_DIST_DIR=.next-dev).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  serverExternalPackages: ["qrcode"],
  // Record attachments (10 MB) and CSV imports (5 MB) are uploaded through server actions.
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  async headers() {
    // Web forms (/f/…) may be embedded on the customer's own site; every other page refuses framing.
    const embeddable = [...securityHeaders.filter((h) => h.key !== "X-Frame-Options"), { key: "Content-Security-Policy", value: "frame-ancestors *" }];
    return [
      { source: "/((?!f/).*)", headers: securityHeaders },
      { source: "/f/:path*", headers: embeddable },
    ];
  },
};

export default config;
