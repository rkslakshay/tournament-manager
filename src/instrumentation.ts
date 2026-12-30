import { configProblems } from "@/server/config-check";
import { failureEvent, report } from "@/server/log";

/** Runs once when a server starts. Says what is wrong with the settings, but starts all the same. */
export function register(): void {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  for (const problem of configProblems(process.env))
    console.warn(JSON.stringify({ event: "config_problem", problem }));
}

/** Errors while a page is made. Those of the API are caught and reported in `server/api/http.ts`. */
export function onRequestError(error: unknown): void {
  // Next.js reports the same error twice, the second time with everything taken out.
  if (String(error).includes("error occurred in the Server Components render")) return;
  report(failureEvent(error), error);
}
