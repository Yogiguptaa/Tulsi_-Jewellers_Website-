import { test, expect } from "@playwright/test";
import { FIXTURES, WRONG_FEED_NAME, escapeRegex, setFixture } from "./support";

/**
 * /rates/calculator — the metal value calculator.
 *
 * Checks that the estimate is in INR from the stored rate, that switching the
 * purity and weight recalculates it, and that the source beside "Rate used"
 * matches the feed that answered. The provider note must never name a feed.
 */

test.describe("/rates/calculator", () => {
  test("MetalCharts rates: INR estimate recalculates from the stored rate", async ({
    page,
    request,
  }) => {
    await setFixture(request, "metalcharts");
    await page.goto("/rates/calculator");

    await expect(page.getByRole("heading", { level: 1, name: "Metal value calculator" })).toBeVisible();

    const purity = page.getByLabel("Purity");
    const weight = page.getByLabel("Weight (grams)");
    await expect(purity).toHaveValue("gold-999");
    await expect(weight).toHaveValue("8");

    // 24K / 999 at ₹ 1,10,000 per 10 g, 8 g → ₹ 88,000; per gram → ₹ 11,000.
    await expect(page.getByText("₹ 88,000", { exact: true })).toBeVisible();
    await expect(page.getByText("₹ 11,000", { exact: false }).first()).toBeVisible();

    // "Rate used" names the stored source.
    await expect(
      page.getByText(new RegExp(escapeRegex(FIXTURES.metalcharts.source))).first(),
    ).toBeVisible();
    await expect(page.getByText("₹ 1,10,000 / 10 g").first()).toBeVisible();

    // 10 g of 24K → metal value equals the 10 g rate.
    await weight.fill("10");
    await expect(page.getByText("₹ 1,10,000", { exact: true })).toBeVisible();

    // Silver 999, 1 g → ₹ 125 (₹ 1,25,000 per kg ÷ 1000).
    await purity.selectOption({ label: "Silver 999" });
    await weight.fill("1");
    await expect(page.getByText("₹ 125", { exact: true })).toBeVisible();
    await expect(page.getByText("₹ 1,25,000 / kg").first()).toBeVisible();

    // The provider note says prices are converted to rupees and names no feed.
    const note = page.getByText(/^International market prices, converted to rupees\./);
    await expect(note).toBeVisible();
    expect(await note.innerText()).not.toMatch(WRONG_FEED_NAME);
    expect(await note.innerText()).not.toMatch(/MetalCharts/i);
  });
});
