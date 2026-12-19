import { formatBody } from "@/lib/api-schemas";
import { requireAdmin } from "@/server/api/auth";
import { handle, json, parseBody } from "@/server/api/http";
import { getDb } from "@/server/db";
import { changeFormat } from "@/server/services/tournaments";

/** PUT /api/t/:slug/format (admin): replace the format and rules before the start. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return handle(async () => {
    const { slug } = await params;
    const tournament = await requireAdmin(request, slug);
    const { config } = await parseBody(request, formatBody);
    await changeFormat(getDb(), tournament.id, config);
    return json({ ok: true });
  });
}
