import { INVITE_HEADER } from "@/lib/invite";
import { ServiceError } from "../errors";
import { hashToken, tokenMatchesHash } from "../security";
import { limitCreation, limitRefusal } from "./rate-limit";

/**
 * Guard for everything that makes a tournament. With `CREATE_CODE` set, only people who know that code
 * can, as in a trial for invited clubs. Wrong codes count against their own limit, so a typing mistake
 * does not use up the few tournaments a client may make.
 */
export async function allowCreation(request: Request): Promise<void> {
  const wanted = process.env.CREATE_CODE;
  if (wanted) {
    const given = request.headers.get(INVITE_HEADER);
    if (!given || !tokenMatchesHash(given, hashToken(encodeURIComponent(wanted)))) {
      if (given) await limitRefusal(request);
      throw new ServiceError(
        "INVITE_REQUIRED",
        given
          ? "That invite code is not right. Check it with the person who sent it"
          : "New tournaments are by invitation for now. Enter your invite code",
      );
    }
  }
  await limitCreation(request);
}
