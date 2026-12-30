import { ZodError, type ZodType } from "zod";
import type { ApiErrorBody } from "@/lib/api-schemas";
import { BROKEN_TEXT, isCleanText } from "@/lib/text";
import { notFound, ServiceError } from "../errors";
import { failureEvent, report } from "../log";

/** JSON response with the given status. */
export function json<T>(data: T, status = 200, headers?: HeadersInit): Response {
  return Response.json(data, { status, headers });
}

/** Without this, a browser or proxy may keep a 404 and go on showing it. */
const NOT_KEPT = { "Cache-Control": "no-store" };

/** Map any thrown value to the standard `{ error: { code, message, details } }` response. */
export function errorResponse(error: unknown): Response {
  if (error instanceof ServiceError) {
    if (error.code === "BUSY") report("change_not_saved", error);
    const body: ApiErrorBody = { error: { code: error.code, message: error.message } };
    if (error.details !== undefined) body.error.details = error.details;
    const headers = error.code === "RATE_LIMITED" ? retryAfter(error.details) : undefined;
    return json(body, error.status, { ...NOT_KEPT, ...headers });
  }
  if (error instanceof ZodError) {
    return json<ApiErrorBody>(
      { error: { code: "VALIDATION", message: "Invalid request", details: error.flatten() } },
      400,
      NOT_KEPT,
    );
  }
  report(failureEvent(error), error);
  return json<ApiErrorBody>(
    { error: { code: "INTERNAL", message: "Something went wrong" } },
    500,
    NOT_KEPT,
  );
}

/** The longest real request, 128 teams with regions in any script, is about half of this. */
const MAX_BODY_BYTES = 100_000;

/** Items in all lists of a request together. The largest real one, 12 full stages, has about 600. */
const MAX_LIST_ITEMS = 1_000;
/** Problems named in one answer; zod repeats a long text for every wrong list item. */
const MAX_LISTED_ISSUES = 20;

/**
 * Refuse too many list items, and any text that cannot be stored, whichever field it is in.
 * In a loop: a body nested thousands deep must not use up the call stack.
 */
function checkContents(body: unknown, maxItems: number): void {
  const open = [body];
  let items = 0;
  while (open.length > 0) {
    const value = open.pop();
    if (typeof value === "string" && !isCleanText(value))
      throw new ServiceError("VALIDATION", BROKEN_TEXT);
    if (typeof value !== "object" || value === null) continue;
    if (Array.isArray(value) && (items += value.length) > maxItems)
      throw new ServiceError("TOO_LARGE", "The request is too large");
    for (const child of Object.values(value)) open.push(child);
  }
}

/** The body as text, refused as soon as it grows past the limit, whatever its headers claim. */
async function readText(request: Request, maxBytes: number): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new ServiceError("TOO_LARGE", "The request is too large");
    }
    text += decoder.decode(value, { stream: true });
  }
}

/**
 * Read and validate a JSON body. Malformed JSON and schema failures become VALIDATION errors.
 * Both limits matter: zod records one problem per list item, so a long list of wrong values can
 * use up the server's memory and time (GHSA-mrhx-c7xc-m3w5).
 */
export async function parseBody<Output>(
  request: Request,
  schema: ZodType<Output>,
  { maxBytes = MAX_BODY_BYTES, maxItems = MAX_LIST_ITEMS } = {},
): Promise<Output> {
  const text = await readText(request, maxBytes);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ServiceError("VALIDATION", "Request body must be valid JSON");
  }
  checkContents(raw, maxItems);
  const parsed = schema.safeParse(raw);
  if (!parsed.success)
    throw new ServiceError(
      "VALIDATION",
      "Invalid request",
      new ZodError(parsed.error.issues.slice(0, MAX_LISTED_ISSUES)).flatten(),
    );
  return parsed.data;
}

/** Run a handler and turn any thrown error into an error response. */
export async function handle(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    return errorResponse(error);
  }
}

/** A NUL in an address names nothing, and PostgreSQL fails on a query with one. */
export function refuseBrokenAddress(request: Request): void {
  if (request.url.includes("%00")) throw notFound("Address");
}

/** The token from an `Authorization: Bearer <token>` header, or null. */
export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  const match = header?.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

function retryAfter(details: unknown): Record<string, string> | undefined {
  const seconds = (details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds;
  return seconds === undefined ? undefined : { "Retry-After": String(seconds) };
}
