import { removeBody } from "@/lib/api-schemas";
import { requireAdmin } from "@/server/api/auth";
import { bearerToken, handle, parseBody } from "@/server/api/http";
import { limitRead } from "@/server/api/rate-limit";
import { getDb } from "@/server/db";
import { publishedView } from "@/server/services/public-view";
import { removeTournament } from "@/server/services/tournaments";

export const dynamic = "force-dynamic";

/**
 * GET /api/t/:slug: the public, read-only view of a tournament. Browsers may keep it but must ask
 * every time whether it is still right; if so, the answer is a short 304.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return handle(async () => {
    limitRead(request);
    const { json, etag } = await publishedView(getDb(), (await params).slug);
    const headers = { "Cache-Control": "private, no-cache", ETag: etag };
    // A proxy that compresses the answer marks the tag as weak (W/).
    const known = request.headers.get("if-none-match")?.split(",") ?? [];
    if (known.some((tag) => tag.trim().replace(/^W\//, "") === etag))
      return new Response(null, { status: 304, headers });
    return new Response(json, { headers: { ...headers, "Content-Type": "application/json" } });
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
