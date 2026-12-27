"use client";

import { useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextInput } from "@/components/ui/field";
import { apiFetch, ApiError } from "@/lib/api-client";
import { adminUrl } from "@/lib/wizard";
import type { AdminActions } from "./admin-app";

interface Props {
  slug: string;
  actions: AdminActions;
  onReplace: (token: string) => void;
}

/**
 * Replace the admin link in two steps: first the organizer gets and saves the new link, only then
 * do the old ones stop. Nothing is lost if this is abandoned, or the connection drops, half way.
 */
export function ReplaceAdminLink({ slug, actions, onReplace }: Props) {
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setOpen(false);
    setNext(null);
    setSaved(false);
    setError(null);
  }

  async function step() {
    setBusy(true);
    setError(null);
    try {
      if (next === null) {
        const { adminToken } = await actions.api<{ adminToken: string }>("admin-link", {
          method: "POST",
        });
        setNext(adminToken);
      } else {
        await apiFetch(`/api/t/${slug}/admin-link`, { method: "PUT", token: next });
        onReplace(next);
        actions.notify("Admin link replaced. All old links have stopped working.", "keep");
        close();
      }
    } catch (e) {
      const reason = e instanceof ApiError ? e.message : "No connection.";
      setError(
        e instanceof ApiError && e.code === "UNAUTHORIZED" && next !== null
          ? "Someone else made a newer link. Cancel and start again."
          : `${reason} Please try again.`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Replace admin link…
      </Button>
      <ConfirmDialog
        open={open}
        title="Replace the admin link?"
        tone={next === null ? "primary" : "danger"}
        confirmLabel={next === null ? "Make a new link" : "Stop all old links"}
        confirmDisabled={busy || (next !== null && !saved)}
        onCancel={close}
        onConfirm={() => void step()}
      >
        {next === null ? (
          <p>
            You get a new link to save first. After that, every old admin link stops working, on
            every device. The links of helpers keep working: stop those under Helpers. The public
            page does not change.
          </p>
        ) : (
          <div className="space-y-3">
            <p>
              Save this new link now. It is shown only once, and starts working in the last step.
            </p>
            <TextInput
              readOnly
              value={adminUrl(window.location.origin, slug, next)}
              aria-label="New admin link"
              onFocus={(e) => e.currentTarget.select()}
              className="font-mono text-xs"
            />
            <CopyButton
              text={adminUrl(window.location.origin, slug, next)}
              label="Copy new admin link"
            />
            <label className="flex min-h-10 items-center gap-2 font-medium">
              <input
                type="checkbox"
                className="size-5"
                checked={saved}
                onChange={(e) => setSaved(e.target.checked)}
              />
              I have saved the new link
            </label>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-3 font-medium text-danger">
            {error}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
