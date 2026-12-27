import { createHash } from "node:crypto";
import { basisOf } from "@/lib/competitions";
import { isCleanText } from "@/lib/text";
import { championOf, type PublicMatch, type PublicStage, type PublicView } from "@/lib/public-view";
import type { Tx } from "../db";
import { overallOf, standingsOf, tieRuleOf } from "./tables";
import { notFound } from "../errors";
import {
  loadAggregate,
  type StoredMatch,
  type StoredStage,
  type TournamentAggregate,
} from "../repositories/tournament-repository";

/** The public view, ready to be sent. Shared between requests, so nobody may change it. */
export interface PublishedView {
  view: PublicView;
  json: string;
  /** Names this exact content, for `If-None-Match`. */
  etag: string;
}

/** Views kept in memory hold at most this many characters of JSON together; the largest has 0.7M. */
const MAX_KEPT = 10_000_000;
/** By slug, least recently used first. */
const kept = new Map<string, { version: string; published: PublishedView }>();
/** Loads under way, so that many viewers refreshing at once share one. */
const loading = new Map<string, Promise<PublishedView | null>>();
/** Tries to read a tournament between two changes before settling for one that may be mixed. */
const LOAD_TRIES = 5;

/**
 * Read-only view of a tournament for the public page: matches plus standings derived from the
 * results. Contains no admin token hash.
 *
 * Every call asks the database for the tournament's revision, which each change raises in its own
 * transaction, and builds the view again only when that is new. So a kept view is never out of
 * date, whichever server made the change, and a removed tournament is gone at once.
 */
export async function publishedView(db: Tx, slug: string): Promise<PublishedView> {
  if (!isCleanText(slug)) throw notFound("Tournament");
  for (let left = LOAD_TRIES; ; left--) {
    const current = await versionOf(db, slug);
    if (!current) {
      kept.delete(slug);
      throw notFound("Tournament");
    }
    const { id, version } = current;
    const hit = kept.get(slug);
    if (hit?.version === version) {
      kept.delete(slug);
      kept.set(slug, hit);
      return hit.published;
    }
    let load = loading.get(version);
    if (!load) {
      load = loadView(db, slug, id, version, left <= 1).finally(() => loading.delete(version));
      loading.set(version, load);
    }
    const published = await load;
    if (published) return published;
  }
}

export async function getPublicView(db: Tx, slug: string): Promise<PublicView> {
  return (await publishedView(db, slug)).view;
}

/** The id is part of it: a slug can come back for another tournament (`npm run db:seed`). */
async function versionOf(db: Tx, slug: string): Promise<{ id: string; version: string } | null> {
  const row = await db.tournament.findUnique({
    where: { slug },
    select: { id: true, revision: true },
  });
  return row && { id: row.id, version: `${row.id}:${row.revision}` };
}

/** Null when the tournament changed while it was read: its parts may not belong together. */
async function loadView(
  db: Tx,
  slug: string,
  id: string,
  version: string,
  acceptMixed: boolean,
): Promise<PublishedView | null> {
  const aggregate = await loadAggregate(db, id);
  const venues = await db.venue.findMany({
    where: { tournamentId: id },
    orderBy: { name: "asc" },
  });
  const unchanged = (await versionOf(db, slug))?.version === version;
  if (!unchanged && !acceptMixed) return null;
  const view = toPublicView(aggregate, venues);
  const json = JSON.stringify(view);
  const etag = `"${createHash("sha256").update(json).digest("base64url").slice(0, 22)}"`;
  const published = { view, json, etag };
  if (unchanged) keep(slug, version, published);
  return published;
}

function keep(slug: string, version: string, published: PublishedView): void {
  kept.delete(slug);
  kept.set(slug, { version, published });
  let size = [...kept.values()].reduce((sum, k) => sum + k.published.json.length, 0);
  for (const [oldest, k] of kept) {
    if (size <= MAX_KEPT) break;
    kept.delete(oldest);
    size -= k.published.json.length;
  }
}

export function toPublicView(
  aggregate: TournamentAggregate,
  venues: Array<{ id: string; name: string }>,
): PublicView {
  const { tournament, teams } = aggregate;
  const { config } = tournament;
  const stages = aggregate.stages.map((stage) => toPublicStage(stage, aggregate));
  return {
    tournament: {
      slug: tournament.slug,
      name: tournament.name,
      sport: tournament.sport,
      status: tournament.status,
      format: config.format,
      // The teams so far, also before the start, so a different number shows as a change.
      basis: basisOf(config, teams.length > 0 ? teams.length : undefined),
      rules: {
        legs: config.legs,
        pointsForWin: config.pointsForWin,
        pointsForDraw: config.pointsForDraw,
        pointsForLoss: config.pointsForLoss,
        pointsForNarrowWin: config.pointsForNarrowWin ?? null,
        pointsForNarrowLoss: config.pointsForNarrowLoss ?? null,
        bonus: config.bonus ?? null,
        overs: config.overs ?? null,
        allowDraws: config.allowDraws ?? true,
        matchRule: config.matchRule ?? null,
        swissRounds: config.swissRounds ?? null,
        swissEnding: config.swissEnding ?? null,
        walkoverScore: config.walkoverScore,
        tiebreakers: [...config.tiebreakers],
        thirdPlaceMatch: config.thirdPlaceMatch,
        grandFinalReset: config.grandFinalReset,
        groups: config.groups ?? null,
        advancePerGroup: config.advancePerGroup ?? null,
        custom: config.custom ?? null,
      },
      signUpOpen: tournament.signUpOpen,
      createdAt: tournament.createdAt.toISOString(),
    },
    teams: teams.map((t) => ({
      id: t.id,
      name: t.name,
      seed: t.seed,
      groupLabel: t.groupLabel ?? null,
      region: t.region,
      rating: t.rating,
      withdrawn: t.withdrawn,
      voided: t.voided,
      adjustments: t.adjustments,
    })),
    venues: venues.map((v) => ({ id: v.id, name: v.name })),
    stages,
    championTeamId: championOf(stages, tournament.status),
    groupWinners: groupWinners(aggregate, stages),
  };
}

/** The winner of every table, once the last stage is over and has one for each group. */
function groupWinners(
  { tournament }: TournamentAggregate,
  stages: readonly PublicStage[],
): PublicView["groupWinners"] {
  const last = tournament.config.custom?.stages.at(-1);
  if (tournament.status !== "COMPLETED" || !last?.separateWinners || last.groups < 2) return [];
  return stages
    .filter((s) => s.specId === last.id)
    .flatMap((s) => {
      const winner = s.standings?.[0];
      return winner ? [{ stageId: s.id, teamId: winner.teamId }] : [];
    });
}

function toPublicStage(stage: StoredStage, aggregate: TournamentAggregate): PublicStage {
  return {
    id: stage.id,
    order: stage.order,
    type: stage.type,
    groupLabel: stage.groupLabel,
    specId: stage.specId,
    standings: standingsOf(stage, aggregate),
    overall: overallOf(stage, aggregate),
    matches: stage.matches.map((m) =>
      toPublicMatch(m, tieRuleOf(m, stage, aggregate.tournament.config)),
    ),
  };
}

function toPublicMatch(m: StoredMatch, rule: PublicMatch["rule"]): PublicMatch {
  return {
    id: m.id,
    round: m.round,
    position: m.position,
    bracket: m.bracket,
    homeTeamId: m.homeTeamId,
    awayTeamId: m.awayTeamId,
    homeSource: m.homeSource,
    awaySource: m.awaySource,
    status: m.status,
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    winnerTeamId: m.winnerTeamId,
    decidedBy: m.decidedBy,
    rule,
    games: m.games,
    details: m.details,
    scheduledAt: m.scheduledAt?.toISOString() ?? null,
    venueId: m.venueId,
    version: m.version,
  };
}
