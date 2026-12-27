"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, TextInput } from "@/components/ui/field";
import { useHydrated } from "@/components/use-hydrated";
import { ApiError, apiFetch } from "@/lib/api-client";
import { MAX_TEAM_NAME } from "@/lib/tournament-config";

/** A visitor asks for a team to take part. */
export function SignUpForm({ slug }: { slug: string }) {
  const hydrated = useHydrated();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [sent, setSent] = useState<string | null>(null);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (name.trim() === "") return setError("Enter the name of your team or player");
    setBusy(true);
    setError(undefined);
    try {
      await apiFetch(`/api/t/${slug}/sign-ups`, { method: "POST", body: { name } });
      setSent(name.trim());
      setName("");
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : "No answer from the server. Try again: a team cannot be signed up twice.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mb-8 max-w-xl">
      <h2 className="font-display text-xl font-bold">Take part</h2>
      <form onSubmit={send} noValidate className="mt-3 space-y-4">
        <Field
          label="Name of your team or player"
          error={error}
          hint={
            <>
              The organizer decides who takes part. Then everyone can read this name, so do not add
              anything private (
              <Link href="/privacy" className="underline">
                privacy
              </Link>
              ).
            </>
          }
        >
          {(id, describedBy) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              aria-invalid={Boolean(error)}
              value={name}
              maxLength={MAX_TEAM_NAME}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        {/* A press before React has taken over would load the page again. */}
        <Button type={hydrated ? "submit" : "button"} variant="gold" disabled={busy} busy={busy}>
          Sign up
        </Button>
      </form>
      <p role="status" className="mt-3 text-sm font-medium wrap-anywhere empty:hidden">
        {sent && `${sent} is signed up. It appears here once the organizer accepts it.`}
      </p>
    </Card>
  );
}
