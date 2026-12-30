"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Select, TextInput } from "@/components/ui/field";
import { ApiError, failureText } from "@/lib/api-client";
import { HELPER_ROLES, ROLE_LABELS, type HelperRole } from "@/lib/roles";
import { adminUrl } from "@/lib/wizard";
import type { AdminActions } from "./admin-app";

interface Helper {
  id: string;
  name: string;
  role: HelperRole;
}

const MAY: Record<HelperRole, string> = {
  SCORER: "Enters results and marks matches live. Nothing else.",
  ORGANIZER:
    "Does everything, except let in helpers, replace the admin link or remove the tournament.",
};

/** The owner lets other people in, each with a link that can be cancelled alone. */
export function HelpersPanel({ slug, actions }: { slug: string; actions: AdminActions }) {
  const { api, notify } = actions;
  const [helpers, setHelpers] = useState<Helper[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState<HelperRole>("SCORER");
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ name: string; url: string } | null>(null);
  const [leaving, setLeaving] = useState<Helper | null>(null);

  useEffect(() => {
    let current = true;
    api<{ helpers: Helper[] }>("helpers").then(
      (res) => current && setHelpers(res.helpers),
      // The page itself says when a link is refused.
      (error: unknown) =>
        current && setFailed(!(error instanceof ApiError && error.code === "UNAUTHORIZED")),
    );
    return () => {
      current = false;
    };
  }, [api]);

  async function add(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const { helper, token } = await api<{ helper: Helper; token: string }>("helpers", {
        method: "POST",
        body: { name, role },
      });
      setHelpers((list) => [...(list ?? []), helper]);
      setMade({ name: helper.name, url: adminUrl(window.location.origin, slug, token) });
      setName("");
    } catch (error) {
      notify(failureText(error), "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove(helper: Helper) {
    setLeaving(null);
    setBusy(true);
    try {
      await api(`helpers/${helper.id}`, { method: "DELETE" });
      setHelpers((list) => (list ?? []).filter((h) => h.id !== helper.id));
      setMade(null);
      notify(`The link of ${helper.name} has stopped working.`);
    } catch (error) {
      notify(failureText(error), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className="font-display text-lg font-bold">Helpers</h2>
      <p className="mt-1 text-sm text-muted">
        Give each person a link of their own instead of your admin link. You can stop one without
        the others, and the history shows who entered what.
      </p>

      {failed && (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          The helpers could not be loaded. Open this page again.
        </p>
      )}
      {helpers && helpers.length > 0 && (
        <ul className="mt-3 divide-y divide-line" aria-label="Helpers">
          {helpers.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block font-semibold wrap-anywhere">{h.name}</span>
                <span className="text-xs text-muted">{ROLE_LABELS[h.role]}</span>
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                aria-label={`Remove ${h.name}`}
                onClick={() => setLeaving(h)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      {made && (
        <div
          role="status"
          className="mt-4 space-y-3 rounded-card border border-gold bg-sunken p-4 text-sm"
        >
          <p>
            <strong className="wrap-anywhere">Send this link to {made.name}.</strong> It is shown
            only once and works like a password.
          </p>
          <TextInput
            readOnly
            value={made.url}
            aria-label={`Link for ${made.name}`}
            onFocus={(e) => e.currentTarget.select()}
            className="font-mono"
          />
          <CopyButton key={made.url} text={made.url} label="Copy helper link" />
        </div>
      )}

      <form onSubmit={add} className="mt-4 space-y-4 border-t border-line pt-4">
        <Field label="Name of the helper" hint="Only organizers see it.">
          {(id, describedBy) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              value={name}
              maxLength={40}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <Field label="What they may do" hint={MAY[role]}>
          {(id, describedBy) => (
            <Select
              id={id}
              aria-describedby={describedBy}
              value={role}
              onChange={(e) => setRole(e.target.value as HelperRole)}
            >
              {HELPER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Button type="submit" disabled={busy || !helpers || name.trim() === ""}>
          Make a link
        </Button>
      </form>

      <ConfirmDialog
        open={leaving !== null}
        title={`Remove ${leaving?.name}?`}
        confirmLabel="Remove helper"
        tone="danger"
        onCancel={() => setLeaving(null)}
        onConfirm={() => leaving && void remove(leaving)}
      >
        <p>Their link stops working at once, on every device. What they entered so far stays.</p>
      </ConfirmDialog>
    </Card>
  );
}
