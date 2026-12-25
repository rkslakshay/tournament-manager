"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api-client";
import type { PublicView } from "@/lib/public-view";

export type LiveMode = "connecting" | "live" | "polling";

const POLL_MS = 10_000;
/**
 * Safety re-sync while SSE is connected. With several server instances (e.g. serverless), an
 * event published on one instance does not reach streams held by another; this bounds the delay.
 */
const LIVE_RESYNC_MS = 30_000;
const DEBOUNCE_MS = 250;
/** Consecutive SSE errors without a successful open before falling back to polling. */
const MAX_SSE_ERRORS = 3;

/**
 * Keep a tournament view fresh. Subscribes to `/api/t/:slug/events` and refetches the whole view
 * whenever something changes: always the full current state, never a patch, so missed events
 * cannot leave the page wrong. Also refetches each time it starts listening.
 * If SSE is unavailable or keeps failing, polls every 10 seconds instead.
 *
 * A hidden tab disconnects, and catches up when it is shown again: tabs left open in the
 * background would otherwise keep the server and database awake and use up a free hosting plan.
 */
export function useLiveView(initialView: PublicView): {
  view: PublicView;
  /** Show this view; an answer that was asked for earlier no longer replaces it. */
  setView: (view: PublicView) => void;
  /** Ask again. Without an answer the last good view stays. */
  refresh: () => Promise<void>;
  mode: LiveMode;
  /** The organizer has removed the tournament. */
  removed: boolean;
} {
  const slug = initialView.tournament.slug;
  const [view, show] = useState(initialView);
  const [mode, setMode] = useState<LiveMode>("connecting");
  const [removed, setRemoved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const asked = useRef(0);
  const shown = useRef(0);

  const showAs = useCallback((number: number, answer: PublicView) => {
    // On a bad connection an older answer can arrive after a newer one.
    if (number < shown.current) return;
    shown.current = number;
    show(answer);
  }, []);
  const setView = useCallback((next: PublicView) => showAs(++asked.current, next), [showAs]);

  const refresh = useCallback(async () => {
    const mine = ++asked.current;
    try {
      showAs(mine, await apiFetch<PublicView>(`/api/t/${slug}`));
    } catch (error) {
      if (error instanceof ApiError && error.code === "NOT_FOUND") setRemoved(true);
      // Otherwise keep showing the last good view; the next event or poll will try again.
    }
  }, [slug, showAs]);

  const scheduleRefresh = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void refresh(), DEBOUNCE_MS);
  }, [refresh]);

  useEffect(() => {
    if (removed) return;
    let source: EventSource | null = null;
    let interval: ReturnType<typeof setInterval> | undefined;
    let errors = 0;

    const disconnect = () => {
      source?.close();
      source = null;
      clearInterval(interval);
    };

    const startPolling = () => {
      disconnect();
      setMode("polling");
      interval = setInterval(() => void refresh(), POLL_MS);
    };

    const connect = () => {
      if (typeof EventSource === "undefined") return startPolling();
      errors = 0;
      interval = setInterval(() => void refresh(), LIVE_RESYNC_MS);
      source = new EventSource(`/api/t/${slug}/events`);
      source.onopen = () => {
        errors = 0;
        setMode("live");
        // Also the first time: a change may have come between making the page and listening.
        scheduleRefresh();
      };
      source.addEventListener("match_updated", scheduleRefresh);
      source.addEventListener("tournament_updated", scheduleRefresh);
      source.addEventListener("tournament_removed", scheduleRefresh);
      source.onerror = () => {
        errors += 1;
        if (errors >= MAX_SSE_ERRORS || source?.readyState === EventSource.CLOSED) startPolling();
      };
    };

    const onVisibilityChange = () => {
      disconnect();
      if (timer.current) clearTimeout(timer.current);
      if (document.visibilityState === "hidden") return;
      scheduleRefresh();
      connect();
    };
    if (document.visibilityState !== "hidden") connect();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      disconnect();
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [slug, refresh, scheduleRefresh, removed]);

  return { view, setView, refresh, mode, removed };
}
