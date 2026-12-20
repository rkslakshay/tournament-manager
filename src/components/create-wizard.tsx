"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { managedSlugs, saveAdminToken } from "@/components/admin/use-admin-token";
import { CopyButton } from "@/components/copy-button";
import { NumberField } from "@/components/format/fields";
import { BasedOn } from "@/components/format/based-on";
import { FormatEditor, formatSummary } from "@/components/format/format-editor";
import { SaveTemplate } from "@/components/format/save-template";
import { StageFlow } from "@/components/format/stage-flow";
import { StageStory } from "@/components/format/stage-story";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Select, TextInput } from "@/components/ui/field";
import { useCompetitions } from "@/components/use-competitions";
import { checkDesign } from "@/engine/design";
import { apiFetch, ApiError } from "@/lib/api-client";
import { asDesign } from "@/lib/design-edit";
import { rememberCompetition } from "@/lib/device-store";
import { SPORTS } from "@/lib/sports";
import { MAX_TEAMS, MIN_TEAMS, TIEBREAKER_LABELS } from "@/lib/tournament-config";
import {
  adminUrl,
  buildCreateRequest,
  configFromForm,
  usesLeagueRules,
  withSport,
  type WizardForm,
} from "@/lib/wizard";

const STEPS = ["Basics", "Format and rules", "Review"] as const;

/** Name, format and rules, review. `initial` is what the organizer chose to start from. */
export function CreateWizard({ initial }: { initial: WizardForm }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<WizardForm>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ slug: string; url: string } | null>(null);

  const update = (fields: Partial<WizardForm>) => {
    setForm((f) => ({ ...f, ...fields }));
    setErrors({});
  };
  const request = buildCreateRequest(form);

  const competitions = useCompetitions(initial.basedOn !== null);
  const { basedOn, custom, teams } = form;
  useEffect(() => {
    if (initial.basedOn) rememberCompetition(initial.basedOn.competition);
  }, [initial]);
  // An imported format follows the number of teams until its stages are changed by hand.
  useEffect(() => {
    if (!competitions || !basedOn || !custom) return;
    const fitted = competitions.refitCompetition(basedOn.competition, custom, teams);
    if (fitted) setForm((f) => ({ ...f, custom: fitted }));
  }, [competitions, basedOn, custom, teams]);

  function go(to: number) {
    setStep(to);
    window.scrollTo({ top: 0 });
  }

  function next(event: FormEvent) {
    event.preventDefault();
    const stepErrors = stepProblems(step, form, request.ok ? {} : request.errors);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length === 0) go(Math.min(step + 1, STEPS.length - 1));
  }

  async function submit() {
    if (!request.ok) return setErrors(request.errors);
    setSubmitting(true);
    setSubmitError(null);
    try {
      const { slug, adminToken } = await apiFetch<{ slug: string; adminToken: string }>(
        "/api/tournaments",
        {
          method: "POST",
          body: request.body,
        },
      );
      // So closing this page before opening the admin link does not lose the tournament.
      saveAdminToken(slug, adminToken);
      setCreated({ slug, url: adminUrl(window.location.origin, slug, adminToken) });
    } catch (error) {
      setSubmitError(
        error instanceof ApiError ? error.message : "Could not create the tournament. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (created) return <Created slug={created.slug} url={created.url} />;

  return (
    <form onSubmit={next} noValidate aria-labelledby="wizard-step">
      <ol className="mb-8 flex max-w-xl gap-2 text-sm" aria-label="Progress">
        {STEPS.map((label, i) => (
          <li
            key={label}
            aria-current={i === step ? "step" : undefined}
            className={`flex-1 border-t-4 pt-2 ${i <= step ? "border-accent-600 font-semibold dark:border-accent-500" : "border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400"}`}
          >
            {i + 1}. {label}
          </li>
        ))}
      </ol>
      <h2 id="wizard-step" className="sr-only">
        Step {step + 1}: {STEPS[step]}
      </h2>

      {form.basedOn && (
        <div className={`mb-8 ${step === 0 ? "max-w-xl" : ""}`}>
          <BasedOn key={step} form={form} open={step === 2} />
        </div>
      )}
      {step === 0 && <Basics form={form} errors={errors} update={update} setForm={setForm} />}
      {step === 1 && (
        <>
          <FormatEditor
            form={form}
            errors={errors}
            onChange={update}
            chosen={initial.format === "CUSTOM" && initial.custom !== null}
          />
          <div className="mt-6 max-w-xl">
            <Field
              label="When an edited result changes who played later"
              hint="Those later matches were played by the wrong teams."
            >
              {(id, describedBy) => (
                <Select
                  id={id}
                  aria-describedby={describedBy}
                  value={form.editPolicy}
                  onChange={(e) =>
                    update({ editPolicy: e.target.value as WizardForm["editPolicy"] })
                  }
                >
                  <option value="RESET_DOWNSTREAM">Ask me, then reset those results</option>
                  <option value="BLOCK_EDIT">Block the edit</option>
                </Select>
              )}
            </Field>
          </div>
        </>
      )}
      {step === 2 && <Review form={form} />}

      {submitError && (
        <p role="alert" className="mt-4 text-sm font-medium text-red-600 dark:text-red-400">
          {submitError}
        </p>
      )}
      <div
        className={`mt-8 flex gap-3 border-t border-slate-200 pt-5 dark:border-slate-800 ${step === 0 ? "max-w-xl" : ""}`}
      >
        {step < STEPS.length - 1 ? (
          <Button type="submit" size="lg">
            Next
          </Button>
        ) : (
          <Button onClick={submit} disabled={submitting} size="lg">
            {submitting ? "Creating…" : "Create tournament"}
          </Button>
        )}
        {step > 0 && (
          <Button variant="secondary" size="lg" onClick={() => go(step - 1)}>
            Back
          </Button>
        )}
      </div>
    </form>
  );
}

function Basics({
  form,
  errors,
  update,
  setForm,
}: {
  form: WizardForm;
  errors: Record<string, string>;
  update: (fields: Partial<WizardForm>) => void;
  setForm: (change: (form: WizardForm) => WizardForm) => void;
}) {
  return (
    <div className="max-w-xl space-y-5">
      <Field label="Tournament name" error={errors.name}>
        {(id, describedBy) => (
          <TextInput
            id={id}
            aria-describedby={describedBy}
            aria-invalid={Boolean(errors.name)}
            value={form.name}
            onChange={(e) => update({ name: e.target.value })}
            placeholder="Summer Cup 2027"
            maxLength={100}
            autoFocus
          />
        )}
      </Field>
      <Field
        label="Sport"
        hint="Fills in the usual rules of that sport. You can change all of them."
        error={errors.sport}
      >
        {(id, describedBy) => (
          <>
            <TextInput
              id={id}
              list="sports"
              aria-describedby={describedBy}
              aria-invalid={Boolean(errors.sport)}
              value={form.sport}
              onChange={(e) => {
                const sport = e.target.value;
                setForm((f) => withSport(f, sport));
              }}
              placeholder="Football"
              maxLength={50}
            />
            <datalist id="sports">
              {SPORTS.map((s) => (
                <option key={s.name} value={s.name} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <NumberField
        label="About how many teams or players?"
        hint="Only for the previews. You add the real ones later."
        value={form.teams}
        min={MIN_TEAMS}
        max={MAX_TEAMS}
        onChange={(teams) => update({ teams })}
      />
    </div>
  );
}

function Review({ form }: { form: WizardForm }) {
  const { walkoverScore } = form;
  const design = asDesign(configFromForm(form), form.teams);
  const narrow = Number.isFinite(form.pointsForNarrowWin);
  const rows: Array<[string, string]> = [
    ["Name", form.name],
    ["Sport", form.sport],
    ["Format", formatSummary(form)],
    ...(usesLeagueRules(form.format)
      ? ([
          [
            "Points",
            `${form.pointsForWin} for a win, ${form.allowDraws ? `${form.pointsForDraw} for a draw, ` : ""}${form.pointsForLoss} for a loss${narrow ? `; ${form.pointsForNarrowWin} and ${form.pointsForNarrowLoss} when it was close` : ""}`,
          ],
        ] as Array<[string, string]>)
      : []),
    ...(usesLeagueRules(form.format) && form.format !== "SWISS"
      ? ([
          ["Table order", form.tiebreakers.map((t) => TIEBREAKER_LABELS[t]).join(", then ")],
        ] as Array<[string, string]>)
      : []),
    ["Forfeits", `Counted as ${walkoverScore.winner}–${walkoverScore.loser}, or the whole series`],
  ];
  return (
    <div className="space-y-8">
      <dl className="max-w-2xl divide-y divide-slate-200 text-sm dark:divide-slate-800">
        {rows.map(([term, value]) => (
          <div key={term} className="grid grid-cols-[6rem_1fr] gap-4 py-2.5">
            <dt className="text-slate-500 dark:text-slate-400">{term}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="review-shape">
        <h3 id="review-shape" className="mb-3 text-lg font-semibold">
          How it runs with {form.teams} teams
        </h3>
        <StageFlow design={design} teams={form.teams} />
        <div className="mt-4">
          <StageStory design={design} teams={form.teams} />
        </div>
      </section>
      <SaveTemplate form={form} />
    </div>
  );
}

/** Errors that belong to a step, so a later step never sends anyone back. */
function stepProblems(
  step: number,
  form: WizardForm,
  errors: Record<string, string>,
): Record<string, string> {
  const basics = ["name", "sport"];
  const found = Object.fromEntries(
    Object.entries(errors).filter(([key]) => basics.includes(key) === (step === 0)),
  );
  if (step === 1 && form.format === "CUSTOM" && form.custom && !found.custom) {
    const { problems } = checkDesign(form.custom, form.teams);
    if (problems.length > 0) found.custom = "Fix the points above, then continue.";
  }
  return found;
}

function Created({ slug, url }: { slug: string; url: string }) {
  return (
    <Card className="max-w-2xl space-y-4 sm:p-6" role="status">
      <h2 className="text-2xl font-bold">Tournament created</h2>
      <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
        <strong>Save this link, it is the only way to manage your tournament.</strong> Anyone with
        it can edit results.
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <TextInput
          readOnly
          value={url}
          aria-label="Admin link"
          onFocus={(e) => e.currentTarget.select()}
          className="font-mono text-xs"
        />
        <CopyButton text={url} label="Copy admin link" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Link
          // Without the code when this browser has it already: links end up in the history.
          href={managedSlugs().includes(slug) ? `/t/${slug}/admin` : url.slice(url.indexOf("/t/"))}
          className={buttonClass()}
        >
          Open admin page
        </Link>
        <Link href={`/t/${slug}`} className={buttonClass("secondary")}>
          View public page
        </Link>
      </div>
    </Card>
  );
}
