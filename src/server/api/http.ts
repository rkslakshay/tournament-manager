import { ZodError, type ZodType, type ZodTypeDef } from "zod";
import type { ApiErrorBody } from "@/lib/api-schemas";
import { ServiceError } from "../errors";

/** JSON response with the given status. */
export function json<T>(data: T, status = 200, headers?: HeadersInit): Response {
  return Response.json(data, { status, headers });
}

/** Map any thrown value to the standard `{ error: { code, message, details } }` response. */
export function errorResponse(error: unknown): Response {
  if (error instanceof ServiceError) {
    const body: ApiErrorBody = { error: { code: error.code, message: error.message } };
    if (error.details !== undefined) body.error.details = error.details;
    const headers = error.code === "RATE_LIMITED" ? retryAfter(error.details) : undefined;
    return json(body, error.status, headers);
  }
  if (error instanceof ZodError) {
    return json<ApiErrorBody>(
      { error: { code: "VALIDATION", message: "Invalid request", details: error.flatten() } },
      400,
    );
  }
  console.error(error);
  return json<ApiErrorBody>({ error: { code: "INTERNAL", message: "Something went wrong" } }, 500);
}

/** The longest real request, 128 teams with regions in any script, is about half of this. */
const MAX_BODY_BYTES = 100_000;

/** The body as text, refused as soon as it grows past the limit, whatever its headers claim. */
async function readText(request: Request): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new ServiceError("TOO_LARGE", "The request is too large");
    }
    text += decoder.decode(value, { stream: true });
  }
}

/**
 * Read and validate a JSON body. Malformed JSON and schema failures become VALIDATION errors.
 * The size limit matters: zod 3 records one problem per list item, so a long list of wrong values
 * can use up the server's memory (GHSA-mrhx-c7xc-m3w5).
 */
export async function parseBody<Output, Input>(
  request: Request,
  schema: ZodType<Output, ZodTypeDef, Input>,
): Promise<Output> {
  const text = await readText(request);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ServiceError("VALIDATION", "Request body must be valid JSON");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success)
    throw new ServiceError("VALIDATION", "Invalid request", parsed.error.flatten());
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

/** The token from an `Authorization: Bearer <token>` header, or null. */
export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  const match = header?.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

function retryAfter(details: unknown): HeadersInit | undefined {
  const seconds = (details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds;
  return seconds === undefined ? undefined : { "Retry-After": String(seconds) };
}
