"use client";

import { useEffect, useState } from "react";
import { Loading } from "@/components/logo";
import { KickOffTime } from "@/components/kick-off-time";
import { Card } from "@/components/ui/card";
import { changeTitle, effectLines } from "@/lib/change-text";
import type { ChangeEntry } from "@/lib/changes";
import type { PublicView } from "@/lib/public-view";
import type { AdminActions } from "./admin-app";

/** What changed and when, and the helper who did it. There are no accounts, only links. */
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
        <summary className="font-display cursor-pointer py-1.5 text-lg font-bold">
          History of changes
        </summary>
        <p className="mt-1 text-sm text-muted">
          Results, corrections, withdrawals and point changes, newest first. Only organizers see
          this.
        </p>
        {failed && (
          <p role="alert" className="mt-3 text-sm font-medium text-danger">
            The history could not be loaded. Close it and open it again.
          </p>
        )}
        {open && !changes && !failed && <Loading className="mt-3" />}
        {changes?.length === 0 && <p className="mt-3 text-sm text-muted">Nothing yet.</p>}
        {changes && changes.length > 0 && (
          <ol className="mt-3 max-h-128 divide-y divide-line overflow-y-auto text-sm">
            {changes.map((entry) => {
              const { effects, resets } = entry.detail;
              const lines = effects ? effectLines(view, effects) : [];
              return (
                <li key={entry.id} className="py-2.5">
                  <p className="font-medium">{changeTitle(view, entry)}</p>
                  <p className="text-xs text-muted wrap-anywhere">
                    <KickOffTime iso={entry.at} />
                    {entry.by && <>, by {entry.by}</>}
                  </p>
                  {(lines.length > 0 || resets > 0) && (
                    <ul className="mt-1 list-disc pl-5 text-soft">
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
