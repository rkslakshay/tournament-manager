"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { claimedRole, mayDo } from "@/lib/roles";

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

/** Links made before codes moved to the fragment carry `?token=`; they still work. */
function tokenInAddress(): string | null {
  const url = new URL(window.location.href);
  return new URLSearchParams(url.hash.slice(1)).get("token") ?? url.searchParams.get("token");
}

/**
 * Take the token out of the address bar and the history. Not through the router: that asks the
 * server for the page again, and could draw it anew while a score was being typed. Only for an old
 * link, whose `?token=` the router would otherwise keep in its own notes about the page.
 */
function cleanAddress(router: ReturnType<typeof useRouter>): void {
  if (tokenInAddress() === null) return;
  const { pathname, searchParams, search } = new URL(window.location.href);
  if (!searchParams.has("token")) return window.history.replaceState(null, "", pathname + search);
  searchParams.delete("token");
  router.replace(`${pathname}?${searchParams}`.replace(/\?$/, ""), { scroll: false });
}

/**
 * The admin token for a tournament. The code in the admin link is moved into localStorage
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
  /** The admin link was replaced: use and remember the new token. */
  replace: (token: string) => void;
  /** Remove the token from this device. */
  forget: () => void;
} {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const router = useRouter();

  useEffect(() => {
    const read = () => {
      const fromUrl = tokenInAddress();
      if (!fromUrl) {
        setToken((current) => current ?? readAdminToken(slug));
        return;
      }
      if (readAdminToken(slug) === null) saveAdminToken(slug, fromUrl);
      setToken(fromUrl);
    };
    read();
    // Opening another link for the same page only changes the fragment; nothing reloads.
    const readAndClean = () => {
      read();
      cleanAddress(router);
    };
    window.addEventListener("hashchange", readAndClean);
    return () => window.removeEventListener("hashchange", readAndClean);
  }, [slug, router]);

  // Only once the token is known, one drawing later: on the first, the App Router has yet to take
  // over the history and would write the old address back.
  useEffect(() => {
    if (token) cleanAddress(router);
  }, [token, router]);

  const confirm = useCallback(() => {
    if (!token) return;
    const stored = readAdminToken(slug);
    // An owner who tries the link of a helper must not lose their own by it.
    if (stored && !mayDo(claimedRole(token), claimedRole(stored))) return;
    if (stored !== token) saveAdminToken(slug, token);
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

  const replace = useCallback(
    (next: string) => {
      saveAdminToken(slug, next);
      setToken(next);
    },
    [slug],
  );

  return { token, confirm, reject, replace, forget };
}
