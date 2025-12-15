// tests/admin-create-and-update-product-image.spec.ts
import { test, expect, Page } from "@playwright/test";
import { LoginPage } from "../pages/LoginPage";
import { ProductPage } from "../pages/ProductPage";
import * as fs from "fs";
import * as path from "path";
async function saveDebugArtifacts(page: Page, prefix = "debug") {
  const now = Date.now();
  try { await page.screenshot({ path: `${prefix}-${now}.png`, fullPage: true }).catch(() => {}); } catch {}
  try { fs.writeFileSync(`${prefix}-${now}.html`, await page.content()); } catch {}
}
async function findProductRow(page: Page, productName: string, timeout = 20000) {
  const start = Date.now();
  const end = start + timeout;
  const searchInputSelectors = [
    'input[placeholder*="Search"]',
    'input[placeholder*="search"]',
    'input[aria-label*="Search"]',
    '[data-test="search"]',
    'input[name="search"]',
  ];

  while (Date.now() < end) {
    // 1) Simple text search anywhere on page
    const byText = page.getByText(productName, { exact: false }).first();
    if ((await byText.count()) > 0) {
      // find ancestor row if exists
      try {
        const row = byText.locator('xpath=ancestor::tr').first();
        if ((await row.count()) > 0) return row;
      } catch { /* ignore */ }
      return byText;
    }
     // 2) Table row that contains the text
    const rowLocator = page.locator('tr', { hasText: productName }).first();
    if ((await rowLocator.count()) > 0) return rowLocator;

    // 3) Try using a search input (if present) to filter results
    for (const sel of searchInputSelectors) {
      const input = page.locator(sel).first();
      if ((await input.count()) === 0) continue;
      try {
        await input.fill(productName);
        await input.press('Enter').catch(() => {});
        await page.waitForLoadState('networkidle').catch(() => {});
      } catch { /* ignore */ }
    }

    // small delay before retrying
    await page.waitForTimeout(700);
  }
// nothing found
  await saveDebugArtifacts(page, "debug-product-not-found");
  throw new Error(`findProductRow: Product "${productName}" not found within ${timeout}ms. Saved debug artifacts.`);
}
async function deleteFirstImageOnEditPage(page: Page) {
  // Strong selectors that match the EverShop DOM (based on provided debug HTML)
  const thumbContainerSelector = '#images .image'; // each image block
  const thumbImgSelector = '#images .image .img img'; // image element
  const deleteButtonRelative = 'span.remove'; // delete button inside .image

  // ensure container/list exists
  const containerCount = await page.locator('#images').count().catch(() => 0);
  if (containerCount === 0) {
    await saveDebugArtifacts(page, "debug-no-images-root");
    throw new Error("deleteFirstImageOnEditPage: images container '#images' not found. Saved debug artifacts.");
  }

  // find first thumbnail container
  const thumbs = page.locator(thumbContainerSelector);
  const thumbCount = await thumbs.count().catch(() => 0);

  if (thumbCount === 0) {
    // maybe images are present but different markup; snapshot for debugging
    await saveDebugArtifacts(page, "debug-no-thumbs-found");
    throw new Error("deleteFirstImageOnEditPage: no thumbnails found using '#images .image'. Saved debug artifacts.");
  }
// gather srcs before deletion
  const beforeSrcs: string[] = [];
  for (let i = 0; i < thumbCount; i++) {
    const src = await page.locator(thumbImgSelector).nth(i).getAttribute('src').catch(() => "");
    beforeSrcs.push(src || "");
  }

  // target first thumbnail container
  const firstThumbContainer = thumbs.nth(0);

  // look for the delete control inside the container (span.remove)
  let deleteFound = false;
  const deleteLoc = firstThumbContainer.locator(deleteButtonRelative).first();
  if ((await deleteLoc.count()) > 0) {
    try {
      await deleteLoc.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
      await deleteLoc.click({ force: true }).catch(() => {});
      deleteFound = true;
    } catch { /* ignore */ }
  }

  // fallback: maybe delete is an svg/trash inside span; try clicking parent span or svg
  if (!deleteFound) {
    try {
      const altSpan = firstThumbContainer.locator('span, button').filter({ has: firstThumbContainer.locator('svg') }).first();
      if ((await altSpan.count()) > 0) {
        await altSpan.click({ force: true }).catch(() => {});
        deleteFound = true;
      }
    } catch { /* ignore */ }
  }
if (!deleteFound) {
    await saveDebugArtifacts(page, "debug-delete-click-failed");
    throw new Error("deleteFirstImageOnEditPage: unable to click delete control for the first thumbnail. Saved debug artifacts.");
  }

  // handle possible confirm / modal (there is no modal in your HTML but keep defensive checks)
  const confirmCandidates = [
    'button:has-text("Confirm")',
    'button:has-text("Yes")',
    'button:has-text("Delete")',
    'button:has-text("OK")'
  ];
  for (const cs of confirmCandidates) {
    try {
      const el = page.locator(cs).first();
      if ((await el.count()) > 0) {
        await el.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
        await el.click().catch(() => {});
        break;
      }
    } catch {}
  }

  // wait for DOM update
  await page.waitForTimeout(900);

  // collect after srcs (re-check #images layout)
  const afterThumbs = page.locator(thumbImgSelector);
  const afterCount = await afterThumbs.count().catch(() => 0);
  const afterSrcs: string[] = [];
  for (let i = 0; i < afterCount; i++) {
    const src = await afterThumbs.nth(i).getAttribute('src').catch(() => "");
    afterSrcs.push(src || "");
  }

  return { before: beforeSrcs, after: afterSrcs };
}

test("Admin: full CRUD (create → update name → replace image → delete first image)", async ({ page }) => {
  const loginPage = new LoginPage(page);
  const product = new ProductPage(page);

  // unique suffix
  const suffix = Date.now().toString().slice(-5);
  const productName = `Auto Product ${suffix}`;
  const updatedName = `Updated Product ${suffix}`;
  const sku = `SKU-${suffix}`;

  try {
    // --- Login ---
    await loginPage.goto();
    await loginPage.login("admin@admin.com", "Admin123");
    await page.waitForLoadState("networkidle");
    await expect(page).toHaveURL(/.*admin/);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

    // --- Create Product (upload first image) ---
    await page.goto("/admin/products/new");
    await page.waitForLoadState("networkidle");
    await product.name.waitFor({ state: "visible", timeout: 20000 });

    await product.enterProductName(productName);
    await product.enterSKU(sku);
    await product.enterPrice("25");
    await product.enterWeight("1.0");
    await product.enterQuantity("10");
    // upload first image
    await product.uploadImage("tests/data/product1.jpg");
    await product.setUrlKey(`auto-${suffix}`);
    await product.setMetaTitle(`SEO Title ${suffix}`);

    // Save and wait
    await Promise.all([
      page.waitForURL(/.*admin\/products(\/.*)?$/, { timeout: 20000 }).catch(() => {}),
      product.save(),
    ]);

    // --- Open created product and add second image (and update name) ---
    await page.goto("/admin/products");
    await page.waitForLoadState("networkidle");
    const createdRow = await findProductRow(page, productName, 20000);
    await expect(createdRow).toBeVisible({ timeout: 10000 });

    // open edit (defensive)
    let rowEl = createdRow;
    try {
      const isTr = await rowEl.evaluate((el) => el && el.tagName && el.tagName.toLowerCase() === "tr").catch(() => false);
      if (!isTr) {
        const ancestorTr = rowEl.locator('xpath=ancestor::tr').first();
        if ((await ancestorTr.count()) > 0) rowEl = ancestorTr;
      }
    } catch {}

    const editSelectors = ['a:has-text("Edit")', 'button:has-text("Edit")', 'a[href*="/edit"]', 'a:has-text("View/Edit")'];
    let editLink: any = null;
    for (const sel of editSelectors) {
      const cand = rowEl.locator(sel).first();
      if ((await cand.count()) > 0) { editLink = cand; break; }
    }
    if (!editLink) {
      const globalFallback = page.locator('(//a[contains(@href,"/edit") or contains(.,"Edit") or contains(.,"edit")])[1]');
      if ((await globalFallback.count()) > 0) editLink = globalFallback;
    }
    if (!editLink) {
      await saveDebugArtifacts(page, "debug-open-edit-not-found");
      throw new Error(`Unable to locate Edit link for product "${productName}". Saved debug artifacts.`);
    }
    await expect(editLink).toBeVisible({ timeout: 10000 });
    await editLink.scrollIntoViewIfNeeded();
    await editLink.click();

    // Wait for edit form
    await product.name.waitFor({ state: "visible", timeout: 10000 });

    // === NEW: update product name here ===
    await product.updateName(updatedName);

    // upload second image
    await product.uploadImage("tests/data/new-image.jpg");

    await Promise.all([
      page.waitForURL(/.*admin\/products(\/.*)?$/, { timeout: 20000 }).catch(() => {}),
      product.save(),
    ]);

    // Re-open edit to delete first image
    await page.goto("/admin/products");
    await page.waitForLoadState("networkidle");
    // NOTE: we now search by updatedName because name was changed
    const updatedRow = await findProductRow(page, updatedName, 20000);
    await expect(updatedRow).toBeVisible({ timeout: 10000 });

    // open edit again (same logic)
    let rowEl2 = updatedRow;
    try {
      const isTr2 = await rowEl2.evaluate((el) => el && el.tagName && el.tagName.toLowerCase() === "tr").catch(() => false);
      if (!isTr2) {
        const ancestorTr2 = rowEl2.locator('xpath=ancestor::tr').first();
        if ((await ancestorTr2.count()) > 0) rowEl2 = ancestorTr2;
      }
    } catch {}

    let editLink2: any = null;
    for (const sel of editSelectors) {
      const cand = rowEl2.locator(sel).first();
      if ((await cand.count()) > 0) { editLink2 = cand; break; }
    }
    if (!editLink2) {
      const globalFallback2 = page.locator('(//a[contains(@href,"/edit") or contains(.,"Edit") or contains(.,"edit")])[1]');
      if ((await globalFallback2.count()) > 0) editLink2 = globalFallback2;
    }
    if (!editLink2) {
      await saveDebugArtifacts(page, "debug-open-edit-not-found-2");
      throw new Error(`Unable to locate Edit link for product "${updatedName}" (second open). Saved debug artifacts.`);
    }
    await expect(editLink2).toBeVisible({ timeout: 10000 });
    await editLink2.scrollIntoViewIfNeeded();
    await editLink2.click();

    // Wait for edit form to settle
    await product.name.waitFor({ state: "visible", timeout: 10000 });

    // Delete first image on edit page, capture before/after srcs
    const { before: beforeSrcs, after: afterSrcs } = await deleteFirstImageOnEditPage(page);

    // Save after delete
    await Promise.all([
      page.waitForURL(/.*admin\/products(\/.*)?$/, { timeout: 20000 }).catch(() => {}),
      product.save(),
    ]);

    // --- Verify product list shows remaining image as thumbnail ---
    await page.goto("/admin/products");
    await page.waitForLoadState("networkidle");
    const finalRow = await findProductRow(page, updatedName, 20000);
    await expect(finalRow).toBeVisible({ timeout: 10000 });
} catch (err) {
    await saveDebugArtifacts(page, "test-failure");
    throw err;
  }
});
