import { decideSignUpsBody, signUpBody, signUpOpenBody } from "@/lib/api-schemas";
import { requireAdmin } from "@/server/api/auth";
import { handle, json, parseBody, refuseBrokenAddress } from "@/server/api/http";
import { limitSignUp } from "@/server/api/rate-limit";
import { getDb } from "@/server/db";
import { decideSignUps, listSignUps, setSignUpOpen, signUp } from "@/server/services/sign-ups";

type Context = { params: Promise<{ slug: string }> };
const PRIVATE = { "Cache-Control": "no-store" };

/** POST /api/t/:slug/sign-ups (everybody, limited per client): ask for a team to take part. */
export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(async () => {
    refuseBrokenAddress(request);
    await limitSignUp(request);
    await signUp(getDb(), (await params).slug, await parseBody(request, signUpBody));
    return new Response(null, { status: 204, headers: PRIVATE });
  });
}

/** GET (organizers): the teams that wait for an answer. */
export async function GET(request: Request, { params }: Context): Promise<Response> {
  return handle(async () => {
    const admin = await requireAdmin(request, (await params).slug, "ORGANIZER");
    return json({ signUps: await listSignUps(getDb(), admin.id) }, 200, PRIVATE);
  });
}

/** PUT (organizers): open or close the sign-up. */
export async function PUT(request: Request, { params }: Context): Promise<Response> {
  return handle(async () => {
    const admin = await requireAdmin(request, (await params).slug, "ORGANIZER");
    const { open } = await parseBody(request, signUpOpenBody);
    await setSignUpOpen(getDb(), admin, open);
    return new Response(null, { status: 204, headers: PRIVATE });
  });
}

/** PATCH (organizers): accept or decline teams. */
export async function PATCH(request: Request, { params }: Context): Promise<Response> {
  return handle(async () => {
    const admin = await requireAdmin(request, (await params).slug, "ORGANIZER");
    await decideSignUps(getDb(), admin, await parseBody(request, decideSignUpsBody));
    return new Response(null, { status: 204, headers: PRIVATE });
  });
}
