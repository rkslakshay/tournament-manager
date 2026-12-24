import { requireAdmin } from "@/server/api/auth";
import { bearerToken, handle, json, refuseBrokenAddress } from "@/server/api/http";
import { enforceRateLimit } from "@/server/api/rate-limit";
import { getDb } from "@/server/db";
import { activateAdminLink, prepareAdminLink } from "@/server/services/tournaments";

type Context = { params: Promise<{ slug: string }> };
const PRIVATE = { "Cache-Control": "no-store" };

/** GET /api/t/:slug/admin-link (admin): 204 if the code still works, 401 if not. */
export async function GET(request: Request, { params }: Context): Promise<Response> {
  return handle(async () => {
    await requireAdmin(request, (await params).slug);
    return new Response(null, { status: 204, headers: PRIVATE });
  });
}

/** POST (admin): prepare a replacement code. Nothing changes until it is activated with PUT. */
export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(async () => {
    const tournament = await requireAdmin(request, (await params).slug);
    const adminToken = await prepareAdminLink(getDb(), tournament.id);
    return json({ adminToken }, 201, PRIVATE);
  });
}

/** PUT, sent with the *new* code: activate it and stop every earlier one. Safe to repeat. */
export async function PUT(request: Request, { params }: Context): Promise<Response> {
  return handle(async () => {
    enforceRateLimit(request);
    refuseBrokenAddress(request);
    await activateAdminLink(getDb(), (await params).slug, bearerToken(request));
    return new Response(null, { status: 204, headers: PRIVATE });
  });
}
