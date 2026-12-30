import { requireAdmin } from "@/server/api/auth";
import { handle, json } from "@/server/api/http";
import { getDb } from "@/server/db";
import { listChanges } from "@/server/services/history";

/** GET /api/t/:slug/history (admin): the latest changes, newest first. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return handle(async () => {
    const admin = await requireAdmin(request, (await params).slug, "ORGANIZER");
    const changes = await listChanges(getDb(), admin.id);
    return json({ changes }, 200, { "Cache-Control": "no-store" });
  });
}
