/**
 * lib/gbp/env.ts — server-only configuration for the GBP media sync.
 *
 * Values are read at call time and never logged. Error messages name the
 * missing variables only; they never echo a value.
 *
 * Google OAuth 2.0 refresh token scope: https://www.googleapis.com/auth/business.manage
 */

export const DEFAULT_GBP_BUCKET = "product-images";
export const DEFAULT_GBP_MAX_ITEMS = 10;
const MAX_ITEMS_CAP = 25;

export type GbpConfig = {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  /** Numeric account id, without the "accounts/" prefix. */
  accountId: string;
  /** Numeric location id, without the "locations/" prefix. */
  locationId: string;
  geminiApiKey: string;
  bucket: string;
  /** Maximum new items imported in one run; the rest wait for the next run. */
  maxItems: number;
};

export type GbpConfigResult =
  | { ok: true; config: GbpConfig }
  | { ok: false; missing: string[] };

function clean(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  // Template values from .env.example must not look configured.
  if (/^your[_-]/i.test(trimmed) || /replace[_-]?me|changeme/i.test(trimmed)) return null;
  return trimmed;
}

export function normalizeAccountId(raw: string): string {
  return raw.trim().replace(/^accounts\//i, "").replace(/\/+$/, "");
}

export function normalizeLocationId(raw: string): string {
  return raw.trim().replace(/^locations\//i, "").replace(/\/+$/, "");
}

function readMaxItems(raw: string | undefined): number {
  const parsed = Number.parseInt((raw ?? "").trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_GBP_MAX_ITEMS;
  return Math.min(MAX_ITEMS_CAP, parsed);
}

export function readGbpConfig(env: Record<string, string | undefined> = process.env): GbpConfigResult {
  const missing: string[] = [];

  const clientId = clean(env.GOOGLE_CLIENT_ID);
  const clientSecret = clean(env.GOOGLE_CLIENT_SECRET);
  const refreshToken = clean(env.GOOGLE_REFRESH_TOKEN);
  const accountRaw = clean(env.GBP_ACCOUNT_ID);
  const locationRaw = clean(env.GBP_LOCATION_ID);
  const geminiApiKey = clean(env.GEMINI_API_KEY);

  if (!clientId) missing.push("GOOGLE_CLIENT_ID");
  if (!clientSecret) missing.push("GOOGLE_CLIENT_SECRET");
  if (!refreshToken) missing.push("GOOGLE_REFRESH_TOKEN");
  if (!accountRaw) missing.push("GBP_ACCOUNT_ID");
  if (!locationRaw) missing.push("GBP_LOCATION_ID");
  if (!geminiApiKey) missing.push("GEMINI_API_KEY");

  if (missing.length > 0 || !clientId || !clientSecret || !refreshToken || !accountRaw || !locationRaw || !geminiApiKey) {
    return { ok: false, missing };
  }

  const accountId = normalizeAccountId(accountRaw);
  const locationId = normalizeLocationId(locationRaw);
  if (!accountId) missing.push("GBP_ACCOUNT_ID");
  if (!locationId) missing.push("GBP_LOCATION_ID");
  if (!accountId || !locationId) return { ok: false, missing };

  return {
    ok: true,
    config: {
      clientId,
      clientSecret,
      refreshToken,
      accountId,
      locationId,
      geminiApiKey,
      bucket: clean(env.GBP_MEDIA_BUCKET) ?? DEFAULT_GBP_BUCKET,
      maxItems: readMaxItems(env.GBP_SYNC_MAX_ITEMS),
    },
  };
}
