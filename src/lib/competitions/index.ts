import research from "../../../research/official.json";
import { checkDesign, type Design, type StageSpec } from "@/engine/design";
import { remake } from "../design-templates";
import {
  parseTournamentConfig,
  TIEBREAKER_LABELS,
  type BasedOn,
  type TournamentConfig,
} from "../tournament-config";
import { configFromForm, DEFAULT_WIZARD_FORM, formFromConfig, withSport } from "../wizard";
import type { WizardForm } from "../wizard";
import { CRICKET_AND_RUGBY } from "./cricket-and-rugby";
import { FOOTBALL } from "./football";
import { OTHER_SPORTS } from "./other-sports";
import { FIDELITY, type Fidelity } from "./fidelity";
import type { Profile } from "./profile";

export type { Fidelity } from "./fidelity";

/**
 * How far a profile can be trusted. The first two have every rule Podium needs confirmed, by the
 * regulations or by the organizer's own pages; PARTIAL ones have gaps that Podium filled in.
 */
export type Status = "REGULATIONS" | "ORGANIZER" | "PARTIAL";

const TOPICS = [
  ["structure", "Team structure", "format"],
  ["advancement", "Qualification", "advancement"],
  ["seeding", "Seeding", "seeding"],
  ["points", "Points", "points"],
  ["tieBreaks", "Level teams", "tie-breaks"],
] as const;

/** One topic of the rules: what it says, if anything, and whether a trusted source says so. */
export interface Fact {
  label: string;
  text: string | null;
  state: "CONFIRMED" | "UNOFFICIAL" | "MISSING" | "NOT_APPLICABLE";
}

/** Everything a page shows about a competition. Plain data, safe to send to the browser. */
export interface Competition {
  id: string;
  name: string;
  sport: string;
  countries: string[];
  region: Profile["region"];
  category: Profile["category"];
  shape: Profile["shape"];
  summary: string;
  teams: number;
  fits: [min: number, max: number] | null;
  stages: number;
  matches: number;
  edition: string;
  status: Status;
  /** How closely Podium plays it, whatever the status. */
  fidelity: Fidelity;
  /** Where the confirmed rules were read. */
  readFrom: string;
  sources: { url: string; unofficial: boolean }[];
  checkedOn: string;
  facts: Fact[];
  special: string[];
  differs: string[];
  assumed: string[];
}

const READ_FROM: Record<string, string> = {
  regulations: "Official regulations",
  "organiser page": "The organizer's own pages",
  "participant page": "A participating club's page",
  "secondary source": "Press or encyclopedia",
};

const PROFILES: readonly Profile[] = [...FOOTBALL, ...CRICKET_AND_RUGBY, ...OTHER_SPORTS];
const profileOf = (id: string) => PROFILES.find((p) => p.id === id);

function describe(profile: Profile): Competition {
  const entry = research.find((r) => r.name === profile.research);
  if (!entry) throw new Error(`No research for ${profile.id}`);
  const trusted = entry.read === "regulations" || entry.read === "organiser page";
  const facts = TOPICS.map(([key, label, tag]): Fact => {
    const text = profile[key];
    if (text === null) return { label, text, state: "NOT_APPLICABLE" };
    if (text === undefined) return { label, text: null, state: "MISSING" };
    const confirmed = trusted && entry.checked.includes(tag);
    return { label, text, state: confirmed ? "CONFIRMED" : "UNOFFICIAL" };
  });
  const complete =
    !profile.assumed && facts.every((f) => f.state !== "MISSING" && f.state !== "UNOFFICIAL");
  const design = { stages: profile.stages(profile.teams), drawSeed: 1 };
  return {
    id: profile.id,
    name: profile.name ?? profile.research,
    sport: profile.sport,
    countries: profile.countries,
    region: profile.region,
    category: profile.category,
    shape: profile.shape,
    summary: profile.summary,
    teams: profile.teams,
    fits: profile.fits ?? null,
    stages: design.stages.length,
    matches: checkDesign(design, profile.teams).stages.reduce((sum, s) => sum + s.matches, 0),
    edition: entry.edition,
    status: !complete ? "PARTIAL" : entry.read === "regulations" ? "REGULATIONS" : "ORGANIZER",
    fidelity: fidelityOf(profile.id),
    readFrom: READ_FROM[entry.read] ?? entry.read,
    sources: [
      ...entry.sources.map((url) => ({ url, unofficial: !trusted })),
      ...(entry.unofficialSources ?? []).map((url) => ({ url, unofficial: true })),
    ],
    checkedOn: entry.on,
    facts,
    special: profile.special ?? [],
    differs: profile.differs,
    assumed: profile.assumed ?? [],
  };
}

function fidelityOf(id: string): Fidelity {
  const found = FIDELITY[id];
  if (!found) throw new Error(`No fidelity for ${id}`);
  return found;
}

export const COMPETITIONS: readonly Competition[] = PROFILES.map(describe);

/** @example competitionById("premier-league")?.teams; // 20 */
export function competitionById(id: string): Competition | undefined {
  return COMPETITIONS.find((c) => c.id === id);
}

/**
 * The format of a real competition, in the same form the organizer fills in by hand, so that
 * every part can be changed. Made for `teams` if its stages allow that number.
 *
 * @example
 * competitionForm("premier-league").custom?.stages[0]?.legs; // 2
 */
export function competitionForm(id: string, teams?: number): WizardForm {
  const profile = profileOf(id);
  const competition = competitionById(id);
  if (!profile || !competition) throw new Error(`Unknown competition ${id}`);
  const [min, max] = sizes(profile);
  const count = teams !== undefined && teams >= min && teams <= max ? teams : profile.teams;
  const usual = withSport({ ...DEFAULT_WIZARD_FORM, format: "CUSTOM" }, profile.sport);
  const config = parseTournamentConfig({
    ...configFromForm(usual),
    ...profile.rules,
    format: "CUSTOM",
    custom: { stages: profile.stages(count), drawSeed: 1 },
    basedOn: { competition: id, name: competition.name, edition: competition.edition },
  });
  return { ...formFromConfig("", profile.sport, config, count), matchRule: usual.matchRule };
}

const sizes = ({ teams, fits }: Profile) => fits ?? ([teams, teams] as const);

/**
 * The same stages for another number of teams, as long as nobody changed them by hand. Null when
 * there is nothing to do.
 */
export function refitCompetition(id: string, design: Design, teams: number): Design | null {
  const profile = profileOf(id);
  return profile ? remake(design, teams, profile.stages, sizes(profile)) : null;
}

/** Both sides come out of the config schema, so their keys are in the same order. */
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const STAGE_FIELDS: Partial<Record<keyof StageSpec, string>> = {
  name: "name",
  kind: "kind of stage",
  entries: "who takes part",
  tie: "how a match is decided",
  finalTie: "how the final is decided",
  draw: "draw",
  maxPerRegion: "teams per region",
  groups: "number of groups",
  groupNames: "group names",
  legs: "how often teams meet",
  crossLegs: "matches between groups",
  extraMeetings: "extra meetings",
  carryOver: "results carried over",
  zones: "marked places",
  rounds: "rounds",
  ending: "end of the stage",
  survivors: "teams that go through",
  thirdPlaceMatch: "match for third place",
};

/**
 * What an organizer changed in an imported format, in words. Empty when it is as Podium made it.
 * The number of teams is left out when it is not known yet.
 *
 * @example
 * customChanges(config, 10); // ["10 teams instead of 8", "Points: 3 / 1 / 0 instead of 2 / 1 / 0"]
 */
export function customChanges(config: TournamentConfig, teams?: number): string[] {
  const profile = config.basedOn && profileOf(config.basedOn.competition);
  if (!profile) return [];
  // Compared with the original made for the same number of teams, so a fitted size is no change.
  const size = teams ?? profile.teams;
  const original = parseTournamentConfig(configFromForm(competitionForm(profile.id, size)));
  const changes: string[] = [];
  if (teams !== undefined && teams !== profile.teams)
    changes.push(`${teams} teams instead of ${profile.teams}`);

  const before = original.custom?.stages ?? [];
  // Stages made again for another number of teams are not a change of their own.
  const after =
    (config.custom && (refitCompetition(profile.id, config.custom, size) ?? config.custom))
      ?.stages ?? [];
  for (const stage of after) {
    const old = before.find((s) => s.id === stage.id);
    if (!old) {
      changes.push(`New stage: ${stage.name}`);
      continue;
    }
    const fields = (Object.keys(STAGE_FIELDS) as (keyof StageSpec)[]).filter(
      (key) => !same(old[key], stage[key]),
    );
    if (fields.length > 0)
      changes.push(`${old.name}: other ${fields.map((key) => STAGE_FIELDS[key]).join(", ")}`);
  }
  for (const old of before)
    if (!after.some((s) => s.id === old.id)) changes.push(`Without the stage ${old.name}`);

  const rule = (label: string, say: (c: TournamentConfig) => string) => {
    if (say(original) !== say(config))
      changes.push(`${label}: ${say(config)} instead of ${say(original)}`);
  };
  rule("Points", (c) => [c.pointsForWin, c.pointsForDraw, c.pointsForLoss].join(" / "));
  rule("Points for a close win and loss", (c) =>
    c.pointsForNarrowWin === undefined
      ? "none"
      : `${c.pointsForNarrowWin} / ${c.pointsForNarrowLoss ?? c.pointsForLoss}`,
  );
  rule("Draws", (c) => (c.allowDraws === false ? "not possible" : "possible"));
  rule("Table order", (c) =>
    c.tiebreakers.map((t) => TIEBREAKER_LABELS[t].toLowerCase()).join(", "),
  );
  rule("Overs", (c) => String(c.overs ?? "none"));
  rule("Score of a forfeit", (c) => `${c.walkoverScore.winner}-${c.walkoverScore.loser}`);
  if (!same(original.bonus, config.bonus)) changes.push("Other bonus points");
  return changes;
}

/** Where a format comes from and how it differs, for pages that show a tournament. */
export interface Basis extends BasedOn {
  changes: string[];
}

/** The origin of a tournament's format, or null when it was made from scratch. */
export function basisOf(config: TournamentConfig, teams?: number): Basis | null {
  return config.basedOn ? { ...config.basedOn, changes: customChanges(config, teams) } : null;
}
