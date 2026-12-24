// Captures the real dashboard (from the seeded demo workspace) for the landing page.
// Usage: start backend + frontend, run seed_demo, then: node scripts/capture-dashboard.mjs
// Uses the locally installed Google Chrome. Set PW_CHANNEL=chromium after `playwright install chromium`.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

const base = process.env.APP_URL ?? "http://127.0.0.1:3000";
const channel = process.env.PW_CHANNEL ?? "chrome";
const outDir = path.resolve("public/screenshots");
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel, headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1.5,
});
const page = await context.newPage();

await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await page.fill("#email", "owner@nexus.demo");
await page.fill("#password", "NexusDemo123!");
await page.getByRole("button", { name: "Sign in", exact: true }).click();
await page.waitForURL("**/app/nexus-demo/dashboard", { timeout: 30000 });
await page.waitForLoadState("networkidle");
// Move the pointer off the charts and let the sign-in toast dismiss so the capture is clean.
await page.mouse.move(2, 2);
await page.waitForTimeout(5600);
await page.screenshot({ path: path.join(outDir, "dashboard.png"), fullPage: true });

if (process.env.CAPTURE_LANDING === "1") {
  const landingContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const landing = await landingContext.newPage();
  await landing.goto(`${base}/`, { waitUntil: "networkidle" });
  await landing.waitForTimeout(5200);
  await landing.screenshot({ path: "/tmp/nexus-landing-top.png" });
  await landing.screenshot({ path: "/tmp/nexus-landing-full.png", fullPage: true });
  await landing.locator("#preview").screenshot({ path: "/tmp/nexus-landing-preview.png" });
}

await browser.close();
console.log(`Saved ${path.join(outDir, "dashboard.png")}`);
