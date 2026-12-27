import { test, expect, type Locator, type Page } from "@playwright/test";
import { FIXTURES, ROWS, WRONG_FEED_NAME, escapeRegex, setFixture, signInAsAdmin } from "./support";

/**
 * /admin/rates — the showroom's view of the same stored rates.
 *
 * Without a session the page must send the visitor to the sign-in screen.
 * With the mock admin session it lists every stored reading in INR, prints the
 * stored source and provider beside each value, and the "Published readings"
 * table credits only that source — never another feed from the chain.
 */

/** The "Published readings" panel: the table of stored rows. */
function publishedReadings(page: Page): Locator {
  return page.locator("section", {
    has: page.getByRole("heading", { name: "Published readings" }),
  });
}

test.describe("/admin/rates", () => {
  test("a visitor without a session is sent to the admin sign-in", async ({ page }) => {
    await page.goto("/admin/rates");

    await expect(page).toHaveURL(/\/admin\/login/);
    const next = new URL(page.url()).searchParams.get("next");
    expect(next).toBe("/admin/rates");

    await expect(page.getByRole("heading", { name: "Admin sign in" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Published readings" })).toHaveCount(0);
  });

  test("signed-in owner sees INR values labelled with the MetalCharts source", async ({
    page,
    context,
    request,
  }) => {
    await setFixture(request, "metalcharts");
    await signInAsAdmin(context);
    await page.goto("/admin/rates");

    await expect(page.getByRole("heading", { level: 1, name: "Rates" })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/rates$/);

    const panel = publishedReadings(page);
    await expect(panel).toBeVisible();

    for (const row of ROWS) {
      const tableRow = panel
        .locator("tbody tr")
        .filter({ hasText: `${row.metal} · ${row.purity}` });
      await expect(tableRow, `${row.metal} ${row.purity} should show its INR value`).toContainText(
        row.admin,
      );
      await expect(tableRow, `${row.metal} ${row.purity} should name its source`).toContainText(
        FIXTURES.metalcharts.source,
      );
      await expect(tableRow, `${row.metal} ${row.purity} should name its provider`).toContainText(
        FIXTURES.metalcharts.providerLine,
      );
    }

    // The table credits only MetalCharts: no other feed is named there.
    const panelText = await panel.innerText();
    expect(panelText).not.toMatch(WRONG_FEED_NAME);

    // The feed-status line reports the same source the rows carry.
    await expect(
      page.getByText(
        new RegExp(`from ${escapeRegex(FIXTURES.metalcharts.source)}\\.$`),
      ),
    ).toBeVisible();
  });

  test("signed-in owner sees the fallback source labelled as the fallback, not MetalCharts", async ({
    page,
    context,
    request,
  }) => {
    await setFixture(request, "fallback");
    await signInAsAdmin(context);
    await page.goto("/admin/rates");

    await expect(page.getByRole("heading", { level: 1, name: "Rates" })).toBeVisible();

    const panel = publishedReadings(page);
    await expect(panel).toBeVisible();

    for (const row of ROWS) {
      const tableRow = panel
        .locator("tbody tr")
        .filter({ hasText: `${row.metal} · ${row.purity}` });
      await expect(tableRow).toContainText(row.admin);
      await expect(tableRow).toContainText(FIXTURES.fallback.source);
      await expect(tableRow).toContainText(FIXTURES.fallback.providerLine);
    }

    // No stored row came from MetalCharts, so the published table never says so.
    const panelText = await panel.innerText();
    expect(panelText).not.toMatch(/metalcharts/i);
    expect(panelText).not.toMatch(WRONG_FEED_NAME);

    await expect(
      page.getByText(
        new RegExp(`from ${escapeRegex(FIXTURES.fallback.source)}\\.$`),
      ),
    ).toBeVisible();
  });
});
