import { test, expect } from "@playwright/test";
import { FIXTURES, ROWS, WRONG_FEED_NAME, escapeRegex, setFixture } from "./support";

/**
 * /rates — the public rate board.
 *
 * Proves three things in a real browser:
 *   1. every published line shows an INR amount (never a bare number or ₹0),
 *   2. the source line names the feed that actually answered,
 *   3. no other feed from the automatic chain is named or credited.
 */

test.describe("/rates", () => {
  test("MetalCharts board: INR rates, MetalCharts source label, no other feed named", async ({
    page,
    request,
  }) => {
    await setFixture(request, "metalcharts");
    await page.goto("/rates");

    await expect(page.getByRole("heading", { level: 1, name: "Gold & Silver Rates" })).toBeVisible();
    await expect(page.getByText("Latest available rate")).toBeVisible();

    const table = page.getByRole("table");
    await expect(table).toBeVisible();
    for (const row of ROWS) {
      const tableRow = table.locator("tbody tr").filter({ hasText: row.label });
      await expect(tableRow, `${row.label} should show its INR rate`).toContainText(row.board);
    }
    await expect(table).not.toContainText("Rate unavailable");

    // The source line at the top of the board names MetalCharts.
    await expect(
      page.getByText(new RegExp(`^Source: ${escapeRegex(FIXTURES.metalcharts.source)}`)).first(),
    ).toBeVisible();

    // Attribution is printed only because MetalCharts values are shown.
    const attribution = page.locator("p", { hasText: "Spot price source:" });
    await expect(attribution.getByRole("link", { name: "MetalCharts" })).toHaveAttribute(
      "href",
      "https://metalcharts.org",
    );

    // The customer note describes a converted spot price and names no feed.
    await expect(
      page.getByText(
        /Source: international spot price converted to INR using a daily USD→INR reference rate\./,
      ),
    ).toBeVisible();

    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(WRONG_FEED_NAME);
  });

  test("fallback rows in the store: the rates API names only the fallback source", async ({
    request,
  }) => {
    // The page itself is cached by Next for a short while, so the uncached
    // JSON route (the same stored rows, same snapshot builder) carries the
    // second fixture. It must report the fallback source and name no other.
    await setFixture(request, "fallback");
    const response = await request.get("/api/rates/latest");
    expect(response.ok()).toBeTruthy();
    const payload = await response.json();

    expect(payload.status).toBe("updated");
    expect(payload.providerLabel).toBe(FIXTURES.fallback.source);
    expect(payload.sources.map((entry: { name: string }) => entry.name)).toEqual([
      FIXTURES.fallback.source,
    ]);
    expect(payload.lines).toHaveLength(ROWS.length);
    for (const line of payload.lines as { rate: number | null; source: string | null }[]) {
      expect(line.rate).toBeGreaterThan(0);
      expect(line.source).toBe(FIXTURES.fallback.source);
    }

    const note = String(payload.customerNote ?? "");
    expect(note).not.toMatch(/metalcharts/i);
    expect(note).not.toMatch(WRONG_FEED_NAME);
  });
});
