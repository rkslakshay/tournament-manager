import { resultBody } from "@/lib/api-schemas";
import { requireAdmin } from "@/server/api/auth";
import { handle, json, parseBody } from "@/server/api/http";
import { getDb } from "@/server/db";
import { ServiceError } from "@/server/errors";
import { getPublicView } from "@/server/services/public-view";
import { recordResult } from "@/server/services/results";

/**
 * PUT /api/t/:slug/matches/:matchId/result (admin): record or edit a result.
 * Returns what changed plus the refreshed public view.
 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ slug: string; matchId: string }> },
): Promise<Response> {
  return handle(async () => {
    const { slug, matchId } = await params;
    const admin = await requireAdmin(request, slug, "SCORER");
    const body = await parseBody(request, resultBody);
    // Results of other matches would go: more than a scorekeeper was let in for.
    if (body.confirmReset && admin.helper?.role === "SCORER")
      throw new ServiceError("FORBIDDEN", "This changes later matches. Ask the organizer to do it");
    const outcome = await recordResult(getDb(), admin, matchId, body);
    return json({ ...outcome, view: await getPublicView(getDb(), slug) });
  });
}
