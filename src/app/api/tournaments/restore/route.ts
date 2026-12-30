import { MAX_BACKUP_BYTES, restoreBody } from "@/lib/backup";
import { handle, json, parseBody } from "@/server/api/http";
import { allowCreation } from "@/server/api/invite";
import { getDb } from "@/server/db";
import { restoreBackup } from "@/server/services/backup";

// As for starting a tournament: the largest one takes seconds.
export const maxDuration = 60;

/**
 * POST /api/tournaments/restore: a new tournament from a backup file, whole or only its format and
 * teams. Limited like creating one. Returns the slug and the one-time admin token.
 */
export async function POST(request: Request): Promise<Response> {
  return handle(async () => {
    await allowCreation(request);
    const body = await parseBody(request, restoreBody, {
      maxBytes: MAX_BACKUP_BYTES,
      maxItems: 200_000,
    });
    const { slug, adminToken } = await restoreBackup(getDb(), body);
    return json({ slug, adminToken }, 201, { "Cache-Control": "no-store" });
  });
}
