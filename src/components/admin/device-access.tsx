"use client";

import { useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { adminUrl } from "@/lib/wizard";

interface Props {
  slug: string;
  token: string;
  onForget: () => void;
}

/** Save the admin link elsewhere, or make a shared computer forget it. */
export function DeviceAccess({ slug, token, onForget }: Props) {
  const [confirming, setConfirming] = useState(false);
  // Only rendered once the token has been read in the browser, so `window` exists.
  const url = adminUrl(window.location.origin, slug, token);

  return (
    <Card>
      <h2 className="text-lg font-semibold">Admin access on this device</h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Anyone who uses this browser can manage this tournament. On a shared computer, save the
        admin link somewhere private, then remove it here.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <CopyButton text={url} label="Copy admin link" />
        <Button variant="secondary" onClick={() => setConfirming(true)}>
          Remove from this device
        </Button>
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
          The admin link is the only way back in, so check that you have saved it. The tournament
          and its public page are not affected.
        </p>
        <p className="mt-2">
          If you opened the admin link in this browser, it is still in the browsing history. Delete
          that too.
        </p>
      </ConfirmDialog>
    </Card>
  );
}
