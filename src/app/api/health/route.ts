import { handle, json } from "@/server/api/http";
import { limitRead } from "@/server/api/rate-limit";
import { getDb } from "@/server/db";

export const dynamic = "force-dynamic";

/**
 * GET /api/health: 200 when the site reaches its database and finds the newest table in it, 500
 * otherwise. For a monitor, and for a look after each release.
 */
export async function GET(request: Request): Promise<Response> {
  return handle(async () => {
    limitRead(request);
    await getDb().helper.findFirst({ select: { id: true } });
    return json({ status: "ok" }, 200, { "Cache-Control": "no-store" });
  });
}
