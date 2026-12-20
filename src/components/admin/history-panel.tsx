"use client";

import { useEffect, useState } from "react";
import { KickOffTime } from "@/components/kick-off-time";
import { Card } from "@/components/ui/card";
import { changeTitle, effectLines } from "@/lib/change-text";
import type { ChangeEntry } from "@/lib/changes";
import type { PublicView } from "@/lib/public-view";
import type { AdminActions } from "./admin-app";

/** Who changed what is not known (there are no accounts), but what changed and when is. */
export function HistoryPanel({
  view,
  actions,
  startOpen,
}: {
  view: PublicView;
  actions: AdminActions;
  /** Chosen from the sections of a small screen, where nothing else is shown. */
  startOpen: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [changes, setChanges] = useState<ChangeEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { api } = actions;

  // Read again whenever the tournament changes while the list is open.
  useEffect(() => {
    if (!open) return;
    let current = true;
    api<{ changes: ChangeEntry[] }>("history").then(
      (res) => {
        if (!current) return;
        setChanges(res.changes);
        setFailed(false);
      },
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [open, view, api]);

  return (
    <Card>
      <details open={startOpen} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="cursor-pointer py-2 text-lg font-semibold">History of changes</summary>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Results, corrections, withdrawals and point changes, newest first. Only organizers see
          this.
        </p>
        {failed && (
          <p role="alert" className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
            The history could not be loaded. Close it and open it again.
          </p>
        )}
        {open && !changes && !failed && (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Loading…</p>
        )}
        {changes?.length === 0 && (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Nothing yet.</p>
        )}
        {changes && changes.length > 0 && (
          <ol className="mt-3 max-h-128 divide-y divide-slate-200 overflow-y-auto text-sm dark:divide-slate-800">
            {changes.map((entry) => {
              const { effects, resets } = entry.detail;
              const lines = effects ? effectLines(view, effects) : [];
              return (
                <li key={entry.id} className="py-2.5">
                  <p className="font-medium">{changeTitle(view, entry)}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <KickOffTime iso={entry.at} />
                  </p>
                  {(lines.length > 0 || resets > 0) && (
                    <ul className="mt-1 list-disc pl-5 text-slate-600 dark:text-slate-300">
                      {lines.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                      {resets > 0 && (
                        <li>
                          {resets} later {resets === 1 ? "result was" : "results were"} cleared
                        </li>
                      )}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </details>
    </Card>
  );
}
