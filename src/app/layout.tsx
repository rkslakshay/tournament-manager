import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import type { ReactNode } from "react";
import { HorizontalLogo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";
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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 dark:focus:bg-slate-900"
        >
          Skip to content
        </a>
        <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
          <nav
            className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2"
            aria-label="Main"
          >
            <Link href="/" aria-label="Podium, home">
              <HorizontalLogo className="h-9 w-auto sm:h-11" />
            </Link>
            <div className="flex items-center gap-6">
              <Link
                href="/competitions"
                className="hidden text-sm font-semibold underline-offset-4 hover:underline sm:inline"
              >
                Real competitions
              </Link>
              <Link href="/new" className={buttonClass()}>
                Create tournament
              </Link>
            </div>
          </nav>
        </header>
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="border-t border-slate-200 dark:border-slate-800">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-slate-600 dark:text-slate-300">
            <p>Podium runs tournaments of any shape, for free.</p>
            <p>
              <a
                href="https://github.com/rkslakshay/tournament-manager"
                className="underline underline-offset-2 hover:text-accent-700 dark:hover:text-accent-500"
              >
                Source code
              </a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
