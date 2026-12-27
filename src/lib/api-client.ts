import type { ApiErrorBody } from "./api-schemas";
import { INVITE_HEADER } from "./invite";

/** An error response from the API, with its stable code and optional details. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * What to tell somebody whose change failed. Without an answer the request may have arrived all the
 * same, so that text must not say that nothing was saved.
 */
export const failureText = (error: unknown): string =>
  error instanceof ApiError
    ? error.message
    : "No answer from the server. Check on this page whether it was saved.";

/**
 * Call the JSON API. Sends the admin token as a bearer token when given, and throws an
 * `ApiError` for non-2xx responses.
 */
export async function apiFetch<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
    /** The invite code, for sites where new tournaments need one. */
    invite?: string;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  if (options.invite) headers[INVITE_HEADER] = encodeURIComponent(options.invite.trim());
  const response = await fetch(path, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
    // The public view: ask whether the copy from last time is still right. Admin answers: keep none.
    cache: options.token ? "no-store" : "no-cache",
  });
  const text = await response.text();
  const data: unknown = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const error = (data as ApiErrorBody | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? "INTERNAL",
      error?.message ?? "Request failed",
      error?.details,
    );
  }
  return data as T;
}
