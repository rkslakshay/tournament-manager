import type { Design } from "@/engine/design";
import type { TieRule } from "@/engine/tie";
import type { BonusRules, SwissEnding, Tiebreaker } from "@/engine/types";
import { createTournamentBody, type CreateTournamentBody } from "./api-schemas";
import { sportProfile } from "./sports";
import type {
  BasedOn,
  EditPolicy,
  Format,
  TournamentConfig,
  TournamentConfigInput,
} from "./tournament-config";

/** Raw state of the create wizard, as typed by the organizer. */
export interface WizardForm {
  name: string;
  sport: string;
  /** How many teams are expected. Only for previews; the real teams are added later. */
  teams: number;
  format: Format;
  legs: 1 | 2;
  pointsForWin: number;
  pointsForDraw: number;
  pointsForLoss: number;
  allowDraws: boolean;
  /** Points for wins and losses in overtime or by one game; NaN means "as any other". */
  pointsForNarrowWin: number;
  pointsForNarrowLoss: number;
  bonus: BonusRules | null;
  /** Overs a side bats; null where there are none. */
  overs: number | null;
  tiebreakers: Tiebreaker[];
  matchRule: TieRule;
  thirdPlaceMatch: boolean;
  grandFinalReset: boolean;
  groups: number;
  advancePerGroup: number;
  /** Swiss rounds; NaN means "decide from the team count at start". */
  swissRounds: number;
  swissEnding: SwissEnding | null;
  custom: Design | null;
  /** The real competition the stages and rules came from. */
  basedOn: BasedOn | null;
  editPolicy: EditPolicy;
  walkoverScore: { winner: number; loser: number };
}

/** What a sport's usual rules fill in. */
function rulesOf(sport: string) {
  const { points, allowDraws, tie, tiebreakers, walkover, bonus, overs } = sportProfile(sport);
  return {
    pointsForWin: points.win,
    pointsForDraw: points.draw,
    pointsForLoss: points.loss,
    pointsForNarrowWin: points.narrowWin ?? Number.NaN,
    pointsForNarrowLoss: points.narrowLoss ?? Number.NaN,
    allowDraws,
    matchRule: tie,
    tiebreakers: [...tiebreakers],
    walkoverScore: walkover,
    bonus,
    overs,
  };
}

export const DEFAULT_WIZARD_FORM: WizardForm = {
  name: "",
  sport: "",
  teams: 8,
  format: "ROUND_ROBIN",
  legs: 1,
  ...rulesOf(""),
  thirdPlaceMatch: false,
  grandFinalReset: true,
  groups: 2,
  advancePerGroup: 2,
  swissRounds: Number.NaN,
  swissEnding: null,
  custom: null,
  basedOn: null,
  editPolicy: "RESET_DOWNSTREAM",
};

/**
 * Set the sport, and its usual rules when it is another sport than before. Typing a longer name
 * for the same sport keeps what was changed by hand.
 *
 * @example
 * withSport(DEFAULT_WIZARD_FORM, "Volleyball").matchRule; // { type: "BEST_OF", games: 5 }
 */
export function withSport(form: WizardForm, sport: string): WizardForm {
  const same = sportProfile(sport) === sportProfile(form.sport);
  if (same) return { ...form, sport };
  const rules = rulesOf(sport);
  return {
    ...form,
    ...rules,
    sport,
    custom: form.custom && withMatchRule(form.custom, rules.matchRule),
  };
}

/**
 * The same design in a sport that is played in games: every match becomes a best-of.
 *
 * @example
 * withMatchRule(design, { type: "BEST_OF", games: 3 }).stages[0].tie; // best of 3
 */
export function withMatchRule(design: Design, rule: TieRule): Design {
  if (rule.type !== "BEST_OF") return design;
  return {
    ...design,
    stages: design.stages.map((s) => ({
      ...s,
      tie: rule,
      ...(s.finalTie && { finalTie: rule }),
    })),
  };
}

/** Formats with league tables, which use points. */
export function usesLeagueRules(format: Format): boolean {
  return format !== "SINGLE_ELIM" && format !== "DOUBLE_ELIM";
}

/** Whether any table is a Swiss one, which has its own order. */
export function usesSwiss({ format, custom }: { format: Format; custom?: Design | null }): boolean {
  return (
    format === "SWISS" || (format === "CUSTOM" && !!custom?.stages.some((s) => s.kind === "SWISS"))
  );
}

/** Whether teams stop at a number of wins or losses, so that no match can be drawn. */
export function stopsAtRecord(form: WizardForm): boolean {
  return form.format === "CUSTOM"
    ? !!form.custom?.stages.some((s) => s.kind === "SWISS" && s.ending?.type === "RECORD")
    : form.format === "SWISS" && form.swissEnding?.type === "RECORD";
}

/** Formats where every pairing can be played over one or two legs. */
export function usesLegs(format: Format): boolean {
  return format === "ROUND_ROBIN" || format === "GROUP_KNOCKOUT";
}

/**
 * The config a form stands for, keeping only the settings that apply to its format.
 *
 * @example
 * configFromForm({ ...DEFAULT_WIZARD_FORM, format: "SWISS" }).legs; // undefined
 */
export function configFromForm(form: WizardForm): TournamentConfigInput {
  const { format } = form;
  const knockout = format === "SINGLE_ELIM" || format === "GROUP_KNOCKOUT";
  return {
    format,
    editPolicy: form.editPolicy,
    walkoverScore: form.walkoverScore,
    ...(usesLegs(format) && { legs: form.legs }),
    ...(format === "SWISS" &&
      Number.isFinite(form.swissRounds) && { swissRounds: form.swissRounds }),
    ...(format === "SWISS" && form.swissEnding && { swissEnding: form.swissEnding }),
    ...(form.overs !== null && { overs: form.overs }),
    ...(usesLeagueRules(format) && {
      pointsForWin: form.pointsForWin,
      pointsForDraw: form.pointsForDraw,
      pointsForLoss: form.pointsForLoss,
      tiebreakers: form.tiebreakers,
      allowDraws: form.allowDraws && !stopsAtRecord(form),
      ...(form.bonus && { bonus: form.bonus }),
      ...(Number.isFinite(form.pointsForNarrowWin) && {
        pointsForNarrowWin: form.pointsForNarrowWin,
      }),
      ...(Number.isFinite(form.pointsForNarrowLoss) && {
        pointsForNarrowLoss: form.pointsForNarrowLoss,
      }),
    }),
    ...(format !== "CUSTOM" && form.matchRule.type !== "SINGLE" && { matchRule: form.matchRule }),
    ...(knockout && { thirdPlaceMatch: form.thirdPlaceMatch }),
    ...(format === "DOUBLE_ELIM" && { grandFinalReset: form.grandFinalReset }),
    ...(format === "GROUP_KNOCKOUT" && {
      groups: form.groups,
      advancePerGroup: form.advancePerGroup,
    }),
    ...(format === "CUSTOM" && { custom: form.custom ?? undefined }),
    ...(format === "CUSTOM" && form.basedOn && { basedOn: form.basedOn }),
  } as TournamentConfigInput;
}

/**
 * The form for changing an existing tournament's format.
 *
 * @example
 * formFromConfig("Cup", "Chess", config, 8).format; // the current format
 */
export function formFromConfig(
  name: string,
  sport: string,
  config: TournamentConfig,
  teams: number,
): WizardForm {
  return {
    ...DEFAULT_WIZARD_FORM,
    name,
    sport,
    teams,
    format: config.format,
    legs: config.legs,
    pointsForWin: config.pointsForWin,
    pointsForDraw: config.pointsForDraw,
    pointsForLoss: config.pointsForLoss,
    pointsForNarrowWin: config.pointsForNarrowWin ?? Number.NaN,
    pointsForNarrowLoss: config.pointsForNarrowLoss ?? Number.NaN,
    allowDraws: config.allowDraws ?? true,
    matchRule: config.matchRule ?? { type: "SINGLE" },
    tiebreakers: [...config.tiebreakers],
    walkoverScore: config.walkoverScore,
    thirdPlaceMatch: config.thirdPlaceMatch,
    grandFinalReset: config.grandFinalReset,
    groups: config.groups ?? 2,
    advancePerGroup: config.advancePerGroup ?? 2,
    swissRounds: config.swissRounds ?? Number.NaN,
    swissEnding: config.swissEnding ?? null,
    bonus: config.bonus ?? null,
    overs: config.overs ?? null,
    custom: config.custom ?? null,
    basedOn: config.basedOn ?? null,
    editPolicy: config.editPolicy,
  };
}

/**
 * Turn wizard state into a validated create request. Returns field errors keyed by form field
 * instead of throwing.
 *
 * @example
 * buildCreateRequest({ ...DEFAULT_WIZARD_FORM, name: "Cup", sport: "Chess" }).ok; // true
 */
export function buildCreateRequest(
  form: WizardForm,
): { ok: true; body: CreateTournamentBody } | { ok: false; errors: Record<string, string> } {
  const candidate = { name: form.name, sport: form.sport, config: configFromForm(form) };
  const parsed = createTournamentBody.safeParse(candidate);
  if (parsed.success) return { ok: true, body: parsed.data };
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    // Problems inside a design belong to the designer, whatever field they are in.
    const key = issue.path.includes("custom")
      ? "custom"
      : String(issue.path[issue.path.length - 1] ?? "form");
    errors[key] ??= issue.message;
  }
  return { ok: false, errors };
}

/**
 * The organizer's private admin URL. The code is in the fragment, which browsers never send to a
 * server, so it stays out of hosting logs and `Referer` headers.
 */
export function adminUrl(origin: string, slug: string, token: string): string {
  return `${origin}/t/${slug}/admin#token=${encodeURIComponent(token)}`;
}
