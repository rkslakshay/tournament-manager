import { getDb, type Admin } from "../db";
import { ServiceError } from "../errors";
import { hashToken } from "../security";
import { authorizeAdmin } from "../services/tournaments";
import { bearerToken, refuseBrokenAddress } from "./http";
import { limitRefusal, writes } from "./rate-limit";

/**
 * Guard for admin routes: requires `Authorization: Bearer <admin token>` for this tournament.
 * Wrong codes are limited per client, right ones per tournament, so nobody without the code can use
 * up what an organizer needs, not even from the same network.
 * Pass on what it returns: a change checks the code again when it gets its turn.
 * Throws RATE_LIMITED (429), UNAUTHORIZED (401) or NOT_FOUND (404).
 */
export async function requireAdmin(request: Request, slug: string): Promise<Admin> {
  refuseBrokenAddress(request);
  const token = bearerToken(request);
  const { id } = await countRefusals(request, () => authorizeAdmin(getDb(), slug, token));
  await writes.enforce(id);
  return { id, adminTokenHash: hashToken(token ?? "") };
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
