import { expect, test } from "@playwright/test";

test.describe("Landing page", () => {
  test("shows the hero and the real dashboard capture", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Run every part of your commerce operation from one workspace.",
    );
    await expect(page.getByText("COMMERCE OPERATIONS, CONNECTED", { exact: false })).toBeVisible();
    await expect(page.getByRole("link", { name: "Get started" }).first()).toHaveAttribute("href", "/register");

    await page.getByRole("link", { name: "Explore the platform" }).click();
    await expect(page.getByRole("heading", { name: /Stock that stays true at every step/ })).toBeVisible();

    // The real dashboard screenshot loads from the live app capture.
    await page.locator("#preview").scrollIntoViewIfNeeded();
    const dashboardImage = page.locator("#preview img");
    await expect(dashboardImage).toHaveAttribute("src", /screenshots%2Fdashboard\.png|screenshots\/dashboard\.png/);
    await expect
      .poll(async () => dashboardImage.evaluate((el) => (el as HTMLImageElement).naturalWidth), { timeout: 15_000 })
      .toBeGreaterThan(500);

    await expect(page.getByRole("heading", { name: /Isolation enforced on the server/ })).toBeVisible();
  });
});
