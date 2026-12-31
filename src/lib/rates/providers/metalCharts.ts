/**
 * rates/providers/metalCharts.ts — the default automatic daily feed.
 *
 * PROVIDER: MetalCharts (https://metalcharts.org), docs read 2026-10-18:
 *   GET https://api.metalcharts.org/v1/prices
 *   Authorization: Bearer <key>
 *   {
 *     "success": true,
 *     "data": {
 *       "XAU": { "symbol": "XAU", "price": 3639.72, "currency": "USD", "unit": "toz",
 *                "timestamp": "2026-12-27T08:47:21.399Z", "stale": false },
 *       "XAG": { "symbol": "XAG", "price": 42.46, "currency": "USD", "unit": "toz",
 *                "timestamp": "2026-12-27T08:47:21.200Z", "stale": false }
 *     }
 *   }
 * Each quote must be in USD (or already in INR) and in a supported mass unit.
 * Anything else is refused rather than guessed, so a wrong rupee rate is never
 * printed. USD is converted with the multi-source USD→INR reference rate (or the
 * owner's RATE_USD_INR override):
 *   INR per gram = USD/toz × USD→INR ÷ 31.1034768
 * (converted through inrPerGram, which handles toz, g, kg and 10g).
 *
 * Then the Indian purities are derived arithmetically, exactly like the other
 * spot feed:
 *   24K/999 → pure ×10g   22K/916 → ×916/999   20K/833 → ×833/999
 *   18K/750 → ×750/999   14K/585 → ×585/999    silver 999 → per kg (×1000)
 * Every row is stored with rate_type='spot_converted' and GST/making charges
 * excluded. It is never described as the IBJA benchmark and never as "Live".
 *
 * The free MetalCharts plan requires a visible attribution link wherever its
 * values are displayed; `RATE_ATTRIBUTION` in lib/config renders it.
 *
 * The key is read on the server only, never logged, never returned.
 */

import { RATE_DISCLAIMER } from "@/lib/config";
import { inrPerGram, type ProviderFetchResult, type RateMapper, type RawRate, type ReturnedUnit } from "../mappers/types";
import { fetchJsonWithRetry, usdToInr } from "../fx";
import type { RateProvider } from "../providers";

export const METALCHARTS_HOST = "api.metalcharts.org";
export const METALCHARTS_ENDPOINT = "https://api.metalcharts.org/v1/prices";

/** The only customer note printed beside the rates. */
export const METALCHARTS_NOTE = RATE_DISCLAIMER;

const PURE_FINENESS = 999;
const GOLD_PURITIES: ReadonlyArray<{ fineness: number; purity: string }> = [
  { fineness: 999, purity: "999" },
  { fineness: 916, purity: "916" },
  { fineness: 833, purity: "833" },
  { fineness: 750, purity: "750" },
  { fineness: 585, purity: "585" },
];

function readKey(): string {
  return (
    process.env.METALCHARTS_API_KEY?.trim() ||
    process.env.RATE_API_KEY?.trim() ||
    ""
  );
}

function normalizeUnit(raw: string): ReturnedUnit | null {
  const value = raw.trim().toLowerCase();
  if (value === "toz" || value === "oz" || value === "troy_ounce" || value === "troy ounce") return "toz";
  if (value === "g" || value === "gram" || value === "grams") return "g";
  if (value === "kg" || value === "kilogram" || value === "kgs") return "kg";
  if (value === "10g") return "10g";
  return null;
}

type MetalQuote = { symbol: string; price: number; currency: "USD" | "INR"; unit: ReturnedUnit; at: string | null };

/** Read one MetalCharts entry and refuse an unusable, stale or unsupported value. */
function readQuote(data: Record<string, unknown>, symbol: string, metal: string): MetalQuote | null {
  const entry = data[symbol];
  if (entry === undefined || entry === null) return null;
  const quote = asRecord(entry, `The MetalCharts ${symbol} entry was not an object.`);
  const price = readNumber(quote, "price");
  if (price === null || !(price > 0)) return null;

  const currency =
    typeof quote.currency === "string" && quote.currency.trim() !== ""
      ? quote.currency.trim().toUpperCase()
      : "USD";
  if (currency !== "USD" && currency !== "INR") {
    throw new Error(
      `MetalCharts quoted ${metal} in ${currency}, not USD or INR, so nothing was stored.`,
    );
  }

  const unitRaw = typeof quote.unit === "string" ? quote.unit : "";
  const unit = normalizeUnit(unitRaw);
  if (unit === null) {
    throw new Error(
      `MetalCharts quoted ${metal} per ${unitRaw || "an unstated unit"}, not per a supported unit, so nothing was stored.`,
    );
  }
  if (quote.stale === true) return null;

  const at = typeof quote.timestamp === "string" ? quote.timestamp : null;
  return { symbol, price, currency, unit, at };
}

function endpoint(): string {
  const configured = (process.env.RATE_API_URL ?? "").trim();
  if (!configured) return METALCHARTS_ENDPOINT;
  try {
    const url = new URL(configured);
    if (url.host !== METALCHARTS_HOST) return METALCHARTS_ENDPOINT;
    return url.pathname && url.pathname !== "/" ? url.toString() : METALCHARTS_ENDPOINT;
  } catch {
    return METALCHARTS_ENDPOINT;
  }
}

function asRecord(value: unknown, message: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(message);
  return value as Record<string, unknown>;
}

function readNumber(record: Record<string, unknown>, field: string): number | null {
  const value = record[field];
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatQuote(quote: MetalQuote | null): string | null {
  if (!quote) return null;
  return quote.currency === "USD"
    ? `${quote.symbol} $${quote.price}/${quote.unit}`
    : `${quote.symbol} ₹${quote.price}/${quote.unit}`;
}

async function mapPayload(
  payload: unknown,
  resolveFx: () => Promise<{ rate: number; source: string }>,
): Promise<ProviderFetchResult> {
  const body = asRecord(payload, "The provider response was not a JSON object.");
  if (body.success === false) {
    throw new Error("MetalCharts refused the request; nothing was stored.");
  }

  const data = asRecord(body.data, "The provider response had no `data` object.");
  const gold = readQuote(data, "XAU", "gold");
  const silver = readQuote(data, "XAG", "silver");
  if (!gold && !silver) {
    throw new Error(
      "The provider response contained neither a usable gold nor a usable silver value (missing, stale or in an unsupported currency/unit).",
    );
  }

  const times = [gold?.at, silver?.at].filter(
    (value): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value)),
  );
  if (times.length === 0) {
    throw new Error(
      "The provider did not send a usable timestamp, so the observation time is unknown and nothing was stored.",
    );
  }
  const observedAt = times.sort()[0];

  // Only a USD quote needs an FX conversion; an INR quote is already the target.
  const needsFx = [gold, silver].some((quote) => quote !== null && quote.currency === "USD");
  const fx = needsFx ? await resolveFx() : null;

  const summary = [formatQuote(gold), formatQuote(silver)].filter(Boolean).join(", ");
  const notes: string[] = needsFx
    ? [
        `MetalCharts spot: ${summary}. Converted using ${fx!.source} (USD→INR ${fx!.rate}). ` +
          "Converted spot price — not the IBJA benchmark.",
      ]
    : [
        `MetalCharts spot: ${summary}. Already quoted in INR. Converted spot price — not the IBJA benchmark.`,
      ];

  function convertQuote(quote: MetalQuote): number {
    const inrPerUnit =
      quote.currency === "INR" ? quote.price : quote.price * fx!.rate;
    const perGram = inrPerGram(inrPerUnit, quote.unit);
    if (perGram === null) throw new Error("The provider's unit could not be converted.");
    return perGram;
  }

  const rates: RawRate[] = [];

  if (gold) {
    const perGram = convertQuote(gold);
    for (const { fineness, purity } of GOLD_PURITIES) {
      rates.push({
        metal: "gold",
        purity,
        unit: "INR_PER_10_GRAM",
        rate: round2((perGram * fineness * 10) / PURE_FINENESS),
        rateType: "spot_converted",
        gstIncluded: false,
        makingChargesIncluded: false,
      });
    }
  }

  if (silver) {
    const perGram = convertQuote(silver);
    rates.push({
      metal: "silver",
      purity: "999",
      unit: "INR_PER_KG",
      rate: round2(perGram * 1000),
      rateType: "spot_converted",
      gstIncluded: false,
      makingChargesIncluded: false,
    });
  }

  return { observedAt, currency: "INR", rates, notes };
}

export const metalChartsProvider: RateProvider = {
  kind: "external",
  recordAs: "metalcharts",
  sourceName: "MetalCharts spot market (converted to INR)",
  label: "MetalCharts — automatic daily spot price",
  note:
    "Fetches international spot prices once a day, converts USD per troy ounce to INR with a daily " +
    "reference FX rate, and derives 24K/22K/20K/18K/14K and silver 999. These are converted spot prices, " +
    "not the IBJA benchmark; duty, taxes, making charges and local premiums are excluded.",
  /** Polled daily, so the UI must say "Latest available rate", never "Live". */
  publication: "published",
  refreshMinutes: 1440,
  customerNote: METALCHARTS_NOTE,
  isConfigured: () => readKey().length > 0,

  async fetchLatest(): Promise<ProviderFetchResult> {
    if (typeof window !== "undefined") {
      throw new Error("A rate provider may only be called from the server.");
    }
    const key = readKey();
    if (!key) throw new Error("METALCHARTS_API_KEY is not set, so the automatic feed cannot run.");

    const payload = await fetchJsonWithRetry(endpoint(), { Authorization: `Bearer ${key}` });
    return mapPayload(payload, usdToInr);
  },
};

/** Exported for the admin diagnostics and the mapper registry. */
export const metalChartsMapper: RateMapper = {
  id: "metalcharts",
  sourceName: metalChartsProvider.sourceName,
  label: metalChartsProvider.label,
  note: metalChartsProvider.note,
  hosts: [METALCHARTS_HOST],
  publication: "published",
  refreshMinutes: 1440,
  defaultEndpoint: METALCHARTS_ENDPOINT,
  series: [
    { metal: "gold", purity: "999", field: "XAU.price" },
    { metal: "silver", purity: "999", field: "XAG.price" },
  ],
  assumptions: [
    "Spot prices must be USD (or INR) in a supported mass unit; USD is converted with the daily reference rate.",
    "INR conversion uses the daily reference rate unless RATE_USD_INR is set.",
  ],
  request: (config) => ({
    url: endpoint(),
    headers: { Accept: "application/json", Authorization: `Bearer ${config.apiKey}` },
  }),
  map: () => {
    throw new Error(
      "The MetalCharts mapper needs a USD→INR rate; use the metalcharts provider instead.",
    );
  },
};
