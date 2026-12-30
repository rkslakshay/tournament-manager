/**
 * One line of JSON for every problem, so that a search of the log finds them by `event`. Messages of
 * errors are left out: they can hold names, addresses and admin codes. Never pass such values.
 */
export function report(event: string, error: unknown): void {
  console.error(JSON.stringify({ event, ...describe(error) }));
}

const MINUTE = 60_000;
const quietUntil = new Map<string, number>();

/** For what can happen many times a second: at most one line a minute for each event and limit. */
export function warnOnceAMinute(event: string, limit: string): void {
  const now = Date.now();
  const key = `${event}:${limit}`;
  if (now < (quietUntil.get(key) ?? 0)) return;
  quietUntil.set(key, now + MINUTE);
  console.warn(JSON.stringify({ event, limit }));
}

/** Name, code and place of an error. */
function describe(error: unknown) {
  if (!(error instanceof Error)) return { error: typeof error };
  const { code, errorCode } = error as { code?: unknown; errorCode?: unknown };
  return {
    error: error.name,
    // Prisma keeps the code of an unknown database error only inside its message.
    code: code ?? errorCode ?? error.message.match(/code: "([0-9A-Z]{5})"/)?.[1],
    at: error.stack
      ?.split("\n")
      .filter((line) => /^\s+at /.test(line))
      .slice(0, 6)
      .map((line) => line.trim()),
  };
}

/** Prisma could not reach the database (P1...), or no connection became free (P2024). */
export function failureEvent(error: unknown): "database_unavailable" | "request_failed" {
  const { code, errorCode, name } = (error ?? {}) as Record<string, unknown>;
  return name === "PrismaClientInitializationError" ||
    /^P(1\d{3}|2024)$/.test(String(code ?? errorCode))
    ? "database_unavailable"
    : "request_failed";
}
