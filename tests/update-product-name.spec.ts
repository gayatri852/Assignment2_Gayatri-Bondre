import { test, expect } from "@playwright/test";
import { ProductPage } from "../pages/ProductPage";

test("Update Product Name", async ({ page }) => {
  const product = new ProductPage(page);

  await page.goto("http://localhost:3000/admin/products");

  // click first product edit icon
  await page.locator("(//a[contains(@href,'/edit')])[1]").click();

  await product.updateName("Updated Playwright Name");
  await product.save();

  await expect(page.locator("body")).toContainText("Updated Playwright Name");
});
