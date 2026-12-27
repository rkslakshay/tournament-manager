"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/icon";
import { SetupSteps } from "./setup-steps";
import { CompactLogo, Loading } from "@/components/logo";
import { Removed } from "@/components/removed";
import { ShareButton } from "@/components/share-button";
import { TournamentHeader } from "@/components/tournament-header";
import { useSlide } from "@/components/use-slide";
import { useLiveView } from "@/components/use-live-view";
import { play, T } from "@/lib/motion";
import { ApiError, apiFetch, failureText } from "@/lib/api-client";
import type { PublicView } from "@/lib/public-view";
import { claimedRole, mayDo, ROLE_LABELS, type Role } from "@/lib/roles";
import { BackupPanel } from "./backup-panel";
import { DeviceAccess } from "./device-access";
import { FormatPanel } from "./format-panel";
import { HelpersPanel } from "./helpers-panel";
import { HistoryPanel } from "./history-panel";
import { ResultsPanel } from "./results-panel";
import { SchedulePanel } from "./schedule-panel";
import { SignUpsPanel } from "./sign-ups-panel";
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
  /** Whose link this is. Only decides what is shown: the server checks for itself. */
  role: Role;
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
  const { view, setView, removed, refresh } = useLiveView(initialView);
  const role = claimedRole(token ?? "");
  const organizes = mayDo(role, "ORGANIZER");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: Tone; id: number } | null>(null);
  const toast = useRef<HTMLDivElement>(null);
  /** The message leaves the way it came, unless a newer one has taken its place. */
  const dismiss = useCallback(async () => {
    const leaving = toast.current;
    if (leaving)
      await play(leaving, [{}, { opacity: 0, transform: "translateY(-16px) scale(0.96)" }], {
        duration: T.base,
        fill: "forwards",
      })?.finished.catch(() => undefined);
    if (toast.current === leaving) setMessage(null);
  }, []);

  const notify = useCallback(
    // Numbered, so that the same words again are a new message, seen and read out again.
    (text: string, tone: Tone = "success") =>
      setMessage((before) => ({ text, tone, id: (before?.id ?? 0) + 1 })),
    [],
  );

  useEffect(() => {
    if (message?.tone !== "success") return;
    const timer = setTimeout(() => void dismiss(), 4_000);
    return () => clearTimeout(timer);
  }, [message, dismiss]);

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

  const run = useCallback(
    async (write: () => Promise<unknown>, success: string, tone: Tone = "success") => {
      setBusy(true);
      try {
        await write();
        await refresh();
        notify(success, tone);
        return true;
      } catch (error) {
        notify(failureText(error), "error");
        await refresh();
        return false;
      } finally {
        setBusy(false);
      }
    },
    [refresh, notify],
  );

  const actions: AdminActions = { busy, role, api, run, setView, refresh, notify };
  const started = view.tournament.status !== "DRAFT" && view.tournament.status !== "REGISTRATION";

  const page = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<string | null>(null);
  const running = view.tournament.status === "IN_PROGRESS";
  const sections = (
    token
      ? [
          ...(started
            ? [
                { id: "Results", content: <ResultsPanel view={view} actions={actions} /> },
                organizes &&
                  running && {
                    id: "Schedule",
                    content: (
                      <SchedulePanel
                        actions={actions}
                        venueNames={view.venues.map((v) => v.name)}
                      />
                    ),
                  },
              ]
            : !organizes
              ? [{ id: "Results", content: <NotStarted /> }]
              : [
                  {
                    id: "Teams",
                    content: (
                      <>
                        <TeamManager teams={view.teams} actions={actions} />
                        <SignUpsPanel view={view} actions={actions} />
                        {view.teams.length > 1 && (
                          <Button
                            variant="gold"
                            className="mt-4 w-full lg:hidden"
                            onClick={() => show("Start")}
                          >
                            Next: check the fixtures and start
                          </Button>
                        )}
                      </>
                    ),
                  },
                  { id: "Format", content: <FormatPanel view={view} actions={actions} /> },
                  { id: "Start", content: <StartPanel view={view} actions={actions} /> },
                ]),
          organizes && {
            id: started ? "Teams" : "Names",
            content: (
              <TeamNames
                view={view}
                actions={actions}
                open={section === (started ? "Teams" : "Names")}
              />
            ),
          },
          organizes &&
            started && {
              id: "History",
              content: (
                <HistoryPanel view={view} actions={actions} startOpen={section === "History"} />
              ),
            },
          organizes &&
            started && { id: "Format", content: <FormatPanel view={view} actions={actions} /> },
          role === "OWNER" && {
            id: "Helpers",
            content: <HelpersPanel slug={slug} actions={actions} />,
          },
          organizes && { id: "Backup", content: <BackupPanel slug={slug} actions={actions} /> },
          {
            id: "Access",
            content: (
              <DeviceAccess
                slug={slug}
                name={view.tournament.name}
                token={token}
                actions={actions}
                onForget={forget}
                onReplace={replace}
                onRemoved={() => {
                  forget();
                  void refresh();
                }}
              />
            ),
          },
        ]
      : []
  ).filter((s) => s !== false);
  const [main, ...rest] = sections;
  const current = sections.some((s) => s.id === section) ? section : main?.id;
  // Shown again, a section comes in again: hiding it has ended its animation.
  const only = (id: string) => (id === current ? "max-lg:animate-rise" : "max-lg:hidden");
  const bar = useSlide<HTMLElement>(current ?? "");

  function show(id: string) {
    setSection(id);
    if ((page.current?.getBoundingClientRect().top ?? 0) < 0) page.current?.scrollIntoView();
  }

  if (removed) return <Removed />;

  return (
    <>
      <TournamentHeader
        view={view}
        note={
          token && (
            <span className="inline-flex items-center gap-2">
              <CompactLogo className="size-6" />
              {role === "OWNER"
                ? "You are managing this tournament"
                : `You are helping as ${ROLE_LABELS[role].toLowerCase()}`}
            </span>
          )
        }
        actions={
          <>
            <Link href={`/t/${slug}`} className={buttonClass("primary")}>
              Public page
            </Link>
            <ShareButton slug={slug} label="Copy public link" />
          </>
        }
      />
      <div ref={page} className="mx-auto max-w-6xl px-4 pb-20">
        {/*
          Over the page, so that a message never pushes the next match away. Where a page has the bar of
          sections, it lies on that bar: at the bottom it would cover the match to fill in next.
        */}
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-2 top-1 z-40 lg:top-20 lg:right-4 lg:left-auto lg:w-84"
        >
          {message && (
            <div
              key={message.id}
              ref={toast}
              className={`ml-auto flex w-fit max-w-md animate-toast items-start gap-3 rounded-card border bg-surface py-1.5 pr-1 pl-3 text-sm text-fg shadow-lift lg:w-full lg:py-3 lg:pr-2 lg:pl-4 ${message.tone === "error" ? "border-danger-line" : "border-gold"} ${message.tone === "success" ? "" : "pointer-events-auto"}`}
            >
              <span
                className={`mt-0.5 rounded-full p-1 ${message.tone === "error" ? "bg-danger-solid text-white" : "bg-gold text-navy"}`}
              >
                <Icon
                  name={message.tone === "error" ? "alert" : "check"}
                  className="size-3.5 animate-turn"
                />
              </span>
              <p
                role={message.tone === "error" ? "alert" : "status"}
                className="min-w-0 flex-1 py-0.5 font-medium break-words"
              >
                {message.text}
              </p>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => void dismiss()}
                className="pointer-events-auto -my-1.5 flex size-10 shrink-0 items-center justify-center rounded-control text-muted transition-colors hover:bg-sunken hover:text-fg"
              >
                <Icon name="close" className="size-4" />
              </button>
            </div>
          )}
        </div>

        {main && (
          // Small screens show one section at a time instead of one long page.
          <nav
            ref={bar}
            aria-label="Sections"
            className="sticky top-0 z-10 -mx-4 flex gap-1 overflow-x-auto border-b border-line bg-canvas/95 px-4 backdrop-blur lg:hidden"
          >
            {sections.map(({ id }) => (
              <button
                key={id}
                type="button"
                aria-current={id === current ? "true" : undefined}
                onClick={() => show(id)}
                className={`underlined min-h-12 shrink-0 px-3 text-sm font-semibold transition-colors ${id === current ? "text-fg" : "text-muted"}`}
              >
                {id}
              </button>
            ))}
          </nav>
        )}

        {token === undefined ? (
          <Loading text="Opening your tournament…" className="mt-6" />
        ) : !main ? (
          <NoToken slug={slug} />
        ) : (
          <div
            className={`mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:mt-8 ${started ? "lg:grid-cols-[minmax(0,1fr)_21rem]" : ""}`}
          >
            {!started && organizes && <SetupSteps teams={view.teams.length} />}
            <div className={only(main.id)}>{main.content}</div>
            {started ? (
              <aside aria-label="Tournament settings" className="space-y-6">
                {rest.map(({ id, content }) => (
                  <div key={id} className={only(id)}>
                    {content}
                  </div>
                ))}
              </aside>
            ) : (
              rest.map(({ id, content }) => (
                <div key={id} className={only(id)}>
                  {content}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </>
  );
}

/** What a scorekeeper finds who comes too early. */
function NotStarted() {
  return (
    <p className="rounded-card border border-dashed border-line-strong px-5 py-10 text-center text-soft">
      The tournament has not started yet. Once it has, you enter the results here.
    </p>
  );
}

function NoToken({ slug }: { slug: string }) {
  return (
    <div className="mt-8 max-w-2xl rounded-card border border-warn-line bg-warn-soft p-5 text-warn-ink">
      <h2 className="font-display text-lg font-bold">Admin link needed</h2>
      <p className="mt-1 text-sm">
        Open the private admin link you received when the tournament was created. Without it you can
        still{" "}
        <Link href={`/t/${slug}`} className="underline">
          follow the tournament
        </Link>
        .
      </p>
      <p className="mt-2 text-sm">
        Lost it? Look for it in your messages and on the device you used last. Whoever runs this
        site can make a new one for you:{" "}
        <Link href="/privacy" className="underline">
          contact
        </Link>
        .
      </p>
    </div>
  );
}
