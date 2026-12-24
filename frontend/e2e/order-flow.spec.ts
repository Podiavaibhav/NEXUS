import { expect, test } from "@playwright/test";
import {
  adjustStockUI,
  createCategoryUI,
  createCustomerUI,
  createProductUI,
  createWarehouseUI,
  pickOption,
  registerAndCreateWorkspace,
  signIn,
  signOut,
} from "./helpers";

test.describe("Order-to-delivery flow", () => {
  test("owner sets up a workspace and moves an order from payment to delivery", async ({ page }) => {
    const setup = await registerAndCreateWorkspace(page);
    const slug = setup.slug;

    // Guided setup checklist is visible in a fresh workspace.
    await expect(page.getByText("Set up your workspace")).toBeVisible();

    await createCategoryUI(page, slug, "E2E Electronics");
    await createProductUI(page, slug, {
      name: "E2E Speaker",
      sku: "E2E-SPK-1",
      category: "E2E Electronics",
      reorderLevel: 2,
    });
    await createWarehouseUI(page, slug, { name: "E2E Mumbai", code: "E2E-MUM" });
    await adjustStockUI(page, slug, {
      warehouse: "E2E Mumbai",
      product: "E2E Speaker",
      quantity: 10,
    });
    await expect(page.getByRole("cell", { name: /E2E Speaker/ }).first()).toBeVisible();
    await createCustomerUI(page, slug, { name: "E2E Customer", email: "customer@e2e.example" });

    // Create the order.
    await page.goto(`/app/${slug}/orders`);
    await page.getByRole("link", { name: "Create order" }).click();
    await page.waitForURL(/\/orders\/new$/);
    await page.getByRole("combobox", { name: "Customer" }).click();
    await page.getByRole("option", { name: /E2E Customer/ }).click();
    await pickOption(page, "Fulfil from warehouse", /E2E Mumbai/);
    await page.getByRole("combobox", { name: "Product for line 1" }).click();
    await page.getByRole("option", { name: /E2E Speaker/ }).click();
    await page.getByLabel("Quantity for line 1").fill("3");
    await page.fill("#order-notes", "E2E order note");
    await expect(page.getByText("10 available in the selected warehouse.")).toBeVisible();
    await page.getByRole("button", { name: "Create order" }).click();
    await page.waitForURL(/\/orders\/[0-9a-f-]{36}$/);
    await expect(page.getByTestId("order-status")).toContainText("Pending payment");
    await expect(page.getByText("Sandbox payment environment", { exact: false }).first()).toBeVisible();

    // Sandbox payment confirmation moves the order to Confirmed.
    await page.getByRole("button", { name: "Confirm payment" }).click();
    await expect(page.getByTestId("order-status")).toContainText("Confirmed");

    // Fulfilment: Confirmed -> Processing -> Shipped -> Delivered.
    await page.getByRole("button", { name: "Start processing" }).click();
    await expect(page.getByTestId("order-status")).toContainText("Processing");

    await page.getByRole("button", { name: "Mark shipped" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Mark shipped" }).click();
    await expect(page.getByTestId("order-status")).toContainText("Shipped");

    await page.getByRole("button", { name: "Mark delivered" }).click();
    await expect(page.getByTestId("order-status")).toContainText("Delivered");
    await expect(page.getByRole("button", { name: "Cancel order" })).toHaveCount(0);

    // Stock sold: 10 on hand minus 3 sold = 7 available, nothing reserved.
    await page.goto(`/app/${slug}/inventory`);
    const balanceRow = page.getByRole("row", { name: /E2E Speaker/ });
    await expect(balanceRow).toContainText("7");

    // Analytics reflect the delivered order (INR 600 revenue from one qualifying order).
    await page.goto(`/app/${slug}/analytics`);
    await expect(page.getByRole("heading", { name: "Analytics" })).toBeVisible();
    await expect(page.getByText("Revenue trend")).toBeVisible();
    await expect(page.locator("table").filter({ hasText: "E2E Speaker" })).toContainText("₹600.00");
    await expect(page.locator("table").filter({ hasText: "E2E Speaker" }).first()).toContainText("3");

    // Audit log records the activity for owners.
    await page.goto(`/app/${slug}/audit-log`);
    await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "payment.succeeded" }).first()).toBeVisible();
    await expect(page.getByRole("row", { name: /order\.status_changed/ }).first()).toContainText("DELIVERED");

    // Setup checklist is complete and hidden now that data exists.
    await page.goto(`/app/${slug}/dashboard`);
    await expect(page.getByText("Set up your workspace")).toHaveCount(0);
    await expect(page.getByText("Revenue (30 days)")).toBeVisible();

    // Sign out and back in with the same account.
    await signOut(page);
    await signIn(page, setup.email, setup.password);
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  });
});
