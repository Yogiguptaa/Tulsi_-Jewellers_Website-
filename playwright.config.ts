import { defineConfig, devices } from "@playwright/test";

/**
 * playwright.config.ts — browser tests for the rate pages.
 *
 * The suite runs the real Next.js app in dev mode against a local stand-in for
 * Supabase (e2e/mock-supabase.mjs). No real database, no live rate feed and no
 * network are needed: the mock returns fixed INR rows, and each test chooses
 * which source label those rows carry.
 *
 *   npm run test:e2e            run all browser tests
 *   npm run test:e2e -- --ui    open the Playwright UI
 */

export const E2E_APP_PORT = 3411;
export const E2E_MOCK_PORT = 54399;

const APP_URL = `http://127.0.0.1:${E2E_APP_PORT}`;
const MOCK_URL = `http://127.0.0.1:${E2E_MOCK_PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  // One dev server and one mock hold the fixture state, so tests run in order.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  use: {
    baseURL: APP_URL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "node e2e/mock-supabase.mjs",
      url: `${MOCK_URL}/__health`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
      env: { E2E_MOCK_SUPABASE_PORT: String(E2E_MOCK_PORT) },
    },
    {
      command: `node ./node_modules/next/dist/bin/next dev -p ${E2E_APP_PORT} -H 127.0.0.1`,
      url: `${APP_URL}/api/version`,
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
      env: {
        NEXT_TELEMETRY_DISABLED: "1",
        NEXT_PUBLIC_SUPABASE_URL: MOCK_URL,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "e2e-anon-key",
        // Rows come from the mock database, never from a live feed or a file.
        RATE_PROVIDER: "auto",
        RATE_LOCAL_STORE: "off",
      },
    },
  ],
});
