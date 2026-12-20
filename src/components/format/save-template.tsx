"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/ui/field";
import { saveOwnTemplate } from "@/lib/device-store";
import type { WizardForm } from "@/lib/wizard";

/** Keep the format being set up as a template of the organizer's own, on this device. */
export function SaveTemplate({ form }: { form: WizardForm }) {
  const [name, setName] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string>();

  function save() {
    const trimmed = (name ?? "").trim();
    if (!trimmed) return setError("Give your template a name");
    if (!saveOwnTemplate(trimmed, form))
      return setError("This browser did not store it. Private windows often do not.");
    setSaved(trimmed);
    setName(null);
  }

  if (name === null)
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          variant="secondary"
          onClick={() => {
            setError(undefined);
            setName(form.basedOn ? `My ${form.basedOn.name}`.slice(0, 60) : "");
          }}
        >
          Save as my template
        </Button>
        <p
          role={saved ? "status" : undefined}
          className="text-sm text-slate-600 dark:text-slate-300"
        >
          {saved
            ? `Saved "${saved}". You find it under ready-made templates, on this device.`
            : "To use this format again next time."}
        </p>
      </div>
    );

  return (
    <div className="max-w-md">
      <Field label="Template name" error={error}>
        {(id, describedBy) => (
          <TextInput
            id={id}
            aria-describedby={describedBy}
            value={name}
            maxLength={60}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              save();
            }}
          />
        )}
      </Field>
      <div className="mt-3 flex gap-3">
        <Button onClick={save}>Save template</Button>
        <Button variant="secondary" onClick={() => setName(null)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
