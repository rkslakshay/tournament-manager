"use client";

import { useState, type FormEvent } from "react";
import { saveAdminToken } from "@/components/admin/use-admin-token";
import { Created } from "@/components/create-wizard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { useHydrated } from "@/components/use-hydrated";
import { useInvite } from "@/components/use-invite";
import { apiFetch, ApiError } from "@/lib/api-client";
import { backupSchema, MAX_BACKUP_BYTES, type Backup } from "@/lib/backup";
import { adminUrl } from "@/lib/wizard";

const NOT_A_BACKUP = "This file is not a Podium backup, or it is damaged. Choose another one.";

/** Make a tournament from a backup file. What is in the file is said before anything is made. */
export function RestoreForm() {
  const hydrated = useHydrated();
  const [backup, setBackup] = useState<Backup | null>(null);
  const [fresh, setFresh] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [made, setMade] = useState<{ slug: string; url: string } | null>(null);
  const invite = useInvite();

  async function read(file: File | undefined) {
    setBackup(null);
    setError(undefined);
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error("too large");
      setBackup(backupSchema.parse(JSON.parse(await file.text())));
    } catch {
      setError(NOT_A_BACKUP);
    }
  }

  async function restore(event: FormEvent) {
    event.preventDefault();
    if (!backup) return setError("Choose a backup file first.");
    setBusy(true);
    setError(undefined);
    try {
      const { slug, adminToken } = await apiFetch<{ slug: string; adminToken: string }>(
        "/api/tournaments/restore",
        { method: "POST", body: { backup, fresh }, invite: invite.code },
      );
      invite.accepted();
      saveAdminToken(slug, adminToken);
      setMade({ slug, url: adminUrl(window.location.origin, slug, adminToken) });
    } catch (e) {
      invite.check(e);
      setError(
        e instanceof ApiError
          ? e.message
          : "No answer from the server. Look at your dashboard before you try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (made) return <Created slug={made.slug} url={made.url} />;

  const matches = backup?.stages.flatMap((s) => s.matches) ?? [];
  const played = matches.filter((m) => m.status === "FINISHED").length;
  return (
    <Card className="max-w-2xl sm:p-8">
      <h2 className="font-display text-2xl font-bold">Restore from a backup file</h2>
      <p className="mt-2 text-soft">
        You get a new tournament with its own address and admin link. If the old one still exists,
        it is not changed. Helpers need new links.
      </p>
      <form onSubmit={restore} noValidate className="mt-6 space-y-5">
        <Field label="Backup file" hint="Its name ends in .podium.json" error={error}>
          {(id, describedBy) => (
            <input
              id={id}
              type="file"
              accept=".json,application/json"
              // Chosen before React has taken over, a file would be shown but never read.
              disabled={!hydrated}
              aria-describedby={describedBy}
              onChange={(e) => void read(e.target.files?.[0])}
              className="block w-full text-base file:mr-4 file:h-11 file:cursor-pointer file:rounded-control file:border file:border-solid file:border-line-strong file:bg-surface file:px-4 file:font-semibold file:text-fg sm:text-sm"
            />
          )}
        </Field>
        {backup && (
          <div className="rounded-card border border-line bg-sunken p-4">
            <p className="text-lg font-bold wrap-anywhere">{backup.tournament.name}</p>
            <p className="text-sm text-soft">
              {backup.tournament.sport}, {backup.teams.length} teams, {played} of {matches.length}{" "}
              matches played
            </p>
            <label className="mt-3 flex min-h-10 items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="size-5"
                checked={fresh}
                onChange={(e) => setFresh(e.target.checked)}
              />
              Only take the teams and the format, to play it again
            </label>
          </div>
        )}
        {invite.field}
        <Button type="submit" variant="gold" size="lg" disabled={!backup || busy} busy={busy}>
          {busy ? "Restoring…" : "Restore"}
        </Button>
      </form>
    </Card>
  );
}
