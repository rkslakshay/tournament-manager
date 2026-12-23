"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/icon";
import { HorizontalLogo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";
import { useSlide } from "@/components/use-slide";
import { restoreTheme, toggleTheme } from "@/lib/theme";

const LINKS = [
  ["/dashboard", "Dashboard"],
  ["/competitions", "Real competitions"],
] as const;

const iconButton =
  "inline-flex size-11 items-center justify-center rounded-control text-soft transition hover:bg-sunken hover:text-fg active:scale-95";

/** The bar on every page. On phones the links move into a menu. */
export function SiteHeader() {
  const path = usePathname();
  const menu = useRef<HTMLDivElement>(null);
  const links = useSlide<HTMLDivElement>(path);
  useEffect(restoreTheme, [path]);
  const current = (href: string) => (path.startsWith(href) ? "page" : undefined);
  return (
    // Sticks on wide screens only: phones need the height, and have their own sticky tabs.
    <header className="z-30 border-b border-line bg-surface/90 backdrop-blur-md lg:sticky lg:top-0">
      <nav
        className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4"
        aria-label="Main"
      >
        <Link href="/" aria-label="Podium, home" className="shrink-0 py-2">
          <HorizontalLogo className="h-9 w-auto sm:h-11" />
        </Link>
        <div ref={links} className="flex items-center gap-1 sm:gap-2">
          {LINKS.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={current(href)}
              className="underlined hidden h-15 items-center px-3 text-sm font-semibold text-soft transition-colors hover:text-fg aria-[current]:text-fg md:inline-flex"
            >
              {label}
            </Link>
          ))}
          <button
            type="button"
            onClick={(event) => toggleTheme(event.currentTarget)}
            aria-label="Switch between light and dark"
            title="Switch between light and dark"
            className={iconButton}
          >
            <Icon name="moon" className="size-5 animate-turn dark:hidden" />
            <Icon name="sun" className="hidden size-5 animate-turn dark:block" />
          </button>
          <Link
            href="/new"
            className={buttonClass("primary", "md", "max-sm:hidden")}
            aria-current={current("/new")}
          >
            Create tournament
          </Link>
          <button
            type="button"
            popoverTarget="site-menu"
            aria-label="Menu"
            className={`${iconButton} md:hidden`}
          >
            <Icon name="menu" />
          </button>
        </div>
        <div
          ref={menu}
          id="site-menu"
          popover="auto"
          // Chosen: the page changes underneath, so the menu gets out of the way.
          onClick={() => menu.current?.hidePopover()}
          className="fixed inset-x-3 top-16 bottom-auto m-0 w-auto rounded-panel border border-line bg-surface p-3 text-fg shadow-lift backdrop:bg-black/40"
        >
          <ul className="stagger space-y-1">
            {LINKS.map(([href, label]) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={current(href)}
                  className="flex min-h-12 items-center rounded-control px-4 font-semibold hover:bg-sunken aria-[current]:bg-accent-soft aria-[current]:text-accent"
                >
                  {label}
                </Link>
              </li>
            ))}
            <li className="pt-2">
              <Link href="/new" className={buttonClass("gold", "lg", "w-full")}>
                Create tournament
              </Link>
            </li>
          </ul>
        </div>
      </nav>
    </header>
  );
}
