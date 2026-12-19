"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { ShareButton } from "@/components/share-button";
import { TournamentHeader } from "@/components/tournament-header";
import { useLiveView } from "@/components/use-live-view";
import { apiFetch, ApiError } from "@/lib/api-client";
import type { PublicView } from "@/lib/public-view";
import { DeviceAccess } from "./device-access";
import { FormatPanel } from "./format-panel";
import { ResultsPanel } from "./results-panel";
import { SchedulePanel } from "./schedule-panel";
import { StartPanel } from "./start-panel";
import { TeamManager } from "./team-manager";
import { TeamNames } from "./team-names";
import { useAdminToken } from "./use-admin-token";

/** "success" fades after a few seconds; "keep" (it says how to undo) and "error" stay. */
type Tone = "success" | "keep" | "error";
type ApiOptions = { method?: string; body?: unknown };

/** Helpers shared by the admin panels. */
export interface AdminActions {
  busy: boolean;
  /** Call an admin endpoint under `/api/t/:slug/`. */
  api: <T = unknown>(path: string, options?: ApiOptions) => Promise<T>;
  /**
   * Run a write, then refresh the view. Shows `success` or the API error message.
   * Returns false when it failed.
   */
  run: (write: () => Promise<unknown>, success: string, tone?: Tone) => Promise<boolean>;
  setView: (view: PublicView) => void;
  /** Reload the view from the server. */
  refresh: () => Promise<void>;
  notify: (message: string, tone?: Tone) => void;
}

export function AdminApp({ initialView }: { initialView: PublicView }) {
  const slug = initialView.tournament.slug;
  const { token, confirm, reject, replace, forget } = useAdminToken(slug);
  // Live too, so two organizers see each other's changes.
  const { view, setView } = useLiveView(initialView);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: Tone } | null>(null);

  const notify = useCallback(
    (text: string, tone: Tone = "success") => setMessage({ text, tone }),
    [],
  );

  useEffect(() => {
    if (message?.tone !== "success") return;
    const timer = setTimeout(() => setMessage(null), 5_000);
    return () => clearTimeout(timer);
  }, [message]);

  const api = useCallback(
    async <T,>(path: string, options: ApiOptions = {}) => {
      try {
        const result = await apiFetch<T>(`/api/t/${slug}/${path}`, { ...options, token });
        confirm();
        return result;
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== "UNAUTHORIZED") throw error;
        throw new ApiError(
          error.status,
          error.code,
          reject()
            ? "That admin link is not valid. Using the one saved on this device instead."
            : "This admin link is not valid, or it was replaced. Open the newest one.",
        );
      }
    },
    [slug, token, confirm, reject],
  );

  // Turn away a replaced link as soon as the page opens or is looked at again, not on first use.
  useEffect(() => {
    if (!token) return;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      api("admin-link").catch((error: unknown) => {
        if (error instanceof ApiError && error.code === "UNAUTHORIZED")
          notify(error.message, "error");
      });
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [token, api, notify]);

  const refresh = useCallback(async () => {
    setView(await apiFetch<PublicView>(`/api/t/${slug}`));
  }, [slug, setView]);

  const run = useCallback(
    async (write: () => Promise<unknown>, success: string, tone: Tone = "success") => {
      setBusy(true);
      try {
        await write();
        await refresh();
        notify(success, tone);
        return true;
      } catch (error) {
        notify(
          error instanceof ApiError ? error.message : "Something went wrong. Try again.",
          "error",
        );
        return false;
      } finally {
        setBusy(false);
      }
    },
    [refresh, notify],
  );

  const actions: AdminActions = { busy, api, run, setView, refresh, notify };
  const started = view.tournament.status !== "DRAFT" && view.tournament.status !== "REGISTRATION";

  const access = token && (
    <>
      <TeamNames
        teams={view.teams}
        running={view.tournament.status === "IN_PROGRESS"}
        actions={actions}
      />
      <DeviceAccess
        slug={slug}
        token={token}
        actions={actions}
        onForget={forget}
        onReplace={replace}
      />
    </>
  );

  return (
    <>
      <TournamentHeader
        view={view}
        note="You are managing this tournament"
        actions={
          <>
            <Link href={`/t/${slug}`} className={buttonClass("inverse")}>
              Public page
            </Link>
            <ShareButton slug={slug} label="Copy public link" />
          </>
        }
      />
      <div className="mx-auto max-w-6xl px-4 pb-12">
        <div aria-live="polite" className="sticky top-2 z-10 mt-3 min-h-6">
          {message && (
            <div
              className={`flex items-center justify-between gap-3 rounded-md px-3 py-2 text-sm shadow-md ${message.tone === "error" ? "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200" : "bg-accent-50 text-accent-900 dark:bg-accent-900 dark:text-accent-100"}`}
            >
              <p role={message.tone === "error" ? "alert" : "status"}>{message.text}</p>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setMessage(null)}
                className="shrink-0 -my-1 size-10 rounded hover:bg-black/10 dark:hover:bg-white/10"
              >
                ✕
              </button>
            </div>
          )}
        </div>

        {token === undefined ? null : token === null ? (
          <NoToken slug={slug} />
        ) : (
          <div
            className={`mt-3 grid grid-cols-[minmax(0,1fr)] items-start gap-8 ${started ? "lg:grid-cols-[minmax(0,1fr)_21rem]" : ""}`}
          >
            {started ? (
              <>
                <ResultsPanel view={view} actions={actions} />
                <aside aria-label="Tournament settings" className="space-y-6">
                  {view.tournament.status === "IN_PROGRESS" && (
                    <SchedulePanel actions={actions} venueNames={view.venues.map((v) => v.name)} />
                  )}
                  {access}
                </aside>
              </>
            ) : (
              <>
                <TeamManager teams={view.teams} actions={actions} />
                <FormatPanel view={view} actions={actions} />
                <StartPanel view={view} actions={actions} />
                {access}
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function NoToken({ slug }: { slug: string }) {
  return (
    <div className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
      <h2 className="font-semibold">Admin link needed</h2>
      <p className="mt-1 text-sm">
        Open the private admin link you received when the tournament was created. Without it you can
        still{" "}
        <Link href={`/t/${slug}`} className="underline">
          follow the tournament
        </Link>
        .
      </p>
    </div>
  );
}
