"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { managedSlugs, saveAdminToken } from "@/components/admin/use-admin-token";
import { Icon } from "@/components/icon";
import { TournamentPreview } from "@/components/tournament-preview";
import { CopyButton } from "@/components/copy-button";
import { EmailLink } from "@/components/email-link";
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
import { useHydrated } from "@/components/use-hydrated";
import { useInvite } from "@/components/use-invite";
import { checkDesign } from "@/engine/design";
import { apiFetch, ApiError } from "@/lib/api-client";
import { asDesign } from "@/lib/design-edit";
import { clearDraft, readDraft, rememberCompetition, saveDraft } from "@/lib/device-store";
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
  const hydrated = useHydrated();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<WizardForm>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const invite = useInvite();
  const [created, setCreated] = useState<{ slug: string; url: string } | null>(null);

  /** Which way the steps slide. */
  const [back, setBack] = useState(false);
  /** A tournament somebody began on this device and did not finish. */
  const [draft, setDraft] = useState<WizardForm | null>(null);
  useEffect(() => setDraft(readDraft()), []);
  const untouched = useRef(form);
  useEffect(() => {
    // An older draft stays until this one has a name of its own.
    if (form === untouched.current || created || !form.name.trim()) return;
    setDraft(null);
    saveDraft(form);
  }, [form, created]);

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
    if (fitted)
      setForm((f) => {
        const next = { ...f, custom: fitted };
        // Fitting is not something the organizer did.
        if (f === untouched.current) untouched.current = next;
        return next;
      });
  }, [competitions, basedOn, custom, teams]);

  function go(to: number) {
    setBack(to < step);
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
          invite: invite.code,
        },
      );
      // So closing this page before opening the admin link does not lose the tournament.
      saveAdminToken(slug, adminToken);
      invite.accepted();
      clearDraft();
      setCreated({ slug, url: adminUrl(window.location.origin, slug, adminToken) });
    } catch (error) {
      invite.check(error);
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
      <ol className="mb-10 flex max-w-2xl" aria-label="Progress">
        {STEPS.map((label, i) => (
          <li
            key={label}
            aria-current={i === step ? "step" : undefined}
            className="relative flex-1 last:flex-none"
          >
            {i < STEPS.length - 1 && (
              <span aria-hidden className="absolute top-5 right-2 left-12 h-0.5 bg-line-strong">
                <span
                  className={`block h-full origin-left bg-gold transition-transform duration-700 ease-in-out ${i < step ? "" : "scale-x-0"}`}
                />
              </span>
            )}
            <button
              type="button"
              disabled={i >= step}
              onClick={() => go(i)}
              className="group flex min-h-10 flex-col items-start gap-2 rounded-control text-left text-sm"
            >
              <span
                className={`font-score flex size-10 items-center justify-center rounded-full border-2 text-base font-extrabold transition duration-500 ${
                  i < step
                    ? "border-gold bg-gold text-navy group-hover:bg-gold-bright"
                    : i === step
                      ? "scale-110 border-gold bg-surface text-fg ring-4 ring-gold/25"
                      : "border-line-strong bg-surface text-muted"
                }`}
              >
                {i < step ? <Icon name="check" className="size-5 animate-pop" /> : i + 1}
              </span>
              <span className={i === step ? "font-bold" : "text-muted"}>{label}</span>
            </button>
          </li>
        ))}
      </ol>
      <h2 id="wizard-step" className="sr-only">
        Step {step + 1}: {STEPS[step]}
      </h2>

      {draft && step === 0 && (
        <div className="mb-8 flex max-w-xl animate-rise flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface p-4 text-sm shadow-card">
          <p className="min-w-0">
            You did not finish <strong className="break-words">{draft.name}</strong>.
          </p>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearDraft();
                setDraft(null);
              }}
            >
              Discard
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setForm(draft)}>
              Continue with it
            </Button>
          </div>
        </div>
      )}
      <div className="-mx-4 overflow-x-clip px-4">
        <div key={step} className={back ? "animate-back" : "animate-forward"}>
          {form.basedOn && (
            <div className={`mb-8 ${step === 0 ? "max-w-xl" : ""}`}>
              <BasedOn key={step} form={form} open={step === 2} />
            </div>
          )}
          {step === 0 && (
            <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]">
              <Basics form={form} errors={errors} update={update} setForm={setForm} />
              <TournamentPreview form={form} />
            </div>
          )}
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
        </div>
      </div>

      {invite.field && <div className="mt-6 max-w-md">{invite.field}</div>}
      {submitError && (
        <p role="alert" className="mt-4 animate-nudge text-sm font-medium text-danger">
          {submitError}
        </p>
      )}
      <div
        className={`mt-10 flex gap-3 border-t border-line pt-6 max-sm:*:flex-1 ${step === 0 ? "max-w-xl" : ""}`}
      >
        {step < STEPS.length - 1 ? (
          // Without its scripts the browser would send the form itself, and lose what was typed.
          <Button type={hydrated ? "submit" : "button"} size="lg">
            Next
          </Button>
        ) : (
          <Button variant="gold" onClick={submit} disabled={submitting} busy={submitting} size="lg">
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
    <Card className="space-y-6">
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
    </Card>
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
          [
            "Table order",
            form.tiebreakers
              .map((t, i) => (i === 0 ? TIEBREAKER_LABELS[t] : TIEBREAKER_LABELS[t].toLowerCase()))
              .join(", then "),
          ],
        ] as Array<[string, string]>)
      : []),
    ["Forfeits", `Counted as ${walkoverScore.winner}–${walkoverScore.loser}, or the whole series`],
  ];
  return (
    <div className="space-y-8">
      <dl className="stagger max-w-3xl divide-y divide-line overflow-hidden rounded-card border border-line bg-surface text-sm shadow-card">
        {rows.map(([term, value]) => (
          <div key={term} className="grid grid-cols-[6rem_1fr] gap-4 px-5 py-3">
            <dt className="text-muted">{term}</dt>
            <dd className="font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="review-shape">
        <h3 id="review-shape" className="font-display mb-4 text-xl font-bold">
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

/** Shows the admin link of a new tournament, once. */
export function Created({ slug, url }: { slug: string; url: string }) {
  return (
    <Card className="max-w-2xl animate-pop space-y-5 sm:p-8" role="status">
      <div className="flex items-center gap-4">
        {/* A ring that closes, then the tick. */}
        <svg aria-hidden viewBox="0 0 56 56" className="size-14 shrink-0 fill-none stroke-gold">
          <circle
            cx={28}
            cy={28}
            r={25}
            pathLength={1}
            strokeWidth={4}
            className="origin-center -rotate-90 animate-draw"
          />
          <path
            d="M17 29l8 8 15-17"
            pathLength={1}
            strokeWidth={5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-draw"
            style={{ "--i": 9 } as CSSProperties}
          />
        </svg>
        <h2 className="font-display text-2xl font-extrabold sm:text-3xl">Tournament created</h2>
      </div>
      <div className="rounded-card border border-warn-line bg-warn-soft p-4 text-sm text-warn-ink">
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
        <EmailLink url={url} />
      </div>
      <div className="flex flex-wrap gap-3">
        <Link
          // Without the code when this browser has it already: links end up in the history.
          href={managedSlugs().includes(slug) ? `/t/${slug}/admin` : url.slice(url.indexOf("/t/"))}
          className={buttonClass("gold", "lg")}
        >
          Open admin page
        </Link>
        <Link href={`/t/${slug}`} className={buttonClass("secondary", "lg")}>
          View public page
        </Link>
      </div>
    </Card>
  );
}
