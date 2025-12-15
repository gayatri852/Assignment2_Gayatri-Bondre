import { test, expect } from "@playwright/test";
import { ProductPage } from "../pages/ProductPage";

test("Update Product Image", async ({ page }) => {
  const product = new ProductPage(page);

  await page.goto("http://localhost:3000/admin/products");

  // open first product
  await page.locator("(//a[contains(@href,'/edit')])[1]").click();

  await product.updateImage("tests/data/new-image.jpg");
  await product.save();

  await expect(page.locator("body")).toContainText("jpg");
});
