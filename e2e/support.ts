import { expect, type APIRequestContext, type BrowserContext } from "@playwright/test";

/** Shared constants and helpers for the rate-page browser tests. */

export const APP_URL = "http://127.0.0.1:3411";
export const MOCK_URL = "http://127.0.0.1:54399";

/**
 * Cookie name @supabase/ssr derives from the mock URL's hostname
 * (`sb-<first hostname label>-auth-token` → hostname "127.0.0.1" → "127").
 */
export const ADMIN_COOKIE_NAME = "sb-127-auth-token";

/** The two source labels the board can show, with the wording each one prints. */
export const FIXTURES = {
  metalcharts: {
    source: "MetalCharts spot market (converted to INR)",
    provider: "metalcharts",
    providerLine: "metalcharts · converted spot price",
  },
  fallback: {
    source: "International spot market (converted to INR)",
    provider: "spot",
    providerLine: "spot · converted spot price",
  },
} as const;

export type FixtureName = keyof typeof FIXTURES;

/**
 * Source names that must never appear on a customer page, and must never be
 * credited as the source of a stored row: the other feeds in the automatic
 * chain. If a board shows MetalCharts values and says "Metals.Dev" (or
 * "COMEX", or "gold-api.com"), it is naming a source that did not answer.
 */
export const WRONG_FEED_NAME = /metals\.dev|gold-api\.com|COMEX|Yahoo Finance/i;

/** The six series, in display order, with the fixture values and their INR text. */
export const ROWS = [
  { label: "24K / 999", purity: "999", metal: "Gold", rate: 110000, board: "₹ 1,10,000 / 10 g", admin: "₹ 1,10,000 /10g" },
  { label: "22K / 916", purity: "916", metal: "Gold", rate: 100000, board: "₹ 1,00,000 / 10 g", admin: "₹ 1,00,000 /10g" },
  { label: "20K / 833", purity: "833", metal: "Gold", rate: 90000, board: "₹ 90,000 / 10 g", admin: "₹ 90,000 /10g" },
  { label: "18K / 750", purity: "750", metal: "Gold", rate: 80000, board: "₹ 80,000 / 10 g", admin: "₹ 80,000 /10g" },
  { label: "14K / 585", purity: "585", metal: "Gold", rate: 62000, board: "₹ 62,000 / 10 g", admin: "₹ 62,000 /10g" },
  { label: "Silver 999", purity: "999", metal: "Silver", rate: 125000, board: "₹ 1,25,000 / kg", admin: "₹ 1,25,000 /kg" },
] as const;

/** Escape a literal string for use inside a RegExp. */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Choose which stored source label the mock database returns. */
export async function setFixture(request: APIRequestContext, name: FixtureName): Promise<void> {
  const response = await request.post(`${MOCK_URL}/__fixture`, { data: { name } });
  expect(response.ok(), `fixture "${name}" could not be set`).toBeTruthy();
}

/** Sign the browser in as the mock admin, using the same cookie shape Supabase writes. */
export async function signInAsAdmin(context: BrowserContext): Promise<void> {
  const session = {
    access_token: "e2e-access-token",
    token_type: "bearer",
    expires_in: 86_400,
    expires_at: Math.floor(Date.now() / 1000) + 30 * 24 * 3600,
    refresh_token: "e2e-refresh-token",
    user: {
      id: "e2e-admin-user",
      aud: "authenticated",
      role: "authenticated",
      email: "owner@example.test",
      app_metadata: { provider: "email" },
      user_metadata: {},
      created_at: "2026-01-01T00:00:00.000Z",
    },
  };
  const value = `base64-${Buffer.from(JSON.stringify(session), "utf8").toString("base64url")}`;
  await context.addCookies([{ name: ADMIN_COOKIE_NAME, value, url: APP_URL }]);
}
