"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Field, TextInput } from "@/components/ui/field";
import { ApiError } from "@/lib/api-client";
import { savedInvite, saveInvite } from "@/lib/invite";

/**
 * The invite code, for sites where new tournaments need one. The field shows only after the server
 * has asked for a code, so nobody meets it on a site that is open to all.
 */
export function useInvite(): {
  code: string;
  /** The server took the code: remember it on this device. */
  accepted: () => void;
  /** Show the field if this error is about the code. */
  check: (error: unknown) => void;
  field: ReactNode;
} {
  const [code, setCode] = useState("");
  const [asked, setAsked] = useState(false);
  useEffect(() => setCode(savedInvite()), []);
  return {
    code,
    accepted: () => code && saveInvite(code.trim()),
    check: (error) =>
      error instanceof ApiError && error.code === "INVITE_REQUIRED" && setAsked(true),
    field: asked && (
      <Field label="Invite code" hint="From the person who invited you to try Podium.">
        {(id, describedBy) => (
          <TextInput
            id={id}
            aria-describedby={describedBy}
            value={code}
            autoComplete="off"
            onChange={(e) => setCode(e.target.value)}
          />
        )}
      </Field>
    ),
  };
}
