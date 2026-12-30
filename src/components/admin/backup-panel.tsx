"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useInvite } from "@/components/use-invite";
import { apiFetch, failureText } from "@/lib/api-client";
import { saveFile } from "@/lib/save-file";
import type { AdminActions } from "./admin-app";
import { saveAdminToken } from "./use-admin-token";

/** Save the whole tournament to a file, or play it once more with the same teams. */
export function BackupPanel({ slug, actions }: { slug: string; actions: AdminActions }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const invite = useInvite();
  const { api, notify } = actions;

  async function act(what: () => Promise<void>) {
    setBusy(true);
    try {
      await what();
    } catch (error) {
      invite.check(error);
      notify(failureText(error), "error");
    } finally {
      setBusy(false);
    }
  }

  const download = () =>
    act(async () => {
      const backup = await api("backup");
      saveFile(`${slug}.podium.json`, "application/json", JSON.stringify(backup));
      notify("Backup saved to your downloads.");
    });

  const again = () =>
    act(async () => {
      const backup = await api("backup");
      const made = await apiFetch<{ slug: string; adminToken: string }>(
        "/api/tournaments/restore",
        { method: "POST", body: { backup, fresh: true }, invite: invite.code },
      );
      invite.accepted();
      saveAdminToken(made.slug, made.adminToken);
      // With the code, in case this browser could not remember it.
      router.push(`/t/${made.slug}/admin#token=${encodeURIComponent(made.adminToken)}`);
    });

  return (
    <Card>
      <h2 className="font-display text-lg font-bold">Backup and next edition</h2>
      <p className="mt-1 text-sm text-muted">
        The file holds the teams, matches, results and history, but no links. From it you can make
        this tournament again, at a new address, under “Create a tournament”.
      </p>
      <Button variant="secondary" className="mt-3" disabled={busy} onClick={download}>
        Download backup
      </Button>
      <p className="mt-4 text-sm text-muted">
        Playing again? Make a new tournament with the same teams and format. This one stays as it
        is.
      </p>
      {invite.field && <div className="mt-3">{invite.field}</div>}
      <Button variant="secondary" className="mt-3" disabled={busy} onClick={again}>
        Start again with these teams
      </Button>
    </Card>
  );
}
