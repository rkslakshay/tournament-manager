import { withdrawnBody } from "@/lib/api-schemas";
import { requireAdmin } from "@/server/api/auth";
import { handle, json, parseBody } from "@/server/api/http";
import { getDb } from "@/server/db";
import { setWithdrawn } from "@/server/services/results";

/** PUT /api/t/:slug/teams/:teamId/withdrawn (admin): a team leaves, or comes back. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ slug: string; teamId: string }> },
): Promise<Response> {
  return handle(async () => {
    const { slug, teamId } = await params;
    const tournament = await requireAdmin(request, slug);
    const { withdrawn } = await parseBody(request, withdrawnBody);
    return json(await setWithdrawn(getDb(), tournament.id, teamId, withdrawn));
  });
}
