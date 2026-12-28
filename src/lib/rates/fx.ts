import { safeFetchJson } from "@/lib/safeFetch";

/**
 * rates/fx.ts — SERVER-ONLY helpers shared by the automatic feeds.
 *
 * Two things every USD-quoted provider needs:
 *   1. a JSON fetch that retries network errors and 5xx responses only (a 4xx,
 *      including 429, is a decision, not a blip), and
 *   2. a USD→INR reference rate, because an Indian shop quotes rupees.
 *
 * THE FX RATE, AND WHY IT HAS A FAIL-OVER
 * ───────────────────────────────────────
 * A single FX endpoint is a single point of failure for every converted rate: if
 * the live converter is down the whole board goes quiet even though the metal
 * feed is fine. Three independent endpoints are therefore tried in order:
 *
 *   1. API-Ninjas    GET https://api.api-ninjas.com/v1/convertcurrency?have=USD&want=INR&amount=1
 *      header X-Api-Key: <API_NINJAS_API_KEY>
 *      { "new_amount": 92.86, "new_currency": "INR", "old_currency": "USD",
 *        "old_amount": 1.0, "timestamp": 1798416227 }   (verified 2026-12-28)
 *   2. Frankfurter  GET https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR
 *      { "amount": 1.0, "base": "USD", "date": "2026-12-01",
 *        "rates": { "INR": 92.5 } }                       (verified 2026-12-02)
 *   3. open.er-api  GET https://open.er-api.com/v6/latest/USD
 *      { "result": "success", "rates": { "INR": 92.5, … } } (verified 2026-12-02)
 *
 * The converter is called with the owner's key when API_NINJAS_API_KEY is set;
 * without the key it is skipped. The result is cached for one hour in the warm
 * instance so a burst of page views does not spend the key's monthly quota. After
 * that the endpoints are asked again, and if all fail the conversion is refused
 * rather than made with an unverified rate.
 *
 * `RATE_USD_INR` pins the rate (useful when every reference is unavailable).
 * `RATE_FX_URL` overrides the Frankfurter endpoint only, for an owner who wants
 * to point it at a mirror.
 *
 * An implausible value (outside 20–500) is refused rather than applied: a wrong
 * FX rate silently produces a wrong gold rate, which is exactly the failure
 * this system exists to prevent.
 */

export const FX_CACHE_MS = 60 * 60 * 1000;
const FX_MIN = 20;
const FX_MAX = 500;

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * One real HTTP call for a rate feed.
 *
 * The retry, timeout and "never throw from the transport" rules live in
 * `lib/safeFetch.ts` (8 s per attempt); this wrapper only translates its typed
 * failure into the sentences the admin panel shows. A 4xx stays final (a wrong
 * key must surface, not loop), a 5xx or a dropped connection gets three
 * attempts, and a call that hangs is cut off instead of holding the request
 * open.
 */
export async function fetchJsonWithRetry(
  url: string,
  headers: Record<string, string>,
): Promise<unknown> {
  const result = await safeFetchJson(url, { headers, attempts: 3, label: "rates:feed" });
  if (result.ok) return result.data;

  const { kind, message, status } = result.error;
  if (kind === "http") throw new Error(`The rate provider responded with HTTP ${status ?? message}.`);
  if (kind === "json") throw new Error("The rate provider returned a response that was not valid JSON.");
  if (kind === "timeout") throw new Error("The rate provider did not answer in time.");
  throw new Error("The rate provider could not be reached (network error).");
}

function asRecord(value: unknown, message: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(message);
  return value as Record<string, unknown>;
}

function plausibleInr(value: unknown): number | null {
  const rate = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(rate) || rate < FX_MIN || rate > FX_MAX) return null;
  return rate;
}

/** Frankfurter: `{ base: "USD", rates: { INR: 92.5 } }`. */
function readFrankfurter(payload: unknown): number | null {
  try {
    const body = asRecord(payload, "unexpected response");
    const rates = asRecord(body.rates, "no rates");
    return plausibleInr(rates.INR);
  } catch {
    return null;
  }
}

/** open.er-api.com: `{ result: "success", rates: { INR: 92.5 } }`. */
function readErApi(payload: unknown): number | null {
  try {
    const body = asRecord(payload, "unexpected response");
    if (body.result !== "success") return null;
    const rates = asRecord(body.rates, "no rates");
    return plausibleInr(rates.INR);
  } catch {
    return null;
  }
}

/** API-Ninjas: `{ new_amount: 92.86, new_currency: "INR", old_currency: "USD", old_amount: 1 }`. */
function readApiNinjas(payload: unknown): number | null {
  try {
    const body = asRecord(payload, "unexpected response");
    const newCurrency = typeof body.new_currency === "string" ? body.new_currency.toUpperCase() : "";
    const oldCurrency = typeof body.old_currency === "string" ? body.old_currency.toUpperCase() : "";
    if (newCurrency !== "INR" || oldCurrency !== "USD") return null;
    const newAmount = Number(body.new_amount);
    const oldAmount = Number(body.old_amount);
    if (!Number.isFinite(newAmount) || !Number.isFinite(oldAmount) || oldAmount <= 0) return null;
    return plausibleInr(newAmount / oldAmount);
  } catch {
    return null;
  }
}

function apiNinjasKey(): string {
  return (process.env.API_NINJAS_API_KEY ?? "").trim();
}

type FxTarget = {
  label: string;
  url: string;
  headers: Record<string, string>;
  read: (payload: unknown) => number | null;
};

function targets(): FxTarget[] {
  const targets: FxTarget[] = [];
  const ninjasKey = apiNinjasKey();
  if (ninjasKey) {
    targets.push({
      label: "API-Ninjas real-time currency converter",
      url: "https://api.api-ninjas.com/v1/convertcurrency?have=USD&want=INR&amount=1",
      headers: { "X-Api-Key": ninjasKey },
      read: readApiNinjas,
    });
  }
  targets.push(
    {
      label: "Frankfurter daily reference rate",
      url: (process.env.RATE_FX_URL ?? "https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR").trim(),
      headers: {},
      read: readFrankfurter,
    },
    {
      label: "open.er-api.com daily reference rate",
      url: "https://open.er-api.com/v6/latest/USD",
      headers: {},
      read: readErApi,
    },
  );
  return targets;
}

type FxCache = { at: number; rate: number; source: string };

const fxHost = globalThis as typeof globalThis & { __tulsiUsdInr?: FxCache };

/** Drop the cached rate. Used by the FX fail-over test and by diagnostics. */
export function clearFxCache(): void {
  delete fxHost.__tulsiUsdInr;
}

/**
 * USD→INR. `RATE_USD_INR` wins when set; otherwise a six-hour cached value,
 * otherwise the two reference endpoints in order. Throws — never guesses — when
 * neither answers, so the converted rates are withheld rather than wrong.
 */
export async function usdToInr(): Promise<{ rate: number; source: string }> {
  const pinned = Number(process.env.RATE_USD_INR);
  if (Number.isFinite(pinned) && pinned > 0 && pinned >= FX_MIN && pinned <= FX_MAX) {
    return { rate: pinned, source: "RATE_USD_INR (owner-set)" };
  }

  const cached = fxHost.__tulsiUsdInr;
  if (cached && Date.now() - cached.at < FX_CACHE_MS) {
    return { rate: cached.rate, source: cached.source };
  }

  const tried: string[] = [];
  for (const target of targets()) {
    try {
      const payload = await fetchJsonWithRetry(target.url, target.headers);
      const rate = target.read(payload);
      if (rate === null) {
        tried.push(`${target.label}: no plausible INR value`);
        continue;
      }
      const source = `${target.label} (cached up to one hour)`;
      fxHost.__tulsiUsdInr = { at: Date.now(), rate, source };
      return { rate, source };
    } catch (error) {
      tried.push(`${target.label}: ${error instanceof Error ? error.message : "failed"}`);
    }
  }

  throw new Error(
    "The USD→INR reference rate was unavailable from every configured converter, so the international " +
      `price was not converted. ${tried.join(" | ")}. Set RATE_USD_INR to the day's rate and run again.`,
  );
}
