import { Prisma } from "@prisma/client";
import { BACKUP_VERSION, type Backup, type RestoreBody } from "@/lib/backup";
import { competitionById } from "@/lib/competitions";
import { changeTournament, type Admin, type Db } from "../db";
import { ServiceError } from "../errors";
import { loadAggregate } from "../repositories/tournament-repository";
import { LATEST_CHANGES } from "./history";
import { toPublicView } from "./public-view";
import { nameKey } from "./teams";
import { withNewLink, type CreatedTournament } from "./tournaments";

/**
 * Everything of a tournament that its organizer entered or that came of it, for a file of their own.
 * Read in line with the changes, so its parts belong together.
 */
export async function backUp(db: Db, admin: string | Admin): Promise<Backup> {
  return changeTournament(db, admin, async (tx, tournamentId) => {
    const { tournament, teams, stages } = await loadAggregate(tx, tournamentId);
    const venues = await tx.venue.findMany({ where: { tournamentId }, orderBy: { name: "asc" } });
    const changes = await tx.change.findMany({
      where: { tournamentId },
      orderBy: [{ at: "desc" }, { id: "desc" }],
      take: LATEST_CHANGES,
    });
    const { id, name, sport, status, config } = tournament;
    return {
      podiumBackup: BACKUP_VERSION,
      savedAt: new Date().toISOString(),
      tournament: { id, name, sport, status: status as Backup["tournament"]["status"], config },
      teams: teams.map((t) => ({
        id: t.id,
        name: t.name,
        region: t.region,
        rating: t.rating,
        groupLabel: t.groupLabel ?? null,
        withdrawn: t.withdrawn,
        voided: t.voided,
        adjustments: t.adjustments,
      })),
      venues: venues.map((v) => ({ id: v.id, name: v.name })),
      stages: stages.map((s) => ({
        id: s.id,
        order: s.order,
        type: s.type,
        config: { groupLabel: s.groupLabel, specId: s.specId },
        matches: s.matches.map((m) => ({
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
          games: m.games,
          details: m.details,
          decidedBy: m.decidedBy,
          scheduledAt: m.scheduledAt?.toISOString() ?? null,
          venueId: m.venueId,
        })),
      })),
      changes: changes.map((c) => ({
        at: c.at.toISOString(),
        kind: c.kind as Backup["changes"][number]["kind"],
        matchId: c.matchId,
        teamId: c.teamId,
        by: c.by,
        detail: c.detail as Backup["changes"][number]["detail"],
      })),
    };
  });
}

const broken = () =>
  new ServiceError("VALIDATION", "This backup is damaged or was changed, so it was not restored");

/**
 * Make a new tournament from a file, with an address and an admin code of its own: the old one, if it
 * still exists, is not touched. The file comes from outside, so every reference in it is checked, and
 * its public page is built once before anything is kept.
 */
export async function restoreBackup(
  db: Db,
  { backup, name = backup.tournament.name, fresh }: RestoreBody,
): Promise<CreatedTournament> {
  const { tournament, teams } = backup;
  const { basedOn, ...config } = tournament.config;
  const stages = fresh ? [] : backup.stages;
  const matches = stages.flatMap((s) => s.matches);
  if (!fresh && (tournament.status === "REGISTRATION") !== (stages.length === 0)) throw broken();
  if (new Set(teams.map((t) => nameKey(t.name))).size !== teams.length) throw broken();

  return withNewLink(name, (link) =>
    db.$transaction(async (tx) => {
      const { id: tournamentId } = await tx.tournament.create({
        data: {
          ...link,
          name,
          sport: tournament.sport,
          status: fresh ? "REGISTRATION" : tournament.status,
          // Only a competition Podium knows can be named as the origin.
          config: basedOn && competitionById(basedOn.competition) ? { ...config, basedOn } : config,
        },
      });
      // Ids are unique in the whole database, and those of stages and matches begin with the
      // tournament's. The engine relies on the rest of them, so only that beginning changes.
      const ids = new Map<string, string>();
      const rename = (old: string, id: string) => {
        if (ids.has(old)) throw broken();
        ids.set(old, id);
      };
      const own = `${tournament.id}-`;
      for (const { id } of [...stages, ...matches]) {
        if (!id.startsWith(own)) throw broken();
        rename(id, `${tournamentId}-${id.slice(own.length)}`);
      }
      teams.forEach((t, i) => rename(t.id, `${tournamentId}-team-${i + 1}`));
      if (!fresh) backup.venues.forEach((v, i) => rename(v.id, `${tournamentId}-venue-${i + 1}`));

      const known = <T extends string | null>(id: T): T => {
        if (id === null) return id;
        const now = ids.get(id);
        if (!now) throw broken();
        return now as T;
      };
      const source = (s: Backup["stages"][number]["matches"][number]["homeSource"]) => {
        if (!s) return Prisma.DbNull;
        if (s.type === "team") return { ...s, teamId: known(s.teamId) };
        if (s.type === "winner" || s.type === "loser") return { ...s, matchId: known(s.matchId) };
        return s.type === "groupRank" && ids.has(s.group) ? { ...s, group: known(s.group) } : s;
      };
      /** In the history, matches of a Swiss round that was paired again no longer exist. */
      const past = (detail: unknown): Prisma.InputJsonValue =>
        JSON.parse(JSON.stringify(detail), (_, value: unknown) =>
          typeof value === "string" ? (ids.get(value) ?? value) : value,
        ) as Prisma.InputJsonValue;

      await tx.team.createMany({
        data: teams.map((t, i) => ({
          id: known(t.id),
          tournamentId,
          name: t.name,
          nameKey: nameKey(t.name),
          seed: i + 1,
          region: t.region || null,
          rating: t.rating ?? null,
          ...(!fresh && {
            groupLabel: t.groupLabel,
            withdrawn: t.withdrawn,
            voided: t.voided,
            adjustments: t.adjustments.length > 0 ? t.adjustments : Prisma.DbNull,
          }),
        })),
      });
      if (!fresh) {
        await tx.venue.createMany({
          data: backup.venues.map((v) => ({ id: known(v.id), tournamentId, name: v.name })),
        });
        await tx.stage.createMany({
          data: stages.map((s) => ({
            id: known(s.id),
            tournamentId,
            order: s.order,
            type: s.type,
            config: s.config,
          })),
        });
        await tx.match.createMany({
          data: stages.flatMap((s) =>
            s.matches.map((m) => ({
              ...m,
              id: known(m.id),
              stageId: known(s.id),
              homeTeamId: known(m.homeTeamId),
              awayTeamId: known(m.awayTeamId),
              winnerTeamId: known(m.winnerTeamId),
              venueId: known(m.venueId),
              homeSource: source(m.homeSource),
              awaySource: source(m.awaySource),
              games: m.games ?? Prisma.DbNull,
              details: (m.details as Prisma.InputJsonObject | null) ?? Prisma.DbNull,
            })),
          ),
        });
        await tx.change.createMany({
          data: backup.changes.map((c) => ({
            ...c,
            tournamentId,
            matchId: c.matchId && (ids.get(c.matchId) ?? c.matchId),
            teamId: known(c.teamId),
            detail: past(c.detail),
          })),
        });
      }
      const aggregate = await loadAggregate(tx, tournamentId);
      try {
        toPublicView(aggregate, []);
      } catch {
        throw broken();
      }
      return aggregate.tournament;
    }),
  );
}
