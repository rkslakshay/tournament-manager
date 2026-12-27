import { requireAdmin } from "@/server/api/auth";
import { handle } from "@/server/api/http";
import { getDb } from "@/server/db";
import { removeHelper } from "@/server/services/helpers";

/** DELETE /api/t/:slug/helpers/:helperId (owner): cancel one link. It stops at once. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ slug: string; helperId: string }> },
): Promise<Response> {
  return handle(async () => {
    const { slug, helperId } = await params;
    const admin = await requireAdmin(request, slug);
    await removeHelper(getDb(), admin, helperId);
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  });
}
