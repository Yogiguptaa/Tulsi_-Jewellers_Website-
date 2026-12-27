/**
 * rates/providers/auto.ts — the default feed: four sources, tried in order.
 *
 * WHY A CHAIN AND NOT ONE FEED
 * ────────────────────────────
 * The board froze for days when its only source did not answer, and a second
 * outage took the whole page down with it. A shop cannot show an empty board
 * because one third party had a bad night, so the automatic feed is a chain:
 *
 *   1. MetalCharts (needs RATE_API_KEY / METALCHARTS_API_KEY) — preferred,
 *      because it is the documented spot feed with a free tier that allows
 *      commercial use (200 requests/month; attribution required on free).
 *   2. gold-api.com (no key) — verified 2026-12-02:
 *      GET https://api.gold-api.com/price/XAU →
 *        { "name":"Gold","price":3633.17,"currency":"USD",
 *          "updatedAt":"2026-12-02T11:44:15Z","symbol":"XAU" }
 *      GET .../XAG → same shape for silver.
 *   3. Metals.Dev (needs METALS_DEV_API_KEY) — last backup, 100 requests/month.
 *   4. COMEX futures through Yahoo Finance (no key) — the existing fallback.
 *
 * Each provider validates its own payload and converts with the shared FX
 * reference (`fx.ts`); this file contains no numbers of its own. The first
 * provider that returns at least one usable rate wins, and the winning source's
 * own name is recorded on the row, so the page never claims a MetalCharts value
 * came from COMEX.
 *
 * A provider that is not configured (no key) is skipped without being called;
 * a provider that fails contributes its reason to the final error, which is
 * logged server-side and never printed to a customer.
 */

import type { RateProvider } from "../providers";
import { metalChartsProvider } from "./metalCharts";
import { spotProvider } from "./spot";
import { metalsDevProvider } from "./metalsDev";
import { marketFallbackProvider } from "./marketFallback";

export const AUTO_CHAIN_LABELS = [
  "MetalCharts",
  "gold-api.com",
  "Metals.Dev",
  "COMEX futures (Yahoo Finance)",
] as const;

export const AUTO_CHAIN_NOTE =
  "Tries MetalCharts (when a key is set), then gold-api.com (no key), then Metals.Dev (when a key " +
  "is set), then COMEX futures (no key). The first usable answer is used, and the source that " +
  "answered is named on every value. Prices are converted to INR with a six-hour cached FX " +
  "reference; these are indicative market rates, and Indian market rates can differ due to duty, " +
  "taxes and local premiums.";

/** Printed to customers when the chain answers; names no feed that did not answer. */
export const AUTO_CHAIN_CUSTOMER_NOTE =
  "Source: international spot price converted to INR using a daily USD→INR reference rate. " +
  "Indian market rates can differ due to duty, taxes and local premiums. Please confirm today's " +
  "rate at the store.";

export const autoProvider: RateProvider = {
  kind: "external",
  recordAs: "auto",
  sourceName: "Automatic market feed",
  label: "Automatic chain — MetalCharts → gold-api.com → Metals.Dev → COMEX",
  note: AUTO_CHAIN_NOTE,
  customerNote: AUTO_CHAIN_CUSTOMER_NOTE,
  publication: "published",
  refreshMinutes: 1440,
  // Always "configured": gold-api.com and the COMEX fallback need no key.
  isConfigured: () => true,

  async fetchLatest() {
    if (typeof window !== "undefined") {
      throw new Error("A rate provider may only be called from the server.");
    }

    const chain = [metalChartsProvider, spotProvider, metalsDevProvider, marketFallbackProvider];
    const failures: string[] = [];

    for (const provider of chain) {
      if (!provider.isConfigured()) {
        failures.push(`${provider.label}: not configured (no key)`);
        continue;
      }
      try {
        const result = await provider.fetchLatest();
        if (result.rates.length === 0) {
          failures.push(`${provider.label}: answered without a usable rate`);
          continue;
        }
        return {
          ...result,
          // Record the feed that actually answered, not the chain's own name.
          sourceName: provider.sourceName,
          notes: [
            ...(failures.length > 0
              ? [`Answered by ${provider.label}; ${failures.length} earlier feed(s) did not answer.`]
              : []),
            ...result.notes,
          ],
        };
      } catch (error) {
        failures.push(
          `${provider.label}: ${error instanceof Error ? error.message : "failed"}`,
        );
      }
    }

    throw new Error(`Every automatic feed failed. ${failures.join(" | ")}`);
  },
};
