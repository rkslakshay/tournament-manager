import { failureEvent, report } from "@/server/log";

/** Errors while a page is made. Those of the API are caught and reported in `server/api/http.ts`. */
export function onRequestError(error: unknown): void {
  // Next.js reports the same error twice, the second time with everything taken out.
  if (String(error).includes("error occurred in the Server Components render")) return;
  report(failureEvent(error), error);
}
