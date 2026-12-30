import { addHelperBody } from "@/lib/api-schemas";
import { requireAdmin } from "@/server/api/auth";
import { handle, json, parseBody } from "@/server/api/http";
import { getDb } from "@/server/db";
import { addHelper, listHelpers } from "@/server/services/helpers";

type Context = { params: Promise<{ slug: string }> };
const PRIVATE = { "Cache-Control": "no-store" };

/** GET /api/t/:slug/helpers (owner): who has a link of their own. */
export async function GET(request: Request, { params }: Context): Promise<Response> {
  return handle(async () => {
    const admin = await requireAdmin(request, (await params).slug);
    return json({ helpers: await listHelpers(getDb(), admin.id) }, 200, PRIVATE);
  });
}

/** POST (owner): let somebody in. Returns the code of their link, once. */
export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(async () => {
    const admin = await requireAdmin(request, (await params).slug);
    const body = await parseBody(request, addHelperBody);
    return json(await addHelper(getDb(), admin, body), 201, PRIVATE);
  });
}
