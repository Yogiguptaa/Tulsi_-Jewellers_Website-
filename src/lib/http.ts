/**
 * lib/http.ts — the one outbound HTTP helper for server code.
 *
 * Everything that talks to a third party (rate feeds, FX, media APIs) goes
 * through this module so a slow or broken upstream can never:
 *   • hang a request past 8 seconds,
 *   • throw an untyped "fetch failed" into rendering,
 *   • retry a 4xx that a retry cannot fix, or
 *   • leak a URL (and any key in its query string) into the logs.
 *
 * The transport lives in `lib/safeFetch.ts`; this file fixes the site-wide
 * defaults and adds a throw-on-failure variant for callers that must abort a job
 * on an upstream error (the rate job) rather than fall back to a cached value.
 */

import { safeFetchJson, type FetchFailure, type Result, type SafeFetchOptions } from "./safeFetch";

export type { FetchFailure, Result } from "./safeFetch";

/** Per-attempt timeout. Short enough to fail before a request is cut off. */
export const HTTP_TIMEOUT_MS = 8_000;
/** Total attempts, including the first. */
export const HTTP_ATTEMPTS = 3;

/** Safe fetch with the site defaults. Never throws: inspect `result.ok`. */
export function fetchJson<T = unknown>(
  url: string,
  options: SafeFetchOptions<T> = {},
): Promise<Result<T>> {
  return safeFetchJson<T>(url, {
    timeoutMs: HTTP_TIMEOUT_MS,
    attempts: HTTP_ATTEMPTS,
    label: "http",
    ...options,
  });
}

/** Turn a typed failure into one sentence that is safe to log or show an admin. */
export function describeFailure(failure: FetchFailure): string {
  switch (failure.kind) {
    case "http":
      return `The upstream service responded with HTTP ${failure.status ?? "error"}.`;
    case "json":
      return "The upstream service returned a response that was not valid JSON.";
    case "validation":
      return "The upstream service returned an unexpected response shape.";
    case "timeout":
      return "The upstream service did not answer in time.";
    case "network":
    default:
      return "The upstream service could not be reached (network error).";
  }
}

/**
 * Fetch JSON and throw a typed, secret-free `Error` on failure. Use this only
 * where a failed call must stop the caller (a rate job); page rendering should
 * use `fetchJson` and fall back instead.
 */
export async function fetchJsonOrThrow<T = unknown>(
  url: string,
  options: SafeFetchOptions<T> = {},
): Promise<T> {
  const result = await fetchJson<T>(url, options);
  if (result.ok) return result.data;
  throw new Error(describeFailure(result.error));
}
