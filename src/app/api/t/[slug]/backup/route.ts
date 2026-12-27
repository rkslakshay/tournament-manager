import { requireAdmin } from "@/server/api/auth";
import { handle, json } from "@/server/api/http";
import { getDb } from "@/server/db";
import { backUp } from "@/server/services/backup";

/** GET /api/t/:slug/backup (organizers): the whole tournament, for a file of their own. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return handle(async () => {
    const admin = await requireAdmin(request, (await params).slug, "ORGANIZER");
    return json(await backUp(getDb(), admin), 200, { "Cache-Control": "no-store" });
  });
}
