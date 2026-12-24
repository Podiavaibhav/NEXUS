import { expect, type Page } from "@playwright/test";

export const PASSWORD = "E2ePass123!";

export function uniqueValue(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 900 + 100)}`;
}

export async function pickOption(page: Page, combobox: string | RegExp, option: string | RegExp) {
  await page.getByRole("combobox", { name: combobox }).click();
  await page.getByRole("option", { name: option }).first().click();
}

export async function signOut(page: Page) {
  await page.getByTestId("user-menu").click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page.waitForURL(/\/login/);
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/app\/[^/]+\/dashboard$/);
  const slug = new URL(page.url()).pathname.split("/")[2];
  return { slug };
}

export async function registerAndCreateWorkspace(page: Page) {
  const stamp = uniqueValue("e2e");
  const email = `${stamp}@example.com`;
  await page.goto("/register");
  await page.fill("#display_name", "E2E Owner");
  await page.fill("#email", email);
  await page.fill("#password", PASSWORD);
  await page.fill("#confirm_password", PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/onboarding");
  const workspaceName = `E2E Workspace ${stamp}`;
  await page.fill("#name", workspaceName);
  await page.getByRole("button", { name: "Create workspace" }).click();
  await page.waitForURL(/\/app\/[^/]+\/dashboard$/);
  const slug = new URL(page.url()).pathname.split("/")[2];
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  return { email, password: PASSWORD, workspaceName, slug, stamp };
}

export async function createCategoryUI(page: Page, slug: string, name: string) {
  await page.goto(`/app/${slug}/categories`);
  await expect(page.getByRole("heading", { name: "Categories" })).toBeVisible();
  await page.getByRole("button", { name: "Add category" }).first().click();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Create category" }).click();
  await expect(page.getByRole("cell", { name, exact: true })).toBeVisible();
}

export async function createProductUI(
  page: Page,
  slug: string,
  data: { name: string; sku: string; category: string; reorderLevel?: number },
) {
  await page.goto(`/app/${slug}/products`);
  await page.getByRole("link", { name: "Add product" }).click();
  await page.waitForURL(/\/products\/new$/);
  await page.fill("#name", data.name);
  await page.fill("#sku", data.sku);
  await pickOption(page, "Category", data.category);
  await page.fill("#cost_price", "100.00");
  await page.fill("#selling_price", "200.00");
  await page.fill("#reorder_level", String(data.reorderLevel ?? 2));
  await page.getByRole("button", { name: "Create product" }).click();
  await page.waitForURL(/\/products\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: data.name })).toBeVisible();
}

export async function createWarehouseUI(page: Page, slug: string, data: { name: string; code: string }) {
  await page.goto(`/app/${slug}/warehouses`);
  await page.getByRole("button", { name: "Add warehouse" }).first().click();
  await page.fill("#wh-name", data.name);
  await page.fill("#wh-code", data.code);
  await page.fill("#wh-line1", "1 Test Street");
  await page.fill("#wh-city", "Mumbai");
  await page.fill("#wh-state", "Maharashtra");
  await page.fill("#wh-postal", "400001");
  await page.getByRole("button", { name: "Create warehouse" }).click();
  await expect(page.getByRole("link", { name: data.name })).toBeVisible();
}

export async function adjustStockUI(
  page: Page,
  slug: string,
  data: { warehouse: string; product: string; quantity: number; reason?: string },
) {
  await page.goto(`/app/${slug}/inventory`);
  await expect(page.getByRole("heading", { name: "Inventory" })).toBeVisible();
  await page.getByRole("button", { name: "Adjust stock" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Warehouse" }).click();
  await page.getByRole("option", { name: new RegExp(data.warehouse) }).first().click();
  await dialog.getByRole("combobox", { name: "Product" }).click();
  await page.getByRole("option", { name: new RegExp(data.product) }).first().click();
  await dialog.locator("#adjust-quantity").fill(String(data.quantity));
  await dialog.locator("#adjust-reason").fill(data.reason ?? "Opening stock for E2E");
  await dialog.getByRole("button", { name: "Post adjustment" }).click();
  await expect(page.getByText("Stock adjusted.")).toBeVisible();
}

export async function createCustomerUI(page: Page, slug: string, data: { name: string; email: string }) {
  await page.goto(`/app/${slug}/customers`);
  await page.getByRole("link", { name: "Add customer" }).click();
  await page.waitForURL(/\/customers\/new$/);
  await page.fill("#customer-name", data.name);
  await page.fill("#customer-email", data.email);
  await page.fill("#customer-phone", "+91 98765 43210");
  await page.getByRole("button", { name: "Create customer" }).click();
  await page.waitForURL(/\/customers\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: data.name })).toBeVisible();
}

export async function createSupplierUI(page: Page, slug: string, data: { name: string; email: string }) {
  await page.goto(`/app/${slug}/suppliers`);
  await page.getByRole("link", { name: "Add supplier" }).click();
  await page.waitForURL(/\/suppliers\/new$/);
  await page.fill("#supplier-name", data.name);
  await page.fill("#supplier-contact", "E2E Contact");
  await page.fill("#supplier-email", data.email);
  await page.fill("#supplier-phone", "+91 22 5550 0100");
  await page.getByRole("button", { name: "Create supplier" }).click();
  await page.waitForURL(/\/suppliers\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: data.name })).toBeVisible();
}
