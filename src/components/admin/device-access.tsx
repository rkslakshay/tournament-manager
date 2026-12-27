"use client";

import { useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { EmailLink } from "@/components/email-link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RemoveTournament } from "./remove-tournament";
import { ReplaceAdminLink } from "./replace-admin-link";
import type { AdminActions } from "./admin-app";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { adminUrl } from "@/lib/wizard";

interface Props {
  slug: string;
  name: string;
  token: string;
  actions: AdminActions;
  onForget: () => void;
  onReplace: (token: string) => void;
  onRemoved: () => void;
}

/** Save the admin link elsewhere, make a shared computer forget it, or remove the tournament. */
export function DeviceAccess({
  slug,
  name,
  token,
  actions,
  onForget,
  onReplace,
  onRemoved,
}: Props) {
  const owner = actions.role === "OWNER";
  const [confirming, setConfirming] = useState(false);
  // Only rendered once the token has been read in the browser, so `window` exists.
  const url = adminUrl(window.location.origin, slug, token);

  return (
    <Card>
      <h2 className="font-display text-lg font-bold">Admin access on this device</h2>
      <p className="mt-1 text-sm text-muted">
        {owner
          ? "Anyone who uses this browser can manage this tournament. On a shared computer, save the admin link somewhere private, then remove it here. If the link has reached the wrong person, replace it."
          : "You are helping with a link of your own. Do not pass it on: the history shows its changes under your name. If somebody else has it, ask the organizer to stop it."}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <CopyButton text={url} label={owner ? "Copy admin link" : "Copy your link"} />
        {owner && <EmailLink url={url} />}
        <Button variant="secondary" onClick={() => setConfirming(true)}>
          Remove from this device
        </Button>
        {owner && <ReplaceAdminLink slug={slug} actions={actions} onReplace={onReplace} />}
      </div>
      <ConfirmDialog
        open={confirming}
        title="Remove from this device?"
        confirmLabel="Remove"
        tone="danger"
        onCancel={() => setConfirming(false)}
        onConfirm={onForget}
      >
        <p>
          {owner ? "The admin link" : "Your link"} is the only way back in, so check that you have
          saved it. The tournament and its public page are not affected.
        </p>
        <p className="mt-2">
          If you opened the link in this browser, it is still in the browsing history. Delete that
          too{owner && ", or replace the admin link to make it useless"}.
        </p>
      </ConfirmDialog>
      {owner && <RemoveTournament slug={slug} name={name} token={token} onRemoved={onRemoved} />}
    </Card>
  );
}
