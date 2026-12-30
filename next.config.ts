import type { NextConfig } from "next";
import { contentSecurityPolicy } from "./src/lib/content-security-policy";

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
        // Also keeps other sites from putting a page in an invisible frame and borrowing the
        // organizer's clicks. src/middleware.ts replaces it on pages that show what people typed.
        // The development server needs eval and inline styles, so it goes without.
        ...(process.env.NODE_ENV === "production"
          ? [{ key: "Content-Security-Policy", value: contentSecurityPolicy() }]
          : []),
      ],
    },
    // Shared by link, not listed: names of players may be in there. A robots.txt that forbids these
    // pages would hide this very header from search engines.
    ...["/t/:path*", "/api/:path*"].map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex" }],
    })),
  ],
};

export default nextConfig;
