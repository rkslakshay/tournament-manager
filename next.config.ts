import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // E2E runs its own server next to `npm run dev`; a separate build directory keeps them apart.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  poweredByHeader: false,
  // Vercel ships only the files a route is seen to need, and it does not see this one being read.
  outputFileTracingIncludes: {
    "/t/*/opengraph-image": ["./public/brand/podium-horizontal-small.png"],
  },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
    // Shared by link, not listed: names of players may be in there. A robots.txt that forbids these
    // pages would hide this very header from search engines.
    ...["/t/:path*", "/api/:path*"].map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex" }],
    })),
    // Another site must not put these in an invisible frame and borrow the organizer's clicks.
    // Public pages may be shown inside a club's own website.
    ...["/new", "/t/:slug/admin"].map((source) => ({
      source,
      headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" }],
    })),
  ],
};

export default nextConfig;
