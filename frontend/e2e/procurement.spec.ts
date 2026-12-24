import { expect, test } from "@playwright/test";
import {
  createCategoryUI,
  createProductUI,
  createSupplierUI,
  createWarehouseUI,
  pickOption,
  registerAndCreateWorkspace,
} from "./helpers";

test.describe("Procurement flow", () => {
  test("purchase order moves from draft through partial receipts to fully received", async ({ page }) => {
    const { slug } = await registerAndCreateWorkspace(page);
    await createCategoryUI(page, slug, "E2E Goods");
    await createProductUI(page, slug, {
      name: "E2E Kettle",
      sku: "E2E-KTL-1",
      category: "E2E Goods",
    });
    await createWarehouseUI(page, slug, { name: "E2E Pune", code: "E2E-PNQ" });
    await createSupplierUI(page, slug, { name: "E2E Supplies", email: "supplier@e2e.example" });

    // Create a draft purchase order.
    await page.goto(`/app/${slug}/procurement`);
    await page.getByRole("link", { name: "New purchase order" }).first().click();
    await page.waitForURL(/\/procurement\/new$/);
    await pickOption(page, "Supplier", /E2E Supplies/);
    await pickOption(page, "Deliver to warehouse", /E2E Pune/);
    await pickOption(page, "Product for line 1", /E2E Kettle/);
    await page.getByLabel("Quantity for line 1").fill("8");
    await page.getByLabel("Unit cost for line 1").fill("100.00");
    await page.fill("#po-notes", "E2E purchase order");
    await page.getByRole("button", { name: "Create draft purchase order" }).click();
    await page.waitForURL(/\/procurement\/[0-9a-f-]{36}$/);
    await expect(page.getByTestId("po-status")).toContainText("Draft");

    // Submit to supplier.
    await page.getByRole("button", { name: "Submit to supplier" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Submit purchase order" }).click();
    await expect(page.getByTestId("po-status")).toContainText("Ordered");
    await expect(page.getByText("No goods received yet", { exact: false })).toBeVisible();

    // Partial receipt: 3 of 8 units.
    await page.getByRole("button", { name: "Receive goods" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Quantity received for E2E Kettle").fill("3");
    await dialog.locator("#receipt-notes").fill("First batch");
    await dialog.getByRole("button", { name: "Post receipt" }).click();
    await expect(page.getByTestId("po-status")).toContainText("Partially received");
    await expect(page.getByText("Receipt ·", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("First batch", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("+3", { exact: true }).first()).toBeVisible();

    // Receive the outstanding 5 units.
    await page.getByRole("button", { name: "Receive goods" }).click();
    const secondDialog = page.getByRole("dialog");
    await expect(secondDialog.getByLabel("Quantity received for E2E Kettle")).toHaveValue("5");
    await secondDialog.getByRole("button", { name: "Post receipt" }).click();
    await expect(page.getByTestId("po-status")).toContainText("Received");
    await expect(page.getByText("+5", { exact: true }).first()).toBeVisible();

    // Stock and the movement ledger reflect the receipts (no opening stock was recorded).
    await page.goto(`/app/${slug}/inventory`);
    const balanceRow = page.getByRole("row", { name: /E2E Kettle/ });
    await expect(balanceRow).toContainText("8");
    await page.goto(`/app/${slug}/inventory?tab=movements`);
    await expect(page.getByRole("cell", { name: "Purchase receipt" }).first()).toBeVisible();

    // A draft order can be cancelled.
    await page.goto(`/app/${slug}/procurement`);
    await page.getByRole("link", { name: "New purchase order" }).first().click();
    await page.waitForURL(/\/procurement\/new$/);
    await pickOption(page, "Supplier", /E2E Supplies/);
    await pickOption(page, "Deliver to warehouse", /E2E Pune/);
    await pickOption(page, "Product for line 1", /E2E Kettle/);
    await page.getByLabel("Quantity for line 1").fill("1");
    await page.getByRole("button", { name: "Create draft purchase order" }).click();
    await page.waitForURL(/\/procurement\/[0-9a-f-]{36}$/);
    await page.getByRole("button", { name: "Cancel PO" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel purchase order" }).click();
    await expect(page.getByTestId("po-status")).toContainText("Cancelled");
  });
});
