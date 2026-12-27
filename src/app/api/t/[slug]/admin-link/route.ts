import { countRefusals, requireAdmin } from "@/server/api/auth";
import { bearerToken, handle, json, refuseBrokenAddress } from "@/server/api/http";
import { getDb } from "@/server/db";
import { activateAdminLink, prepareAdminLink } from "@/server/services/tournaments";

type Context = { params: Promise<{ slug: string }> };
const PRIVATE = { "Cache-Control": "no-store" };

/** GET /api/t/:slug/admin-link (admin): 204 if the code, of the owner or a helper, still works, 401 if not. */
export async function GET(request: Request, { params }: Context): Promise<Response> {
  return handle(async () => {
    await requireAdmin(request, (await params).slug, "SCORER");
    return new Response(null, { status: 204, headers: PRIVATE });
  });
}

/** POST (admin): prepare a replacement code. Nothing changes until it is activated with PUT. */
export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(async () => {
    const admin = await requireAdmin(request, (await params).slug);
    const adminToken = await prepareAdminLink(getDb(), admin);
    return json({ adminToken }, 201, PRIVATE);
  });
}

/** PUT, sent with the *new* code: activate it and stop every earlier one. Safe to repeat. */
export async function PUT(request: Request, { params }: Context): Promise<Response> {
  return handle(async () => {
    refuseBrokenAddress(request);
    const { slug } = await params;
    await countRefusals(request, () => activateAdminLink(getDb(), slug, bearerToken(request)));
    return new Response(null, { status: 204, headers: PRIVATE });
  });
}
