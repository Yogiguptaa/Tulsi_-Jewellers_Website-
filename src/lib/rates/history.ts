/**
 * rates/history.ts — SERVER-ONLY daily rate history (last N days).
 *
 * WHY THIS EXISTS
 * ───────────────
 * The rates page shows the current rate and a short history of the previous
 * days. When a database store holds those days they are read from it. When no
 * store is configured (the live deployment before Supabase keys are added), the
 * history is read from the same MetalCharts feed that supplies today's rate:
 *
 *   GET https://api.metalcharts.org/v1/history/XAU?range=1M&interval=1d&currency=INR
 *   Authorization: Bearer <METALCHARTS_API_KEY>
 *   { "success": true, "currency": "INR", "unit": "toz", "data": [
 *       { "timestamp": "2026-12-28T00:00:00.000Z", "close": 3889.27, … } ] }
 *
 * (The Free MetalCharts plan reads the last 30 days of daily bars.) Without the
 * key, or when that call fails, the key-less COMEX daily closes from Yahoo
 * Finance are used and converted with the shared USD→INR rate from `fx.ts`.
 *
 * Every purity is derived with the same arithmetic as today's rate:
 *   INR per gram = INR/toz ÷ 31.1034768
 *   24K/999 → ×10 g   22K/916 → ×916/999   20K/833 → ×833/999
 *   18K/750 → ×750/999   14K/585 → ×585/999    silver 999 → per kg (×1000)
 *
 * The result is cached in the warm instance for a day, because daily bars only
 * change once a day and a MetalCharts history call costs quota.
 */

import { fetchJsonWithRetry, usdToInr } from "./fx";

export type RateHistoryPoint = { date: string; values: Record<string, number> };

export type RateHistory = {
  available: boolean;
  rows: RateHistoryPoint[];
  days: number;
};

export const HISTORY_DAYS = 7;

const TROY_OUNCE_GRAMS = 31.1034768;
const PURE_FINENESS = 999;
const GOLD_PURITIES = ["999", "916", "833", "750", "585"] as const;
const TROY_OUNCE_UNITS = new Set(["toz", "oz", "troy_ounce", "troy ounce"]);

const METALCHARTS_HISTORY_ENDPOINT = "https://api.metalcharts.org/v1/history";
const YAHOO_GOLD =
  "https://query1.finance.yahoo.com/v8/finance/chart/GC=F?range=1mo&interval=1d";
const YAHOO_SILVER =
  "https://query1.finance.yahoo.com/v8/finance/chart/SI=F?range=1mo&interval=1d";
const YAHOO_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (compatible; TulsiJewellersRateJob/1.0; +https://tulsijewellerswebsite.vercel.app)",
};

const LIVE_TTL_MS = 24 * 60 * 60 * 1000;
const LIVE_ERROR_TTL_MS = 60 * 60 * 1000;

type Bar = { at: string; inrPerToz: number };

function round2(value: number): number {
  return Math.round(value * 100) / 100;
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

/** The Indian business day (Asia/Kolkata) of a timestamp, as YYYY-MM-DD. */
function istDay(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function addGold(values: Record<string, number>, inrPerToz: number): void {
  const perGram = inrPerToz / TROY_OUNCE_GRAMS;
  if (!Number.isFinite(perGram) || perGram <= 0) return;
  for (const purity of GOLD_PURITIES) {
    values[`gold:${purity}:INR_PER_10_GRAM`] = round2(
      ((perGram * Number(purity)) / PURE_FINENESS) * 10,
    );
  }
}

function addSilver(values: Record<string, number>, inrPerToz: number): void {
  const perGram = inrPerToz / TROY_OUNCE_GRAMS;
  if (!Number.isFinite(perGram) || perGram <= 0) return;
  values["silver:999:INR_PER_KG"] = round2(perGram * 1000);
}

function metalChartsKey(): string {
  return (
    process.env.METALCHARTS_API_KEY?.trim() ||
    process.env.RATE_API_KEY?.trim() ||
    ""
  );
}

function readMetalChartsBars(payload: unknown, metal: string): Bar[] {
  const body = asRecord(payload, `The ${metal} history response was not a JSON object.`);
  if (body.success === false) {
    throw new Error(`MetalCharts refused the ${metal} history request.`);
  }
  const currency = typeof body.currency === "string" ? body.currency.trim().toUpperCase() : "";
  if (currency !== "INR") {
    throw new Error(
      `MetalCharts history quoted ${metal} in ${currency || "an unstated currency"}, not INR.`,
    );
  }
  const unit = typeof body.unit === "string" ? body.unit.trim().toLowerCase() : "";
  if (!TROY_OUNCE_UNITS.has(unit)) {
    throw new Error(
      `MetalCharts history quoted ${metal} per ${unit || "an unstated unit"}, not per troy ounce.`,
    );
  }
  if (!Array.isArray(body.data)) {
    throw new Error(`The ${metal} history response had no data list.`);
  }

  const bars: Bar[] = [];
  for (const row of body.data) {
    const entry = asRecord(row, "A history bar was not an object.");
    const at = typeof entry.timestamp === "string" ? entry.timestamp : "";
    const close = readNumber(entry, "close") ?? readNumber(entry, "price");
    if (!at || Number.isNaN(Date.parse(at)) || close === null || !(close > 0)) continue;
    bars.push({ at, inrPerToz: close });
  }
  return bars;
}

async function fetchMetalChartsHistory(key: string): Promise<RateHistoryPoint[]> {
  const [goldPayload, silverPayload] = await Promise.all([
    fetchJsonWithRetry(`${METALCHARTS_HISTORY_ENDPOINT}/XAU?range=1M&interval=1d&currency=INR`, {
      Authorization: `Bearer ${key}`,
    }),
    fetchJsonWithRetry(`${METALCHARTS_HISTORY_ENDPOINT}/XAG?range=1M&interval=1d&currency=INR`, {
      Authorization: `Bearer ${key}`,
    }),
  ]);
  return mergeBars(readMetalChartsBars(goldPayload, "gold"), readMetalChartsBars(silverPayload, "silver"));
}

function readYahooBars(payload: unknown, metal: string): Array<{ at: string; usdPerToz: number }> {
  const body = asRecord(payload, `The ${metal} history response was not a JSON object.`);
  const chart = asRecord(body.chart, `The ${metal} history response had no chart.`);
  if (!Array.isArray(chart.result)) {
    throw new Error(`The ${metal} history response had no chart result.`);
  }
  const first = asRecord(chart.result[0], `The ${metal} history response had no chart data.`);
  const meta = asRecord(first.meta, `The ${metal} history response had no chart meta.`);
  const currency = typeof meta.currency === "string" ? meta.currency.toUpperCase() : "USD";
  if (currency !== "USD") {
    throw new Error(`The ${metal} history was quoted in ${currency}, not USD.`);
  }
  const timestamps = Array.isArray(first.timestamp) ? first.timestamp : [];
  const indicators = asRecord(first.indicators, `The ${metal} history had no indicators.`);
  const quotes = Array.isArray(indicators.quote) ? indicators.quote : [];
  const quote = asRecord(quotes[0], `The ${metal} history had no quote list.`);
  const closes = Array.isArray(quote.close) ? quote.close : [];

  const bars: Array<{ at: string; usdPerToz: number }> = [];
  for (let index = 0; index < timestamps.length; index += 1) {
    const seconds = Number(timestamps[index]);
    const close = Number(closes[index]);
    if (!Number.isFinite(seconds) || seconds <= 0) continue;
    if (closes[index] === null || closes[index] === undefined) continue;
    if (!Number.isFinite(close) || close <= 0) continue;
    bars.push({ at: new Date(seconds * 1000).toISOString(), usdPerToz: close });
  }
  return bars;
}

async function fetchYahooHistory(): Promise<RateHistoryPoint[]> {
  const [goldPayload, silverPayload] = await Promise.all([
    fetchJsonWithRetry(YAHOO_GOLD, YAHOO_HEADERS),
    fetchJsonWithRetry(YAHOO_SILVER, YAHOO_HEADERS),
  ]);
  const fx = await usdToInr();
  const gold = readYahooBars(goldPayload, "gold").map((bar) => ({
    at: bar.at,
    inrPerToz: bar.usdPerToz * fx.rate,
  }));
  const silver = readYahooBars(silverPayload, "silver").map((bar) => ({
    at: bar.at,
    inrPerToz: bar.usdPerToz * fx.rate,
  }));
  return mergeBars(gold, silver);
}

/** One point per IST day, oldest first. */
function mergeBars(goldBars: Bar[], silverBars: Bar[]): RateHistoryPoint[] {
  const byDate = new Map<string, Record<string, number>>();
  for (const bar of goldBars) {
    if (Number.isNaN(Date.parse(bar.at))) continue;
    const date = istDay(bar.at);
    const values = byDate.get(date) ?? {};
    addGold(values, bar.inrPerToz);
    byDate.set(date, values);
  }
  for (const bar of silverBars) {
    if (Number.isNaN(Date.parse(bar.at))) continue;
    const date = istDay(bar.at);
    const values = byDate.get(date) ?? {};
    addSilver(values, bar.inrPerToz);
    byDate.set(date, values);
  }
  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, values]) => ({ date, values }));
}

type LiveHistoryCache = { at: number; ttl: number; rows: RateHistoryPoint[] | null };

const liveHost = globalThis as typeof globalThis & {
  __tulsiRateHistoryLive?: LiveHistoryCache;
};

/** Daily bars from the feed (MetalCharts first, then Yahoo Finance), last N days. */
export async function fetchFeedHistory(days: number = HISTORY_DAYS): Promise<RateHistoryPoint[]> {
  const limit = Math.max(1, days);
  const cached = liveHost.__tulsiRateHistoryLive;
  if (cached && Date.now() - cached.at < cached.ttl) {
    return cached.rows ? cached.rows.slice(-limit) : [];
  }

  let rows: RateHistoryPoint[] = [];
  try {
    const key = metalChartsKey();
    if (key) rows = await fetchMetalChartsHistory(key);
  } catch {
    rows = [];
  }
  if (rows.length === 0) {
    try {
      rows = await fetchYahooHistory();
    } catch {
      rows = [];
    }
  }

  liveHost.__tulsiRateHistoryLive = {
    at: Date.now(),
    ttl: rows.length > 0 ? LIVE_TTL_MS : LIVE_ERROR_TTL_MS,
    rows: rows.length > 0 ? rows : null,
  };
  return rows.length > 0 ? rows.slice(-limit) : [];
}
