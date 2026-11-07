import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { describeFailure, HTTP_ATTEMPTS, HTTP_TIMEOUT_MS } from "@/lib/http";
import type { FetchFailure } from "@/lib/http";

/**
 * The outbound HTTP contract: one helper, typed failures, and no provider left
 * calling `fetch` directly. The static check below is a regression guard — a new
 * raw `fetch` in a rate provider is exactly how the untyped "fetch failed" used
 * to reach the admin log and the cron workflow.
 */
describe("lib/http", () => {
  it("uses an 8 second per-attempt timeout and three attempts", () => {
    expect(HTTP_TIMEOUT_MS).toBe(8_000);
    expect(HTTP_ATTEMPTS).toBe(3);
  });

  const failure = (kind: FetchFailure["kind"], status?: number): FetchFailure => ({
    kind,
    status,
    message: "ignored",
    attempts: 3,
  });

  it("turns every failure kind into a readable, credential-free sentence", () => {
    expect(describeFailure(failure("http", 503))).toContain("HTTP 503");
    expect(describeFailure(failure("json"))).toContain("not valid JSON");
    expect(describeFailure(failure("validation"))).toContain("unexpected response shape");
    expect(describeFailure(failure("timeout"))).toContain("did not answer in time");
    expect(describeFailure(failure("network"))).toContain("could not be reached");
  });

  it("names no URL or key when a failure has no status", () => {
    const message = describeFailure(failure("http"));
    expect(message).not.toMatch(/https?:/);
    expect(message).not.toMatch(/api[_-]?key/i);
  });

  it("leaves no rate provider calling fetch directly", () => {
    for (const file of ["src/lib/rates/providers.ts", "src/lib/rates/providers/metalsDev.ts"]) {
      const source = readFileSync(path.join(process.cwd(), file), "utf8");
      expect(source, `${file} must use lib/http`).not.toMatch(/(^|[^.\w])fetch\(/m);
    }
  });
});
