import { clearResultBody } from "@/lib/api-schemas";
import { requireAdmin } from "@/server/api/auth";
import { handle, json, parseBody } from "@/server/api/http";
import { getDb } from "@/server/db";
import { getPublicView } from "@/server/services/public-view";
import { clearResult } from "@/server/services/results";

/**
 * POST /api/t/:slug/matches/:matchId/clear (admin): remove a result entered by mistake. Same
 * response and edit-policy behaviour as the result route.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string; matchId: string }> },
): Promise<Response> {
  return handle(async () => {
    const { slug, matchId } = await params;
    const tournament = await requireAdmin(request, slug);
    const body = await parseBody(request, clearResultBody);
    const outcome = await clearResult(getDb(), tournament.id, matchId, body);
    return json({ ...outcome, view: await getPublicView(getDb(), slug) });
  });
}
