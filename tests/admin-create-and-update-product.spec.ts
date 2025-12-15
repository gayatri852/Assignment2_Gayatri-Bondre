import { test, expect } from "@playwright/test";
import { LoginPage } from "../pages/LoginPage";
import { ProductPage } from "../pages/ProductPage";

test("Admin: create product then update its name", async ({ page }) => {
  const loginPage = new LoginPage(page);
  const product = new ProductPage(page);

  // unique suffix to avoid collisions
  const suffix = Date.now().toString().slice(-5);
  const productName = `Auto Product ${suffix}`;
  const updatedName = `Updated Playwright Name ${suffix}`;
  const sku = `SKU-${suffix}`;

  // Step 1: Login
  await loginPage.goto();
  await loginPage.login("admin@admin.com", "Admin123");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(/.*admin/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  // Step 2: Create Product
  await page.goto("/admin/products/new");
  await page.waitForLoadState("networkidle");
  await product.name.waitFor({ state: "visible", timeout: 20000 });

  await product.enterProductName(productName);
  await product.enterSKU(sku);
  await product.enterPrice("25");
  await product.enterWeight("1.0");
  await product.enterQuantity("10");

  await product.uploadImage("tests/data/product1.jpg");

  await product.setUrlKey(`auto-product-${suffix}`);
  await product.setMetaTitle(`SEO Title ${suffix}`);

  // Save and wait for success (either navigation or a success message)
  await Promise.all([
    // try to catch navigation if your app navigates after save
    page.waitForURL(/.*admin\/products(\/.*)?$/, { timeout: 20000 }).catch(() => {}),
    product.save(),
  ]);

  // Prefer waiting for a visible success message if your app shows one
  try {
    await page.waitForSelector("text=Product saved successfully", { timeout: 5000 });
  } catch {
    // ignore if no toast; we'll navigate to the product list below
  }

  // Ensure product list is visible and contains created product
  await page.goto("/admin/products");
  await page.waitForLoadState("networkidle");
  const createdRow = page.locator("tr", { hasText: productName }).first();
  if ((await createdRow.count()) === 0) {
    // fallback: search by text anywhere and ensure visible
    await expect(page.locator(`text=${productName}`)).toBeVisible({ timeout: 5000 });
  } else {
    await expect(createdRow).toBeVisible({ timeout: 5000 });
  }

  // Step 3: Open the created product's edit page
  // Preferred: click the edit link within the row
  if ((await createdRow.count()) > 0) {
    const editLink = createdRow.locator('a:has-text("Edit"), a[href*="/edit"]').first();
    if ((await editLink.count()) > 0) {
      await editLink.click();
    } else {
      // fallback: click first edit icon on page
      await page.locator("(//a[contains(@href,'/edit')])[1]").click();
    }
  } else {
    // If no row found, try to locate by text and click nearby edit link
    const nameElem = page.locator(`text=${productName}`).first();
    await expect(nameElem).toBeVisible({ timeout: 5000 });
    const editBtn = nameElem.locator('xpath=..').locator('a:has-text("Edit"), button:has-text("Edit"), a[title="Edit"]');
    if ((await editBtn.count()) === 0) {
      await page.locator("(//a[contains(@href,'/edit')])[1]").click();
    } else {
      await editBtn.first().click();
    }
  }

  // Wait for edit form to load
  await product.name.waitFor({ state: "visible", timeout: 10000 });

  // Step 4: Update name and save
  await product.updateName(updatedName);

  await Promise.all([
    // again wait for navigation or just save call
    page.waitForURL(/.*admin\/products(\/.*)?$/, { timeout: 20000 }).catch(() => {}),
    product.save(),
  ]);

  // Wait for success message if present
  try {
    await page.waitForSelector("text=Product saved successfully", { timeout: 5000 });
  } catch {
    // ignore
  }

  // Go to products list and assert updated name is present
  await page.goto("/admin/products");
  await page.waitForLoadState("networkidle");

  // Look for the updated name in the list
  const updatedRow = page.locator("tr", { hasText: updatedName }).first();
  if ((await updatedRow.count()) === 0) {
    // fallback: search by text anywhere
    await expect(page.locator(`text=${updatedName}`)).toBeVisible({ timeout: 5000 });
  } else {
    await expect(updatedRow).toBeVisible({ timeout: 5000 });
  }
    // Optional: ensure old name is gone (not strictly required)
  await expect(page.locator("body")).not.toContainText(productName);
});
