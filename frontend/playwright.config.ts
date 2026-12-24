import { defineConfig } from "@playwright/test";

// Acceptance tests run against a live backend and frontend (see README).
// By default they use the locally installed Google Chrome. Set PW_CHANNEL=chromium after
// running `pnpm exec playwright install chromium` if you prefer Playwright's bundled browser.
export default defineConfig({
  testDir: "./e2e",
  timeout: 100_000,
  expect: { timeout: 12_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.APP_URL ?? "http://127.0.0.1:3000",
    channel: process.env.PW_CHANNEL ?? "chrome",
    headless: true,
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
