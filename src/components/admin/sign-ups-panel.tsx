"use client";

import { useEffect, useState } from "react";
import { ShareButton } from "@/components/share-button";
import { ApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PublicView } from "@/lib/public-view";
import type { AdminActions } from "./admin-app";

interface SignUp {
  id: string;
  name: string;
}

/** Before the start: let teams ask to take part, and answer them. */
export function SignUpsPanel({ view, actions }: { view: PublicView; actions: AdminActions }) {
  const { api, run, busy } = actions;
  const { slug, signUpOpen } = view.tournament;
  const [waiting, setWaiting] = useState<SignUp[]>([]);
  const [failed, setFailed] = useState(false);

  // A new sign-up and every answer reach this page as a new view.
  useEffect(() => {
    let current = true;
    api<{ signUps: SignUp[] }>("sign-ups").then(
      (res) => {
        if (!current) return;
        setWaiting(res.signUps);
        setFailed(false);
      },
      // The page itself says when a link is refused.
      (error: unknown) =>
        current && setFailed(!(error instanceof ApiError && error.code === "UNAUTHORIZED")),
    );
    return () => {
      current = false;
    };
  }, [view, api]);

  const answer = (chosen: SignUp[], accept: boolean) => {
    const who = chosen.length === 1 ? chosen[0]?.name : `${chosen.length} teams`;
    return run(
      () => api("sign-ups", { method: "PATCH", body: { ids: chosen.map((s) => s.id), accept } }),
      `${who} ${accept ? "accepted" : "declined"}`,
    );
  };

  return (
    <Card className="mt-6">
      <h2 className="font-display text-lg font-bold">Sign-up</h2>
      <p className="mt-1 text-sm text-muted">
        {signUpOpen
          ? "Teams can sign up on the public page. They take part, and are shown there, once you accept them."
          : "Let teams sign up themselves on the public page. You decide who takes part."}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <Button
          variant={signUpOpen ? "secondary" : "primary"}
          disabled={busy}
          onClick={() =>
            run(
              () => api("sign-ups", { method: "PUT", body: { open: !signUpOpen } }),
              signUpOpen ? "Sign-up closed" : "Sign-up is open. Send the public link to the teams.",
            )
          }
        >
          {signUpOpen ? "Close sign-up" : "Open sign-up"}
        </Button>
        {signUpOpen && <ShareButton slug={slug} label="Copy link for teams" />}
      </div>

      {failed && (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          The teams that signed up could not be loaded. Open this page again.
        </p>
      )}
      {(signUpOpen || waiting.length > 0) && (
        <div className="mt-4 border-t border-line pt-3">
          <div className="flex min-h-10 flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold" aria-live="polite">
              {waiting.length === 0 ? "Nobody is waiting" : `Waiting for you: ${waiting.length}`}
            </h3>
            {waiting.length > 1 && (
              <Button size="sm" disabled={busy} onClick={() => answer(waiting, true)}>
                Accept all
              </Button>
            )}
          </div>
          <ul className="divide-y divide-line" aria-label="Teams waiting for an answer">
            {waiting.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0 flex-1 basis-40 font-medium wrap-anywhere">{s.name}</span>
                <span className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={busy}
                    aria-label={`Accept ${s.name}`}
                    onClick={() => answer([s], true)}
                  >
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    aria-label={`Decline ${s.name}`}
                    onClick={() => answer([s], false)}
                  >
                    Decline
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
