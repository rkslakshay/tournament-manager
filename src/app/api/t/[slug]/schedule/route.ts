import { scheduleBody } from "@/lib/api-schemas";
import { requireAdmin } from "@/server/api/auth";
import { handle, json, parseBody } from "@/server/api/http";
import { schedules } from "@/server/api/rate-limit";
import { getDb } from "@/server/db";
import { scheduleTournament } from "@/server/services/schedule";

// The largest one takes seconds. A host stops a request that hangs, and the database undoes it.
export const maxDuration = 60;

/** POST /api/t/:slug/schedule (admin): run the auto-scheduler over all open matches. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return handle(async () => {
    const { slug } = await params;
    const tournament = await requireAdmin(request, slug);
    const body = await parseBody(request, scheduleBody);
    await schedules.enforce(tournament.id);
    return json(await scheduleTournament(getDb(), tournament.id, body));
  });
}
