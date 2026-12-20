"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ApiError } from "@/lib/api-client";
import { effectLines } from "@/lib/change-text";
import type { Effects } from "@/lib/changes";
import type { PublicView } from "@/lib/public-view";

/** What the server says would be lost, when it asks for a confirmation. */
export interface ResetWarning {
  invalidated: Array<{ id: string }>;
  effects: Effects;
}

/** The warning inside a refusal, or null when it was refused for another reason. */
export function resetWarning(error: unknown): ResetWarning | null {
  return error instanceof ApiError && error.code === "CONFIRMATION_REQUIRED"
    ? (error.details as ResetWarning)
    : null;
}

/** Say what a change does to later matches before it is made. */
export function ResetDialog({
  view,
  warning,
  confirmLabel,
  describe,
  onCancel,
  onConfirm,
}: {
  view: PublicView;
  warning: ResetWarning | null;
  confirmLabel: string;
  /** A match that would be reset, with its result. */
  describe: (matchId: string) => string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const lines = warning ? effectLines(view, warning.effects) : [];
  return (
    <ConfirmDialog
      open={warning !== null}
      title="Reset later results?"
      confirmLabel={confirmLabel}
      tone="danger"
      onCancel={onCancel}
      onConfirm={onConfirm}
    >
      <p>
        This changes who advanced, so these matches were played by the wrong teams and their results
        will be cleared. Note down any you need:
      </p>
      <ul className="mt-2 list-disc pl-5">
        {warning?.invalidated.map(({ id }) => (
          <li key={id}>{describe(id)}</li>
        ))}
      </ul>
      {lines.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer py-2 font-medium">Everything that changes</summary>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      )}
    </ConfirmDialog>
  );
}
