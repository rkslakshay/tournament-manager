"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextInput } from "@/components/ui/field";
import { ApiError, apiFetch } from "@/lib/api-client";
import { isSameName } from "@/lib/text";

interface Props {
  slug: string;
  name: string;
  token: string;
  /** Called once the tournament is gone. */
  onRemoved: () => void;
}

/** Remove the whole tournament. Its name has to be typed, so no reflex or double click can do it. */
export function RemoveTournament({ slug, name, token, onRemoved }: Props) {
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    if (busy) return;
    setOpen(false);
    setTyped("");
    setError(null);
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/t/${slug}`, { method: "DELETE", token, body: { name: typed } });
      onRemoved();
    } catch (e) {
      // Gone already: another organizer was faster, or the answer to an earlier try was lost.
      if (e instanceof ApiError && e.code === "NOT_FOUND") return onRemoved();
      setError(e instanceof ApiError ? e.message : "No connection. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 border-t border-line pt-4">
      <p className="text-sm text-muted">
        Finished with it, or made by mistake? Removing deletes the tournament for everyone.
      </p>
      <Button variant="danger" className="mt-3" onClick={() => setOpen(true)}>
        Remove tournament…
      </Button>
      <ConfirmDialog
        open={open}
        title="Remove this tournament for good?"
        confirmLabel={busy ? "Removing…" : "Remove for good"}
        confirmDisabled={busy || !isSameName(typed, name)}
        tone="danger"
        onCancel={close}
        onConfirm={() => void remove()}
      >
        <p>
          All teams, matches, results and the history are deleted. The public page and every admin
          link stop working. <strong>This cannot be undone.</strong>
        </p>
        <p className="mt-2">
          To keep the tables or fixtures, download them from the public page first.
        </p>
        <label htmlFor={inputId} className="mt-4 mb-1 block font-medium text-fg">
          Type <strong className="break-words">{name}</strong> to confirm
        </label>
        <TextInput
          id={inputId}
          value={typed}
          autoComplete="off"
          onChange={(e) => setTyped(e.target.value)}
        />
        {error && (
          <p role="alert" className="mt-3 font-medium text-danger">
            {error}
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
