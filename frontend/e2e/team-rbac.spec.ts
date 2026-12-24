import { expect, test } from "@playwright/test";
import {
  PASSWORD,
  adjustStockUI,
  createCategoryUI,
  createCustomerUI,
  createProductUI,
  createWarehouseUI,
  pickOption,
  registerAndCreateWorkspace,
  signOut,
  uniqueValue,
} from "./helpers";

test.describe("Team invitations and staff permissions", () => {
  test("an invited staff member can process orders but cannot reach management areas", async ({ page }) => {
    const { slug } = await registerAndCreateWorkspace(page);
    await createCategoryUI(page, slug, "E2E Accessories");
    await createProductUI(page, slug, {
      name: "E2E Stand",
      sku: "E2E-STD-1",
      category: "E2E Accessories",
    });
    await createWarehouseUI(page, slug, { name: "E2E Delhi", code: "E2E-DEL" });
    await adjustStockUI(page, slug, { warehouse: "E2E Delhi", product: "E2E Stand", quantity: 5 });
    await createCustomerUI(page, slug, { name: "E2E Buyer", email: "buyer@e2e.example" });

    // Owner invites a staff member.
    const staffEmail = `${uniqueValue("staff")}@example.com`;
    await page.goto(`/app/${slug}/team`);
    await expect(page.getByRole("heading", { name: "Team members" })).toBeVisible();
    await page.fill("#invite-email", staffEmail);
    await page.getByRole("combobox", { name: "Invitation role" }).click();
    await page.getByRole("option", { name: "Staff", exact: true }).click();
    await page.getByRole("button", { name: "Create invite" }).click();
    const inviteInput = page.getByLabel("Invite link");
    await expect(inviteInput).toBeVisible();
    const inviteUrl = await inviteInput.inputValue();
    expect(inviteUrl).toContain("/invitations/");
    await expect(page.getByRole("cell", { name: staffEmail })).toBeVisible();

    // Owner signs out; the invitee accepts and lands in the workspace.
    await signOut(page);
    // Use the invite path on the app origin under test (cookies are host-only).
    await page.goto(new URL(inviteUrl).pathname);
    await expect(page.getByRole("heading", { name: "Accept your invitation" })).toBeVisible();
    await page.fill("#display_name", "E2E Staff");
    await page.fill("#password", PASSWORD);
    await page.getByRole("button", { name: "Accept invitation" }).click();
    await page.waitForURL(new RegExp(`/app/${slug}/dashboard$`));
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();

    // Staff navigation hides management areas.
    await expect(page.getByRole("link", { name: "Products" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Orders" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Suppliers" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Procurement" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Analytics" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Team members" })).toHaveCount(0);

    // Products are read-only for staff.
    await page.goto(`/app/${slug}/products`);
    await expect(page.getByRole("heading", { name: "Products" })).toBeVisible();
    await expect(page.getByText("E2E Stand")).toBeVisible();
    await expect(page.getByRole("link", { name: "Add product" })).toHaveCount(0);

    // Direct visits to restricted pages are blocked in the UI as well.
    await page.goto(`/app/${slug}/suppliers`);
    await expect(page.getByText("Suppliers are not available for your role")).toBeVisible();
    await page.goto(`/app/${slug}/analytics`);
    await expect(page.getByText("Analytics are not available for your role")).toBeVisible();
    await page.goto(`/app/${slug}/team`);
    await expect(page.getByText("Team management is restricted")).toBeVisible();
    await page.goto(`/app/${slug}/audit-log`);
    await expect(page.getByText("Audit log is restricted")).toBeVisible();

    // Staff can create an order and take it through payment and processing.
    await page.goto(`/app/${slug}/orders/new`);
    await page.getByRole("combobox", { name: "Customer" }).click();
    await page.getByRole("option", { name: /E2E Buyer/ }).click();
    await pickOption(page, "Fulfil from warehouse", /E2E Delhi/);
    await page.getByRole("combobox", { name: "Product for line 1" }).click();
    await page.getByRole("option", { name: /E2E Stand/ }).click();
    await page.getByLabel("Quantity for line 1").fill("2");
    await page.getByRole("button", { name: "Create order" }).click();
    await page.waitForURL(/\/orders\/[0-9a-f-]{36}$/);
    await page.getByRole("button", { name: "Confirm payment" }).click();
    await expect(page.getByTestId("order-status")).toContainText("Confirmed");
    await page.getByRole("button", { name: "Start processing" }).click();
    await expect(page.getByTestId("order-status")).toContainText("Processing");

    // Staff can cancel a processing order, which releases reserved stock.
    await page.getByRole("button", { name: "Cancel order" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel order" }).click();
    await expect(page.getByTestId("order-status")).toContainText("Cancelled");

    await page.goto(`/app/${slug}/inventory`);
    await expect(page.getByRole("row", { name: /E2E Stand/ })).toContainText("5");
  });
});
