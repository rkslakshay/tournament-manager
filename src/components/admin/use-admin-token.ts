"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const PREFIX = "tm-admin-token:";
const storageKey = (slug: string) => `${PREFIX}${slug}`;

/** Remember an admin token on this device. */
export function saveAdminToken(slug: string, token: string): void {
  try {
    localStorage.setItem(storageKey(slug), token);
  } catch {
    // Storage can be unavailable (private mode); the token still works for this visit.
  }
}

/** Slugs of the tournaments this device can manage. */
export function managedSlugs(): string[] {
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .map((key) => key.slice(PREFIX.length));
  } catch {
    return [];
  }
}

function readAdminToken(slug: string): string | null {
  try {
    return localStorage.getItem(storageKey(slug));
  } catch {
    return null;
  }
}

/**
 * The admin token for a tournament. A `?token=` from the admin link is moved into localStorage
 * and removed from the address bar, so it does not linger in history or get shared by accident.
 * If this device already holds a different token, that one is kept until the new one has worked
 * (`confirm`), so a wrong link cannot lock the organizer out.
 * `undefined` while loading, `null` when there is no token.
 */
export function useAdminToken(slug: string): {
  token: string | null | undefined;
  /** The server accepted the token: remember it. */
  confirm: () => void;
  /** The server refused the token. Returns true if this device had another one to go back to. */
  reject: () => boolean;
  /** Remove the token from this device. */
  forget: () => void;
} {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get("token");
    if (fromUrl) {
      if (readAdminToken(slug) === null) saveAdminToken(slug, fromUrl);
      url.searchParams.delete("token");
      // Through the router: a raw history.replaceState here is undone when the App Router
      // records its own initial history entry after child effects have run.
      router.replace(`${pathname}${url.search}`, { scroll: false });
      setToken(fromUrl);
      return;
    }
    setToken((current) => current ?? readAdminToken(slug));
  }, [slug, router, pathname]);

  const confirm = useCallback(() => {
    if (token && readAdminToken(slug) !== token) saveAdminToken(slug, token);
  }, [slug, token]);

  const forget = useCallback(() => {
    try {
      localStorage.removeItem(storageKey(slug));
    } catch {
      // Nothing stored to remove.
    }
    setToken(null);
  }, [slug]);

  const reject = useCallback(() => {
    const stored = readAdminToken(slug);
    if (stored === null || stored === token) {
      forget();
      return false;
    }
    setToken(stored);
    return true;
  }, [slug, token, forget]);

  return { token, confirm, reject, forget };
}
