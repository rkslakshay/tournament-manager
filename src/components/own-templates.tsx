"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CreateWizard } from "@/components/create-wizard";
import { Loading } from "@/components/logo";
import { Button, buttonClass } from "@/components/ui/button";
import {
  ownTemplateForm,
  ownTemplates,
  removeOwnTemplate,
  type OwnTemplate,
} from "@/lib/device-store";

/** Templates saved on this device. Renders nothing if there are none. */
export function OwnTemplates() {
  const [mine, setMine] = useState<OwnTemplate[]>([]);
  useEffect(() => setMine(ownTemplates()), []);
  if (mine.length === 0) return null;
  return (
    <section aria-labelledby="own-templates" className="mb-12">
      <h2 id="own-templates" className="text-xl font-semibold">
        Your templates
      </h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Saved on this device only.</p>
      <ul className="mt-4 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
        {mine.map((t) => (
          <li
            key={t.id}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4"
          >
            <div>
              <h3 className="font-semibold">{t.name}</h3>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                {[t.sport, `${t.teams} teams`].filter(Boolean).join(", ")}
                {t.config.basedOn && `. Your version of: ${t.config.basedOn.name}`}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                aria-label={`Delete ${t.name}`}
                onClick={() => {
                  if (!window.confirm(`Delete the template "${t.name}"?`)) return;
                  removeOwnTemplate(t.id);
                  setMine(ownTemplates());
                }}
              >
                Delete
              </Button>
              <Link
                href={`/new?own=${t.id}`}
                aria-label={`Use ${t.name}`}
                className={buttonClass("secondary")}
              >
                Use this
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The create wizard filled from a template on this device. */
export function OwnTemplateWizard({ id }: { id: string }) {
  const [template, setTemplate] = useState<OwnTemplate | null | undefined>(undefined);
  useEffect(() => setTemplate(ownTemplates().find((t) => t.id === id) ?? null), [id]);
  if (template === undefined) return <Loading text="Opening your template…" />;
  if (template === null)
    return (
      <div>
        <p className="font-semibold">This template is not on this device.</p>
        <p className="mt-1 text-slate-600 dark:text-slate-300">
          Templates stay in the browser they were saved in.
        </p>
        <Link href="/new?start=template" className={buttonClass("secondary", "md", "mt-4")}>
          See all templates
        </Link>
      </div>
    );
  return <CreateWizard initial={ownTemplateForm(template)} />;
}
