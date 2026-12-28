/**
 * tests/rates-override.test.ts — the shop-rate override rules.
 *
 *  • A real shop rate is not held back by the 6% jump gate when the value it
 *    replaces is a converted spot price (the normal 15–22% gap).
 *  • A shop-rate-only board never prints the converted-spot note.
 *  • An automatic value still obeys the jump gate against any baseline.
 *
 * Everything external is mocked; no database and no network.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }));

vi.mock("@/lib/supabase/public", () => ({
  publicSupabase: () => ({
    from: () => {
      const builder: Record<string, unknown> = {};
      const chain = () => builder;
      builder.select = chain;
      builder.in = chain;
      builder.order = chain;
      builder.limit = chain;
      builder.then = (resolve: (value: { data: unknown; error: null }) => unknown) =>
        Promise.resolve({ data: state.rows, error: null }).then(resolve);
      return builder;
    },
  }),
}));

import { classifyRate } from "@/lib/rates/ingest";
import { readRatesSnapshotNow } from "@/lib/rates/service";
import { RATE_ROWS } from "@/lib/config";
import type { RawRate } from "@/lib/rates/providers";

function fakeClient(rows: Record<string, unknown>[]) {
  return {
    from: () => {
      const builder: Record<string, unknown> = {};
      const chain = () => builder;
      builder.select = chain;
      builder.eq = chain;
      builder.in = chain;
      builder.order = chain;
      builder.limit = chain;
      builder.then = (resolve: (value: { data: unknown; error: null }) => unknown) =>
        Promise.resolve({ data: rows, error: null }).then(resolve);
      return builder;
    },
  } as never;
}

const manualRate: RawRate = {
  metal: "gold",
  purity: "916",
  unit: "INR_PER_10_GRAM",
  rate: 130_000,
  rateType: "manual",
};

const spotRow = {
  rate: 101_000,
  source: "International spot market (converted to INR)",
  observed_at: "2026-12-21T05:00:00.000Z",
  rate_type: "spot_converted",
};

const benchmarkRow = {
  rate: 118_000,
  source: "Entered by Tulsi Jewellers (IBJA benchmark)",
  observed_at: "2026-12-21T05:00:00.000Z",
  rate_type: "benchmark",
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("shop-rate override and the 6% jump gate", () => {
  it("publishes a real shop rate that sits above converted spot", async () => {
    // 130,000 is ~28.7% above 101,000 — far past the 6% gate, yet this is the
    // normal gap between converted international spot and the Indian counter.
    const result = await classifyRate(fakeClient([spotRow]), manualRate);
    expect(result.status).toBe("auto");
    expect(result.reason).toBeNull();
    expect(result.deltaPct).toBeCloseTo(28.71, 1);
  });

  it("still holds a shop rate that jumps against a normal benchmark", async () => {
    const result = await classifyRate(fakeClient([benchmarkRow]), manualRate);
    expect(result.status).toBe("pending");
  });

  it("still holds an automatic value that jumps against converted spot", async () => {
    const automatic: RawRate = { ...manualRate, rateType: "spot_converted" };
    const result = await classifyRate(fakeClient([spotRow]), automatic);
    expect(result.status).toBe("pending");
  });
});

describe("converted-spot note on an all-shop board", () => {
  it("is dropped when every line is today's shop rate", async () => {
    vi.stubEnv("RATE_PROVIDER", "spot");
    const now = new Date().toISOString();
    state.rows = RATE_ROWS.map((row, index) => ({
      id: `manual-${row.id}`,
      metal: row.metal,
      purity: row.fineness,
      unit: row.unit,
      rate: 100_000 + index * 1000,
      source: "Entered by Tulsi Jewellers",
      provider: "manual",
      observed_at: now,
      fetched_at: now,
      market_session: "AM",
      gst_included: false,
      making_charges_included: false,
      approval_status: "auto",
    }));

    const snapshot = await readRatesSnapshotNow();
    expect(snapshot.lines.every((line) => line.manualOverride === true)).toBe(true);
    expect(snapshot.spotConverted).toBe(false);
    expect(snapshot.customerNote).toBeNull();
  });

  it("is kept when the board shows converted spot values", async () => {
    vi.stubEnv("RATE_PROVIDER", "spot");
    const now = new Date().toISOString();
    state.rows = RATE_ROWS.map((row, index) => ({
      id: `spot-${row.id}`,
      metal: row.metal,
      purity: row.fineness,
      unit: row.unit,
      rate: 100_000 + index * 1000,
      source: "International spot market (converted to INR)",
      provider: "spot",
      rate_type: "spot_converted",
      observed_at: now,
      fetched_at: now,
      market_session: "unknown",
      gst_included: false,
      making_charges_included: false,
      approval_status: "auto",
    }));

    const snapshot = await readRatesSnapshotNow();
    expect(snapshot.spotConverted).toBe(true);
    expect(snapshot.customerNote).toBe("These rates are not fixed. Please verify at the store.");
  });
});
