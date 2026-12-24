import { removeBody } from "@/lib/api-schemas";
import { requireAdmin } from "@/server/api/auth";
import { bearerToken, handle, json, parseBody } from "@/server/api/http";
import { limitRead } from "@/server/api/rate-limit";
import { getDb } from "@/server/db";
import { getPublicView } from "@/server/services/public-view";
import { removeTournament } from "@/server/services/tournaments";

export const dynamic = "force-dynamic";

/** GET /api/t/:slug: the public, read-only view of a tournament. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return handle(async () => {
    limitRead(request);
    const { slug } = await params;
    return json(await getPublicView(getDb(), slug), 200, { "Cache-Control": "no-store" });
  });
}

/** DELETE (admin): remove the tournament for good. `name` must repeat its name. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return handle(async () => {
    const { slug } = await params;
    const tournament = await requireAdmin(request, slug);
    const { name } = await parseBody(request, removeBody);
    await removeTournament(getDb(), tournament.id, { name, token: bearerToken(request) });
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  });
}
