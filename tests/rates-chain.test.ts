/**
 * tests/rates-chain.test.ts — the automatic feed chain and the FX fail-over.
 *
 * Each test stubs `fetch` at the network boundary and runs the real provider
 * code: mapping, validation, unit conversion and the fixed country currency
 * rule are all exercised. No service is called for real, so the suite is
 * deterministic and offline.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { autoProvider } from "../src/lib/rates/providers/auto";
import { metalChartsProvider } from "../src/lib/rates/providers/metalCharts";
import { clearFxCache, FX_CACHE_MS, usdToInr } from "../src/lib/rates/fx";

const ENV_KEYS = [
  "RATE_API_KEY",
  "METALCHARTS_API_KEY",
  "API_NINJAS_API_KEY",
  "METALS_DEV_API_KEY",
  "RATE_INDIAN_MARKET_PCT",
  "RATE_USD_INR",
  "RATE_FX_URL",
  "RATE_API_URL",
  "RATE_API_PROVIDER",
] as const;

const saved = new Map<string, string | undefined>();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function stub(routes: Array<[needle: string, respond: () => Response]>): string[] {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      calls.push(url);
      for (const [needle, respond] of routes) {
        if (url.includes(needle)) return Promise.resolve(respond());
      }
      return Promise.reject(new TypeError(`unexpected fetch: ${url}`));
    }),
  );
  return calls;
}

const GOLD_API: Array<[string, () => Response]> = [
  [
    "/price/XAU",
    () =>
      json({
        currency: "USD",
        name: "Gold",
        price: 3633.169922,
        symbol: "XAU",
        updatedAt: "2026-12-02T11:44:15Z",
      }),
  ],
  [
    "/price/XAG",
    () =>
      json({
        currency: "USD",
        name: "Silver",
        price: 43.858501,
        symbol: "XAG",
        updatedAt: "2026-12-02T11:44:14Z",
      }),
  ],
  ["frankfurter", () => json({ amount: 1, base: "USD", date: "2026-12-01", rates: { INR: 92.5 } })],
];

const FRANKFURTER: Array<[string, () => Response]> = [
  ["frankfurter", () => json({ base: "USD", rates: { INR: 92.5 } })],
];

const YAHOO: Array<[string, () => Response]> = [
  [
    "GC=F",
    () =>
      json({
        chart: {
          result: [
            {
              meta: {
                currency: "USD",
                symbol: "GC=F",
                regularMarketPrice: 3876.4,
                regularMarketTime: 1796211268,
              },
            },
          ],
        },
      }),
  ],
  [
    "SI=F",
    () =>
      json({
        chart: {
          result: [
            {
              meta: {
                currency: "USD",
                symbol: "SI=F",
                regularMarketPrice: 43.85,
                regularMarketTime: 1796211268,
              },
            },
          ],
        },
      }),
  ],
];

beforeEach(() => {
  for (const key of ENV_KEYS) {
    saved.set(key, process.env[key]);
    delete process.env[key];
  }
  clearFxCache();
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearFxCache();
  for (const key of ENV_KEYS) {
    const value = saved.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  saved.clear();
});

describe("USD→INR reference", () => {
  it("fails over to the second free reference when the first answers 500", async () => {
    stub([
      ["frankfurter", () => new Response("upstream down", { status: 500 })],
      ["open.er-api.com", () => json({ result: "success", rates: { INR: 92.5 } })],
    ]);

    const fx = await usdToInr();
    expect(fx.rate).toBe(92.5);
    expect(fx.source).toContain("open.er-api.com");
  });

  it("refuses to convert when both references fail", async () => {
    stub([
      ["frankfurter", () => new Response("down", { status: 503 })],
      ["open.er-api.com", () => new Response("down", { status: 503 })],
    ]);

    await expect(usdToInr()).rejects.toThrow(/was not converted/);
  });

  it("rejects an implausible rate instead of applying it", async () => {
    stub([
      ["frankfurter", () => json({ rates: { INR: 0.92 } })],
      ["open.er-api.com", () => new Response("down", { status: 503 })],
    ]);

    await expect(usdToInr()).rejects.toThrow(/was not converted/);
  });

  it("reuses one value for one hour instead of calling again", async () => {
    const calls = stub(FRANKFURTER);

    await usdToInr();
    const before = calls.length;
    const second = await usdToInr();

    expect(second.rate).toBe(92.5);
    expect(calls.length).toBe(before);
    expect(second.source).toContain("cached up to one hour");
    expect(FX_CACHE_MS).toBe(60 * 60 * 1000);
  });

  it("uses the API-Ninjas currency converter first when its key is set", async () => {
    process.env.API_NINJAS_API_KEY = "test-ninjas-key";
    const calls = stub([
      [
        "api-ninjas.com/v1/convertcurrency",
        () =>
          json({
            new_amount: 92.86,
            new_currency: "INR",
            old_currency: "USD",
            old_amount: 1.0,
            timestamp: 1798416227,
          }),
      ],
      ...FRANKFURTER,
    ]);

    const fx = await usdToInr();
    expect(fx.rate).toBe(92.86);
    expect(fx.source).toContain("API-Ninjas");
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("api-ninjas.com/v1/convertcurrency");
    expect(calls[0]).toContain("have=USD");
    expect(calls[0]).toContain("want=INR");
  });

  it("prefers an owner-set RATE_USD_INR and never calls the network", async () => {
    const calls = stub([]);
    process.env.RATE_USD_INR = "93.1";

    const fx = await usdToInr();
    expect(fx.rate).toBe(93.1);
    expect(fx.source).toContain("RATE_USD_INR");
    expect(calls).toHaveLength(0);
  });
});

const METALCHARTS_TODAY = {
  success: true,
  data: {
    XAU: {
      symbol: "XAU",
      price: 3639.71747,
      currency: "USD",
      unit: "toz",
      timestamp: "2026-12-27T08:47:21.399Z",
      stale: false,
    },
    XAG: {
      symbol: "XAG",
      price: 42.45998,
      currency: "USD",
      unit: "toz",
      timestamp: "2026-12-27T08:47:21.200Z",
      stale: false,
    },
  },
  count: 2,
  source: "database",
};

describe("automatic feed chain", () => {
  it("uses MetalCharts and converts USD per troy ounce to INR when its key is set", async () => {
    process.env.METALCHARTS_API_KEY = "test-metalcharts-key";
    const calls = stub([
      ["metalcharts.org", () => json(METALCHARTS_TODAY)],
      ...FRANKFURTER,
    ]);

    const result = await autoProvider.fetchLatest();
    const fx = 92.5;
    const goldPerGram = (3639.71747 * fx) / 31.1034768;
    const silverPerGram = (42.45998 * fx) / 31.1034768;
    const gold999 = result.rates.find((rate) => rate.metal === "gold" && rate.purity === "999");
    const gold916 = result.rates.find((rate) => rate.metal === "gold" && rate.purity === "916");
    const silver = result.rates.find((rate) => rate.metal === "silver" && rate.purity === "999");

    expect(result.sourceName).toBe(metalChartsProvider.sourceName);
    expect(result.currency).toBe("INR");
    expect(result.rates).toHaveLength(6); // five gold purities + silver 999
    expect(gold999?.rate).toBeCloseTo(Math.round(goldPerGram * 10 * 100) / 100, 2);
    expect(gold916?.rate).toBeCloseTo(Math.round(((goldPerGram * 916) / 999) * 10 * 100) / 100, 2);
    expect(silver?.rate).toBeCloseTo(Math.round(silverPerGram * 1000 * 100) / 100, 2);
    // The older of the two provider timestamps is the observation time.
    expect(result.observedAt).toBe("2026-12-27T08:47:21.200Z");
    expect(result.notes.join(" ")).toContain("USD→INR 92.5");
    expect(result.notes.join(" ")).toContain("XAU $3639.71747/toz");
    expect(result.rates.every((rate) => rate.rateType === "spot_converted")).toBe(true);
    // The only customer note is the short fixed-rate disclaimer.
    expect(autoProvider.customerNote).toBe(
      "These rates are not fixed. Please verify at the store.",
    );
    expect(autoProvider.customerNote).not.toMatch(/metals\.dev|metalcharts|currency/i);
    expect(calls.some((url) => url.includes("api.metalcharts.org/v1/prices"))).toBe(true);
    expect(calls.some((url) => url.includes("frankfurter"))).toBe(true);
  });

  it("uses an INR quote as-is and does not call the FX reference", async () => {
    process.env.METALCHARTS_API_KEY = "test-metalcharts-key";
    const goldPrice = 11_300_000;
    const silverPrice = 130_000;
    const calls = stub([
      [
        "metalcharts.org",
        () =>
          json({
            success: true,
            data: {
              XAU: {
                symbol: "XAU",
                price: goldPrice,
                currency: "INR",
                unit: "toz",
                timestamp: "2026-12-27T08:47:21.399Z",
                stale: false,
              },
              XAG: {
                symbol: "XAG",
                price: silverPrice,
                currency: "INR",
                unit: "toz",
                timestamp: "2026-12-27T08:47:21.200Z",
                stale: false,
              },
            },
          }),
      ],
    ]);

    const result = await metalChartsProvider.fetchLatest();
    const gold999 = result.rates.find((rate) => rate.metal === "gold" && rate.purity === "999");
    const silver = result.rates.find((rate) => rate.metal === "silver" && rate.purity === "999");

    expect(result.currency).toBe("INR");
    expect(result.rates).toHaveLength(6);
    expect(gold999?.rate).toBeCloseTo(
      Math.round((goldPrice / 31.1034768) * 10 * 100) / 100,
      2,
    );
    expect(silver?.rate).toBeCloseTo(
      Math.round((silverPrice / 31.1034768) * 1000 * 100) / 100,
      2,
    );
    expect(result.notes.join(" ")).toContain("Already quoted in INR");
    expect(calls.some((url) => url.includes("frankfurter"))).toBe(false);
  });

  it("sends the MetalCharts key as a Bearer header on the server", async () => {
    process.env.METALCHARTS_API_KEY = "test-metalcharts-key";
    let authorization = "";
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        if (url.includes("metalcharts.org")) {
          authorization = new Headers(init?.headers).get("authorization") ?? "";
          return Promise.resolve(json(METALCHARTS_TODAY));
        }
        if (url.includes("frankfurter")) {
          return Promise.resolve(json({ base: "USD", rates: { INR: 92.5 } }));
        }
        return Promise.reject(new TypeError(`unexpected fetch: ${url}`));
      }),
    );

    const result = await metalChartsProvider.fetchLatest();
    expect(authorization).toBe("Bearer test-metalcharts-key");
    expect(result.rates).toHaveLength(6);
  });

  it("refuses a MetalCharts quote that is not USD per troy ounce", async () => {
    process.env.METALCHARTS_API_KEY = "test-metalcharts-key";
    stub([
      [
        "metalcharts.org",
        () =>
          json({
            success: true,
            data: {
              XAU: {
                price: 3639.71747,
                currency: "EUR",
                unit: "toz",
                timestamp: "2026-12-27T08:47:21.399Z",
              },
            },
          }),
      ],
      ...FRANKFURTER,
    ]);

    await expect(metalChartsProvider.fetchLatest()).rejects.toThrow(/not USD/);
  });

  it("falls over to gold-api.com when MetalCharts refuses the key", async () => {
    process.env.METALCHARTS_API_KEY = "bad-key";
    stub([
      ["metalcharts.org", () => new Response("unauthorized", { status: 401 })],
      ...GOLD_API,
    ]);

    const result = await autoProvider.fetchLatest();
    expect(result.rates).toHaveLength(6);
    expect(result.sourceName).toBe("International spot market (converted to INR)");
    expect(result.notes.join(" ")).toContain("did not answer");
  });

  it("uses the key-less gold-api.com feed when no key is set", async () => {
    stub(GOLD_API);

    const result = await autoProvider.fetchLatest();
    expect(result.rates).toHaveLength(6); // five gold purities + silver 999
    expect(result.sourceName).toBe("International spot market (converted to INR)");
    expect(result.rates.every((rate) => rate.rate > 0)).toBe(true);
    expect(result.rates.some((rate) => rate.purity === "916")).toBe(true);
    expect(result.notes.join(" ")).toContain("Frankfurter");
  });

  it("fails over to COMEX futures when gold-api.com does not answer", async () => {
    stub([
      ["/price/XAU", () => new Response("down", { status: 503 })],
      ...YAHOO,
      ...FRANKFURTER,
    ]);

    const result = await autoProvider.fetchLatest();
    expect(result.rates.length).toBeGreaterThan(0);
    expect(result.sourceName).toBe("COMEX futures converted to INR (fallback feed)");
    expect(result.notes.join(" ")).toContain("did not answer");
  });

  it("reports every feed's failure when none can answer", async () => {
    stub([
      ["/price/XAU", () => new Response("down", { status: 503 })],
      ["GC=F", () => new Response("down", { status: 503 })],
      ["frankfurter", () => new Response("down", { status: 503 })],
      ["open.er-api.com", () => new Response("down", { status: 503 })],
    ]);

    await expect(autoProvider.fetchLatest()).rejects.toThrow(/Every automatic feed failed/);
  });
});
