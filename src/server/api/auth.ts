import { mayDo, type Role } from "@/lib/roles";
import { getDb, type Admin } from "../db";
import { ServiceError } from "../errors";
import { identify } from "../services/helpers";
import { onlyOwner } from "../services/tournaments";
import { bearerToken, refuseBrokenAddress } from "./http";
import { limitRefusal, writes } from "./rate-limit";

/**
 * Guard for admin routes: requires `Authorization: Bearer <code>` of this tournament's owner, or of a
 * helper with at least the role `needed`. A route that names none is for the owner alone.
 * Wrong codes are limited per client, right ones per tournament, so nobody without a code can use
 * up what an organizer needs, not even from the same network.
 * Pass on what it returns: a change checks the code again when it gets its turn.
 * Throws RATE_LIMITED (429), UNAUTHORIZED (401), FORBIDDEN (403) or NOT_FOUND (404).
 */
export async function requireAdmin(
  request: Request,
  slug: string,
  needed: Role = "OWNER",
): Promise<Admin> {
  refuseBrokenAddress(request);
  const { admin, role } = await countRefusals(request, () =>
    identify(getDb(), slug, bearerToken(request)),
  );
  if (!mayDo(role, needed)) {
    if (needed === "OWNER") throw onlyOwner();
    throw new ServiceError("FORBIDDEN", "Scorekeepers can only enter results. Ask the organizer");
  }
  await writes.enforce(admin.id);
  return admin;
}

/** Run a check of an admin code, and slow down clients that keep failing it. */
export async function countRefusals<T>(request: Request, check: () => Promise<T>): Promise<T> {
  try {
    return await check();
  } catch (error) {
    if (error instanceof ServiceError && error.status < 500) await limitRefusal(request);
    throw error;
  }
}
