"use client";

import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import type { BonusRules, Tiebreaker } from "@/engine/types";
import { asDesign } from "@/lib/design-edit";
import { sportProfile } from "@/lib/sports";
import { tieText } from "@/lib/stage-flow";
import { moveItem } from "@/lib/team-list";
import {
  FORMAT_LABELS,
  FORMATS,
  SWISS_ORDER,
  TIEBREAKER_LABELS,
  TIEBREAKERS,
  type Format,
} from "@/lib/tournament-config";
import {
  configFromForm,
  stopsAtRecord,
  usesLeagueRules,
  usesLegs,
  usesSwiss,
  type WizardForm,
} from "@/lib/wizard";
import { Designer } from "./designer";
import { Checkbox, MatchRuleField, NumberField, SwissEndingFields } from "./fields";
import { FormatMark } from "./format-mark";
import { StageFlow } from "./stage-flow";

interface Props {
  form: WizardForm;
  errors: Record<string, string>;
  onChange: (fields: Partial<WizardForm>) => void;
  /** The stages were chosen beforehand, so there is no need to ask for a format again. */
  chosen?: boolean;
}

const FORMAT_HELP: Record<Format, string> = {
  ROUND_ROBIN: "Everyone plays everyone. The table decides the winner.",
  SINGLE_ELIM: "Lose once and you are out. The quickest way to a winner.",
  DOUBLE_ELIM: "Out after two defeats, so one bad match is not the end.",
  GROUP_KNOCKOUT: "Small leagues first, then the best teams play a knockout.",
  SWISS: "A few rounds against teams on the same score. Nobody is knocked out.",
  CUSTOM: "Build it from stages, or start from a proven shape and change it.",
};

/** Choose a format, see its shape, and change its rules. Used when creating and before the start. */
export function FormatEditor({ form, errors, onChange, chosen = false }: Props) {
  return (
    <div className="space-y-8">
      {!chosen && (
        <fieldset>
          <legend className="mb-3 text-lg font-semibold">Format</legend>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FORMATS.map((f) => (
              <label
                key={f}
                className={`relative flex cursor-pointer gap-3 rounded-md border p-4 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-600 ${
                  form.format === f
                    ? "border-accent-600 bg-accent-50 ring-1 ring-accent-600 dark:border-accent-500 dark:bg-accent-900/40 dark:ring-accent-500"
                    : "border-slate-300 bg-white hover:border-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-500"
                }`}
              >
                <input
                  type="radio"
                  name="format"
                  value={f}
                  checked={form.format === f}
                  onChange={() => onChange({ format: f })}
                  className="absolute inset-0 cursor-pointer appearance-none rounded-md focus-visible:outline-none"
                />
                <FormatMark
                  format={f}
                  className={`mt-0.5 shrink-0 ${form.format === f ? "text-accent-700 dark:text-accent-500" : "text-slate-500 dark:text-slate-400"}`}
                />
                <span>
                  <span className="block font-semibold">{FORMAT_LABELS[f]}</span>
                  <span className="mt-0.5 block text-slate-600 dark:text-slate-300">
                    {FORMAT_HELP[f]}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {form.format === "CUSTOM" ? (
        <div>
          <Designer
            design={form.custom}
            teams={form.teams}
            matchRule={form.matchRule}
            onChange={(custom) => onChange({ custom })}
            // Other stages have nothing to do with the competition the first ones came from.
            onReplace={(custom) => onChange({ custom, basedOn: null })}
          />
          {errors.custom && (
            <p role="alert" className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
              {errors.custom}
            </p>
          )}
        </div>
      ) : (
        <>
          <StandardSettings form={form} errors={errors} onChange={onChange} />
          <section aria-labelledby="shape">
            <h3 id="shape" className="mb-3 text-lg font-semibold">
              With {form.teams} teams
            </h3>
            <StageFlow design={asDesign(configFromForm(form), form.teams)} teams={form.teams} />
          </section>
        </>
      )}

      {usesLeagueRules(form.format) && <TableRules form={form} onChange={onChange} />}
    </div>
  );
}

function StandardSettings({ form, errors, onChange }: Props) {
  const knockout = form.format === "SINGLE_ELIM" || form.format === "GROUP_KNOCKOUT";
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {form.format === "GROUP_KNOCKOUT" && (
          <>
            <NumberField
              label="Number of groups"
              value={form.groups}
              min={1}
              max={32}
              error={errors.groups}
              onChange={(groups) => onChange({ groups })}
            />
            <NumberField
              label="Teams advancing per group"
              value={form.advancePerGroup}
              min={1}
              max={8}
              error={errors.advancePerGroup}
              onChange={(advancePerGroup) => onChange({ advancePerGroup })}
            />
          </>
        )}
        {usesLegs(form.format) && (
          <Field label="Everyone meets">
            {(id) => (
              <Select
                id={id}
                value={form.legs}
                onChange={(e) => onChange({ legs: Number(e.target.value) as 1 | 2 })}
              >
                <option value={1}>once</option>
                <option value={2}>twice, home and away</option>
              </Select>
            )}
          </Field>
        )}
        {form.format === "SWISS" && (
          <SwissEndingFields
            value={form.swissEnding}
            onChange={(ending) => onChange({ swissEnding: ending ?? null })}
            rounds={
              <Field label="Rounds" hint="More rounds also sort out the teams in the middle.">
                {(id, describedBy) => (
                  <Select
                    id={id}
                    aria-describedby={describedBy}
                    value={Number.isNaN(form.swissRounds) ? "" : form.swissRounds}
                    onChange={(e) =>
                      onChange({
                        swissRounds: e.target.value ? Number(e.target.value) : Number.NaN,
                      })
                    }
                  >
                    <option value="">Enough for one clear winner</option>
                    {Array.from({ length: 15 }, (_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            }
          />
        )}
        <MatchRuleField
          label="Each match is"
          value={form.matchRule}
          twoLegs={knockout}
          hint={
            form.format === "GROUP_KNOCKOUT" && form.matchRule.type === "TWO_LEGS"
              ? "Group matches are still played once."
              : undefined
          }
          onChange={(matchRule) => onChange({ matchRule })}
        />
      </div>
      {knockout && (
        <Checkbox
          label="Play a third-place match"
          checked={form.thirdPlaceMatch}
          onChange={(thirdPlaceMatch) => onChange({ thirdPlaceMatch })}
        />
      )}
      {form.format === "DOUBLE_ELIM" && (
        <Checkbox
          label="If the unbeaten team loses the final, play it again, so that nobody goes out after one defeat"
          checked={form.grandFinalReset}
          onChange={(grandFinalReset) => onChange({ grandFinalReset })}
        />
      )}
    </div>
  );
}

/** Points and tiebreakers, folded away behind a sentence that says what they are now. */
function TableRules({ form, onChange }: Omit<Props, "errors">) {
  const sport = sportProfile(form.sport);
  const narrow = Number.isFinite(form.pointsForNarrowWin);
  const unused = TIEBREAKERS.filter(
    (t) => !form.tiebreakers.includes(t) && (t !== "netRunRate" || form.overs !== null),
  );
  const order = (tiebreakers: Tiebreaker[]) => onChange({ tiebreakers });
  const [first, ...next] = form.tiebreakers.map((t) => TIEBREAKER_LABELS[t].toLowerCase());
  const swissOnly = form.format === "SWISS";
  const needsWinners = stopsAtRecord(form);
  const allowDraws = form.allowDraws && !needsWinners;
  const draws = allowDraws
    ? `${form.pointsForDraw} for a draw`
    : "no draws, every match needs a winner";
  return (
    <details className="group rounded-lg border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <summary className="cursor-pointer">
        <span className="font-semibold">Points and tiebreakers</span>
        <span className="mt-1 block text-sm text-slate-600 dark:text-slate-300">
          {form.pointsForWin} for a win, {draws}, {form.pointsForLoss} for a loss
          {narrow &&
            `, ${form.pointsForNarrowWin} and ${form.pointsForNarrowLoss} for a narrow win and loss`}
          {form.bonus && ", and bonus points"}.{" "}
          {swissOnly
            ? `Level teams are separated by ${SWISS_ORDER[1]}`
            : `The table is ordered by ${[first ?? "seeding", ...next.slice(0, 2)].join(", then ")}`}
          .
          {sport.name !== "Other" &&
            !form.basedOn &&
            ` These are common ${sport.name.toLowerCase()} rules.`}
        </span>
      </summary>
      <div className="mt-5 space-y-6">
        <fieldset>
          <legend className="mb-3 font-semibold">Points</legend>
          <div className="grid grid-cols-3 gap-3 sm:max-w-md">
            <NumberField
              label="Win"
              value={form.pointsForWin}
              min={-10}
              max={10}
              step={0.5}
              onChange={(pointsForWin) => onChange({ pointsForWin })}
            />
            <NumberField
              label="Draw"
              value={form.pointsForDraw}
              min={-10}
              max={10}
              step={0.5}
              onChange={(pointsForDraw) => onChange({ pointsForDraw })}
            />
            <NumberField
              label="Loss"
              value={form.pointsForLoss}
              min={-10}
              max={10}
              step={0.5}
              onChange={(pointsForLoss) => onChange({ pointsForLoss })}
            />
          </div>
          <div className="mt-4 space-y-2">
            <Checkbox
              label={
                needsWinners
                  ? "Matches can end in a draw (not when teams stop at a number of wins)"
                  : "Matches can end in a draw"
              }
              checked={allowDraws}
              disabled={needsWinners}
              onChange={(allowDraws) => onChange({ allowDraws })}
            />
            <Checkbox
              label="Other points when it was close: after overtime, on penalties, or by one set"
              checked={narrow}
              onChange={(on) =>
                onChange({
                  pointsForNarrowWin: on ? 2 : Number.NaN,
                  pointsForNarrowLoss: on ? 1 : Number.NaN,
                })
              }
            />
          </div>
          {narrow && (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-xs">
              <NumberField
                label="Narrow win"
                value={form.pointsForNarrowWin}
                min={-10}
                max={10}
                step={0.5}
                onChange={(pointsForNarrowWin) => onChange({ pointsForNarrowWin })}
              />
              <NumberField
                label="Narrow loss"
                value={form.pointsForNarrowLoss}
                min={-10}
                max={10}
                step={0.5}
                onChange={(pointsForNarrowLoss) => onChange({ pointsForNarrowLoss })}
              />
            </div>
          )}
        </fieldset>
        <BonusFields bonus={form.bonus} onChange={(bonus) => onChange({ bonus })} />
        {form.matchRule.type === "SINGLE" && <OversFields form={form} onChange={onChange} />}
        {usesSwiss(form) && (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            A Swiss table is always ordered by {SWISS_ORDER.join(", then ")}.
            {!swissOnly && " The order below is for the other tables."}
          </p>
        )}
        {!swissOnly && (
          <fieldset>
            <legend className="mb-1 font-semibold">The table is ordered by</legend>
            <ol className="max-w-lg divide-y divide-slate-200 dark:divide-slate-800">
              {form.tiebreakers.map((t, i) => (
                <li key={t} className="flex items-center gap-1 py-1 text-sm">
                  <span className="w-6 tabular-nums text-slate-500 dark:text-slate-400">
                    {i + 1}
                  </span>
                  <span className="flex-1">{TIEBREAKER_LABELS[t]}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={i === 0}
                    aria-label={`Move ${TIEBREAKER_LABELS[t]} up`}
                    onClick={() => order(moveItem(form.tiebreakers, i, i - 1))}
                  >
                    ↑
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={i === form.tiebreakers.length - 1}
                    aria-label={`Move ${TIEBREAKER_LABELS[t]} down`}
                    onClick={() => order(moveItem(form.tiebreakers, i, i + 1))}
                  >
                    ↓
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Do not use ${TIEBREAKER_LABELS[t]}`}
                    onClick={() => order(form.tiebreakers.filter((x) => x !== t))}
                  >
                    ✕
                  </Button>
                </li>
              ))}
            </ol>
            {unused.length > 0 && (
              <div className="mt-2 max-w-xs">
                <Field label="Add another">
                  {(id) => (
                    <Select
                      id={id}
                      value=""
                      onChange={(e) => order([...form.tiebreakers, e.target.value as Tiebreaker])}
                    >
                      <option value="" disabled>
                        Choose…
                      </option>
                      {unused.map((t) => (
                        <option key={t} value={t}>
                          {TIEBREAKER_LABELS[t]}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>
            )}
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              Include seeding to settle teams that are still level by your team list.
            </p>
          </fieldset>
        )}
      </div>
    </details>
  );
}

function BonusFields({
  bonus,
  onChange,
}: {
  bonus: BonusRules | null;
  onChange: (bonus: BonusRules | null) => void;
}) {
  const set = (fields: Partial<BonusRules>) => bonus && onChange({ ...bonus, ...fields });
  const rule = (key: "lossWithin" | "winBy", label: string, margin: string, start: number) =>
    bonus && (
      <div>
        <Checkbox
          label={label}
          checked={bonus[key] !== undefined}
          onChange={(on) => set({ [key]: on ? { margin: start, points: 1 } : undefined })}
        />
        {bonus[key] && (
          <div className="mt-2 grid grid-cols-2 gap-3 sm:max-w-xs">
            <NumberField
              label={margin}
              value={bonus[key].margin}
              min={1}
              max={999}
              onChange={(n) => set({ [key]: { margin: n, points: bonus[key]?.points ?? 1 } })}
            />
            <NumberField
              label="Points for it"
              value={bonus[key].points}
              min={0.5}
              max={10}
              step={0.5}
              onChange={(n) => set({ [key]: { margin: bonus[key]?.margin ?? start, points: n } })}
            />
          </div>
        )}
      </div>
    );
  return (
    <fieldset>
      <legend className="mb-3 font-semibold">Bonus points</legend>
      <div className="space-y-3">
        <Checkbox
          label="Teams can earn bonus points, as in rugby"
          checked={bonus !== null}
          onChange={(on) => onChange(on ? { manual: 1 } : null)}
        />
        {bonus && (
          <>
            <div className="sm:max-w-xs">
              <NumberField
                label="Most you can award a team by hand in a match"
                hint="For anything Podium does not count, such as four tries. You enter them with the result."
                value={bonus.manual}
                min={0}
                max={10}
                onChange={(manual) => set({ manual })}
              />
            </div>
            {rule("lossWithin", "For losing by a little, added by Podium", "At most this much", 7)}
            {rule("winBy", "For winning by a lot, added by Podium", "At least this much", 15)}
          </>
        )}
      </div>
    </fieldset>
  );
}

/** Overs make the net run rate possible, and only that needs them. */
function OversFields({ form, onChange }: Omit<Props, "errors">) {
  const overs = (n: number | null) =>
    onChange({
      overs: n,
      tiebreakers:
        n === null
          ? form.tiebreakers.filter((t) => t !== "netRunRate")
          : form.tiebreakers.includes("netRunRate")
            ? form.tiebreakers
            : ["points", "wins", "netRunRate", "headToHead", "seed", "alphabetical"],
    });
  return (
    <fieldset>
      <legend className="mb-3 font-semibold">Overs</legend>
      <div className="space-y-3">
        <Checkbox
          label="Played in overs, as in cricket, with a net run rate in the table"
          checked={form.overs !== null}
          onChange={(on) => overs(on ? 20 : null)}
        />
        {form.overs !== null && (
          <div className="sm:max-w-xs">
            <NumberField
              label="Overs for each side"
              hint="You enter the overs each side batted with every result."
              value={form.overs}
              min={1}
              max={100}
              onChange={(n) => onChange({ overs: n })}
            />
          </div>
        )}
      </div>
    </fieldset>
  );
}

/**
 * One line about a chosen format, for the review.
 *
 * @example
 * formatSummary({ ...DEFAULT_WIZARD_FORM, format: "SINGLE_ELIM" }); // "Single elimination, single matches"
 */
export function formatSummary(form: WizardForm): string {
  if (form.format === "CUSTOM")
    return `${FORMAT_LABELS.CUSTOM}: ${(form.custom?.stages ?? []).map((s) => s.name).join(", then ")}`;
  return `${FORMAT_LABELS[form.format]}, ${tieText(form.matchRule)}`;
}
