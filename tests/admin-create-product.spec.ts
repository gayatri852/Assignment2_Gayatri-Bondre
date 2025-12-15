import { test, expect } from "@playwright/test";
import { LoginPage } from "../pages/LoginPage";
import { ProductPage } from "../pages/ProductPage";

test("Admin Login + Create Product", async ({ page }) => {
  const loginPage = new LoginPage(page);
  const product = new ProductPage(page);

  // Step 1: Login as Admin
  await loginPage.goto();
  await loginPage.login("admin@admin.com", "Admin123");
  await page.waitForLoadState("networkidle");

  await expect(page).toHaveURL(/.*admin/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  // Step 2: Go to Create Product
  await page.goto("/admin/products/new");
  await page.waitForLoadState("networkidle");

  // Wait for the form to fully load
  await product.name.waitFor({ state: "visible", timeout: 20000 });

  // Fill details
  await product.enterProductName("Auto Product");
  await product.enterSKU("SKU-100");
  await product.enterPrice("25");
  await product.enterWeight("1.0");
  await product.enterQuantity("10");

  await product.uploadImage("tests/data/product1.jpg");

  await product.setUrlKey("auto-product");
  await product.setMetaTitle("SEO Title");

  // Save the product + wait for navigation
  await Promise.all([
    page.waitForURL(/.*admin\/products(\/.*)?$/, { timeout: 20000 }),
    product.save(),
  ]);

  // Strong final assertion
  await expect(page).toHaveURL(/.*admin\/products(\/.*)?$/);
  await expect(page.locator("body")).toContainText("Auto Product");
});
