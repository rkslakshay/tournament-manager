import { renameTeamBody } from "@/lib/api-schemas";
import { requireAdmin } from "@/server/api/auth";
import { handle, json, parseBody } from "@/server/api/http";
import { getDb } from "@/server/db";
import { removeTeam, renameTeam } from "@/server/services/teams";

/** DELETE /api/t/:slug/teams/:teamId (admin): remove a team before the start. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ slug: string; teamId: string }> },
): Promise<Response> {
  return handle(async () => {
    const { slug, teamId } = await params;
    const tournament = await requireAdmin(request, slug);
    return json({ teams: await removeTeam(getDb(), tournament.id, teamId) });
  });
}

/** PATCH /api/t/:slug/teams/:teamId (admin): correct a team's name, at any time. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string; teamId: string }> },
): Promise<Response> {
  return handle(async () => {
    const { slug, teamId } = await params;
    const tournament = await requireAdmin(request, slug);
    const { name } = await parseBody(request, renameTeamBody);
    return json({ teams: await renameTeam(getDb(), tournament.id, teamId, name) });
  });
}
