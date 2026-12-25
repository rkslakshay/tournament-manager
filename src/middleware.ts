import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy } from "@/lib/content-security-policy";

/**
 * Pages that show what people typed, or use admin codes, get a policy with a nonce of their own.
 * Next.js reads it from the request and marks its scripts. All other pages: next.config.ts.
 */
export function middleware(request: NextRequest): NextResponse {
  // The development server needs eval and inline styles.
  if (process.env.NODE_ENV !== "production") return NextResponse.next();
  const policy = contentSecurityPolicy({
    nonce: btoa(crypto.randomUUID()),
    // A club can show its table on its own website.
    framable: /^\/t\/[^/]+$/.test(request.nextUrl.pathname),
  });
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = { matcher: ["/t/:slug", "/t/:slug/admin", "/dashboard", "/new"] };
