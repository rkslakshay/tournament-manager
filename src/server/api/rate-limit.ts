import { createHash } from "node:crypto";
import { getDb } from "../db";
import { ServiceError } from "../errors";
import { report, warnOnceAMinute } from "../log";
import { clientAddress, UNKNOWN_CLIENT } from "./client-address";

export interface RateLimiterOptions {
  /** Requests allowed per window and key. */
  limit: number;
  windowMs: number;
  /** Clock, injectable for tests. */
  now?: () => number;
}

export interface RateDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/** Fixed-window counter in the memory of this server. */
export class RateLimiter {
  private readonly windows = new Map<string, { start: number; count: number }>();
  private readonly now: () => number;

  constructor(private readonly options: RateLimiterOptions) {
    this.now = options.now ?? Date.now;
  }

  /** Count one request for `key` and say whether it is allowed. */
  hit(key: string, factor = 1): RateDecision {
    const now = this.now();
    this.prune(now);
    const current = this.windows.get(key);
    const window =
      current && now - current.start < this.options.windowMs ? current : { start: now, count: 0 };
    window.count += 1;
    this.windows.set(key, window);
    const limit = this.options.limit * factor;
    const allowed = window.count <= limit;
    return {
      allowed,
      remaining: Math.max(0, limit - window.count),
      retryAfterSeconds: allowed
        ? 0
        : Math.ceil((window.start + this.options.windowMs - now) / 1000),
    };
  }

  private prune(now: number): void {
    if (this.windows.size < 10_000) return;
    for (const [key, w] of this.windows)
      if (now - w.start >= this.options.windowMs) this.windows.delete(key);
  }
}

function envNumber(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** All clients without a certain address share one count, so it has to be larger. */
const UNKNOWN_FACTOR = 10;

/** A limit that all servers count together, in the database. */
export class SharedLimit {
  private readonly local: RateLimiter;

  constructor(
    private readonly name: string,
    private readonly max: number,
    private readonly windowMs: number,
  ) {
    this.local = new RateLimiter({ limit: max, windowMs });
  }

  /**
   * Count one request for `key` and throw RATE_LIMITED (429 with Retry-After) when there were too
   * many. This server's own count comes first, so a flood stops costing database writes; it is also
   * what remains when the shared count cannot be reached.
   */
  async enforce(key: string, factor = 1): Promise<void> {
    refuseIf(this.local.hit(key, factor), this.name);
    const shared = await this.countShared(key);
    if (shared && shared.count > this.max * factor)
      refuseIf({ allowed: false, retryAfterSeconds: shared.retryAfterSeconds }, this.name);
  }

  private async countShared(key: string) {
    const now = Date.now();
    const window = Math.floor(now / this.windowMs);
    const expiresAt = new Date((window + 1) * this.windowMs);
    // Hashed: the table never shows an address, and the row goes away soon after its window.
    const hash = createHash("sha256").update(`${window}:${key}`).digest("base64url");
    const id = `${this.name}:${hash}`;
    try {
      await removeExpired(now);
      // One statement (INSERT ... ON CONFLICT), so servers counting at once cannot lose one.
      const { count } = await getDb().rateLimit.upsert({
        where: { id },
        create: { id, count: 1, expiresAt },
        update: { count: { increment: 1 } },
      });
      return { count, retryAfterSeconds: Math.ceil((expiresAt.getTime() - now) / 1000) };
    } catch (error) {
      reportUnavailable(now, error);
      return null;
    }
  }
}

function refuseIf(
  { allowed, retryAfterSeconds }: Omit<RateDecision, "remaining">,
  limit: string,
): void {
  if (allowed) return;
  warnOnceAMinute("limit_reached", limit);
  throw new ServiceError("RATE_LIMITED", "Too many requests. Please slow down.", {
    retryAfterSeconds,
  });
}

const CLEAN_UP_EVERY = 10 * MINUTE;
let nextCleanUp = 0;

async function removeExpired(now: number): Promise<void> {
  if (now < nextCleanUp) return;
  nextCleanUp = now + CLEAN_UP_EVERY;
  await getDb().rateLimit.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
}

let nextReport = 0;

function reportUnavailable(now: number, error: unknown): void {
  if (now < nextReport) return;
  nextReport = now + MINUTE;
  // Limits are now counted by this server alone.
  report("shared_limits_unavailable", error);
}

const WRITES = envNumber("RATE_LIMIT_WRITES_PER_MINUTE", 120);

/** Per client address. */
const creations = new SharedLimit("create", envNumber("RATE_LIMIT_CREATE_PER_HOUR", 10), HOUR);
const signUps = new SharedLimit("sign-up", envNumber("RATE_LIMIT_SIGN_UPS_PER_HOUR", 30), HOUR);
const refusals = new SharedLimit("refused", WRITES, MINUTE);
/** Per tournament, for those who hold its admin link: strangers cannot use up an organizer's. */
export const writes = new SharedLimit("write", WRITES, MINUTE);
/** The most expensive change. Each keeps the others of its tournament waiting for up to seconds. */
export const schedules = new SharedLimit("schedule", 10, MINUTE);

const byClient = (limit: SharedLimit) => (request: Request) => {
  const client = clientAddress(request);
  return limit.enforce(client, client === UNKNOWN_CLIENT ? UNKNOWN_FACTOR : 1);
};
export const limitCreation = byClient(creations);
export const limitSignUp = byClient(signUps);
/** Call for a request with a wrong admin code. */
export const limitRefusal = byClient(refusals);

/**
 * Public reads are counted by each server alone: a shared count would cost a database write for
 * every read. Generous, because a whole club house can be behind one address.
 */
const reads = new RateLimiter({
  limit: envNumber("RATE_LIMIT_READS_PER_MINUTE", 3_000),
  windowMs: MINUTE,
});

export function limitRead(request: Request): void {
  const client = clientAddress(request);
  refuseIf(reads.hit(client, client === UNKNOWN_CLIENT ? UNKNOWN_FACTOR : 1), "read");
}

/** Live connections this server holds. A page that is refused one asks every 10 seconds instead. */
const MAX_STREAMS = 2_000;
const MAX_STREAMS_PER_CLIENT = 200;
const streams = new Map<string, number>();
let openStreams = 0;

/** Take a place for a live connection; returns the function that gives it back. */
export function takeStream(request: Request): () => void {
  const client = clientAddress(request);
  const own = streams.get(client) ?? 0;
  const full = client !== UNKNOWN_CLIENT && own >= MAX_STREAMS_PER_CLIENT;
  refuseIf({ allowed: !full && openStreams < MAX_STREAMS, retryAfterSeconds: 60 }, "live");
  streams.set(client, own + 1);
  openStreams += 1;
  let given = false;
  return () => {
    if (given) return;
    given = true;
    openStreams -= 1;
    const left = (streams.get(client) ?? 1) - 1;
    if (left > 0) streams.set(client, left);
    else streams.delete(client);
  };
}
