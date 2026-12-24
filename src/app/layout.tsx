import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import type { ReactNode } from "react";
import { CompactLogo } from "@/components/logo";
import { SiteHeader } from "@/components/site-header";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Self-hosted (SIL Open Font License), so pages never call a font service.
const archivo = localFont({
  src: "../fonts/archivo.woff2",
  weight: "100 900",
  variable: "--font-archivo",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

export const metadata: Metadata = {
  title: { default: "Podium: run any tournament", template: "%s | Podium" },
  applicationName: "Podium",
  description:
    "Design and run any tournament: leagues, groups, knockouts, Swiss or your own mix of stages, with live standings and brackets.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
};

const FOOTER = [
  [
    ["/new", "Start a tournament"],
    ["/dashboard", "Organizer dashboard"],
  ],
  [
    ["/competitions", "Formats of real competitions"],
    ["/privacy", "Privacy and contact"],
    ["https://github.com/rkslakshay/tournament-manager", "Source code"],
  ],
] as const;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The script sets data-theme before React takes over.
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-control focus:bg-surface focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="border-t border-line bg-surface">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-6 px-4 py-10 text-sm sm:grid-cols-[1fr_auto_auto] sm:gap-x-12">
            <div className="flex items-center gap-4 max-sm:col-span-2">
              <CompactLogo className="size-12" />
              <p className="max-w-xs text-soft">Podium runs tournaments of any shape, for free.</p>
            </div>
            {FOOTER.map((links, i) => (
              <ul key={i} className="space-y-1">
                {links.map(([href, label]) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="inline-block py-1.5 text-soft underline-offset-4 transition-colors hover:text-fg hover:underline"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </footer>
      </body>
    </html>
  );
}
