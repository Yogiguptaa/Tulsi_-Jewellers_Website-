/**
 * lib/gbp/google.ts — Google OAuth token refresh and Business Profile media list.
 *
 * Token endpoint:  POST https://oauth2.googleapis.com/token  (grant_type=refresh_token)
 * Media endpoint:  GET  https://mybusiness.googleapis.com/v4/accounts/{account}/locations/{location}/media
 *
 * The legacy v4 Business Profile API host is mybusiness.googleapis.com. Both
 * endpoints are called with `fetch`, with a timeout; failures return a short
 * message with the HTTP status only. Tokens and keys are never logged.
 */

import { z } from "zod";
import type { GbpConfig } from "./env";
import type { GbpMediaFormat } from "./types";

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export const defaultFetch: FetchLike = (url, init) => fetch(url, init);

export const GBP_API_BASE = "https://mybusiness.googleapis.com/v4";
export const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
export const GEMINI_ENDPOINT_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
export const GEMINI_MODEL = "gemini-2.5-flash";

export type GbpApiMediaItem = {
  /** Full resource name: accounts/{account}/locations/{location}/media/{id}. */
  name: string;
  mediaFormat: GbpMediaFormat;
  /** Direct media URL for a photo or video. */
  googleUrl: string | null;
  /** Poster / thumbnail URL, used for video classification and posters. */
  thumbnailUrl: string | null;
  /** Google's createTime for the media item. */
  createTime: string;
};

/* -------------------------------------------------------------------------- */
/* OAuth access token (in-process cache)                                      */
/* -------------------------------------------------------------------------- */

let tokenCache: { key: string; token: string; expiresAt: number } | null = null;

/** Test helper: drop the cached access token. */
export function resetGoogleTokenCache(): void {
  tokenCache = null;
}

export async function getGoogleAccessToken(
  config: Pick<GbpConfig, "clientId" | "clientSecret" | "refreshToken">,
  fetchImpl: FetchLike = defaultFetch,
): Promise<{ ok: true; token: string } | { ok: false; message: string }> {
  const key = `${config.clientId}:${config.refreshToken}`;
  if (tokenCache && tokenCache.key === key && tokenCache.expiresAt > Date.now() + 30_000) {
    return { ok: true, token: tokenCache.token };
  }

  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    refresh_token: config.refreshToken,
    grant_type: "refresh_token",
  }).toString();

  let response: Response;
  try {
    response = await fetchImpl(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return { ok: false, message: "Google sign-in request could not be made." };
  }

  if (!response.ok) {
    return { ok: false, message: `Google sign-in failed (HTTP ${response.status}).` };
  }

  let payload: { access_token?: unknown; expires_in?: unknown };
  try {
    payload = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
  } catch {
    return { ok: false, message: "Google sign-in response was not valid JSON." };
  }

  if (typeof payload.access_token !== "string" || payload.access_token.length === 0) {
    return { ok: false, message: "Google sign-in response had no access token." };
  }

  const ttl =
    typeof payload.expires_in === "number" && Number.isFinite(payload.expires_in)
      ? payload.expires_in
      : 3600;
  // Refresh two minutes early so a run never starts with an expired token.
  const ttlMs = Math.max(60, ttl - 120) * 1000;
  tokenCache = { key, token: payload.access_token, expiresAt: Date.now() + ttlMs };
  return { ok: true, token: payload.access_token };
}

/* -------------------------------------------------------------------------- */
/* Media list                                                                 */
/* -------------------------------------------------------------------------- */

const PAGE_SIZE = 100;
const MAX_PAGES = 20;

const mediaItemSchema = z.object({
  name: z.string().min(1),
  mediaFormat: z.string().optional(),
  googleUrl: z.string().nullish(),
  thumbnailUrl: z.string().nullish(),
  createTime: z.string().nullish(),
});

const mediaListSchema = z.object({
  mediaItems: z.array(z.unknown()).nullish(),
  nextPageToken: z.string().nullish(),
});

function parseMediaItem(raw: unknown): GbpApiMediaItem | null {
  const parsed = mediaItemSchema.safeParse(raw);
  if (!parsed.success) return null;
  const item = parsed.data;
  if (item.mediaFormat !== "PHOTO" && item.mediaFormat !== "VIDEO") return null;
  if (typeof item.createTime !== "string" || item.createTime.length === 0) return null;
  return {
    name: item.name,
    mediaFormat: item.mediaFormat,
    googleUrl: typeof item.googleUrl === "string" && item.googleUrl ? item.googleUrl : null,
    thumbnailUrl:
      typeof item.thumbnailUrl === "string" && item.thumbnailUrl ? item.thumbnailUrl : null,
    createTime: item.createTime,
  };
}

export async function listGbpMedia(
  config: Pick<GbpConfig, "accountId" | "locationId">,
  accessToken: string,
  fetchImpl: FetchLike = defaultFetch,
): Promise<{ ok: true; items: GbpApiMediaItem[] } | { ok: false; message: string }> {
  const items: GbpApiMediaItem[] = [];
  let pageToken: string | null = null;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const params = new URLSearchParams({ pageSize: String(PAGE_SIZE) });
    if (pageToken) params.set("pageToken", pageToken);

    const url =
      `${GBP_API_BASE}/accounts/${encodeURIComponent(config.accountId)}` +
      `/locations/${encodeURIComponent(config.locationId)}/media?${params.toString()}`;

    let response: Response;
    try {
      response = await fetchImpl(url, {
        headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      return { ok: false, message: "Google Business Profile media list could not be fetched." };
    }

    if (!response.ok) {
      return {
        ok: false,
        message: `Google Business Profile media list failed (HTTP ${response.status}).`,
      };
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      return { ok: false, message: "Google Business Profile media list was not valid JSON." };
    }

    const parsed = mediaListSchema.safeParse(body);
    if (!parsed.success) {
      return { ok: false, message: "Google Business Profile media list had an unexpected shape." };
    }

    for (const raw of parsed.data.mediaItems ?? []) {
      const item = parseMediaItem(raw);
      if (item) items.push(item);
    }

    pageToken = parsed.data.nextPageToken ?? null;
    if (!pageToken) break;
  }

  return { ok: true, items };
}
