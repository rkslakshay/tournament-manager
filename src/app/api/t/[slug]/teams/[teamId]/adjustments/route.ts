import { adjustmentsBody } from "@/lib/api-schemas";
import { requireAdmin } from "@/server/api/auth";
import { handle, json, parseBody } from "@/server/api/http";
import { getDb } from "@/server/db";
import { setAdjustments } from "@/server/services/results";

/** PUT /api/t/:slug/teams/:teamId/adjustments (admin): replace a team's point adjustments. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ slug: string; teamId: string }> },
): Promise<Response> {
  return handle(async () => {
    const { slug, teamId } = await params;
    const tournament = await requireAdmin(request, slug);
    const body = await parseBody(request, adjustmentsBody);
    return json(await setAdjustments(getDb(), tournament.id, teamId, body));
  });
}
