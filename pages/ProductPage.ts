import { Page, Locator, expect } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

export class ProductPage {
  readonly page: Page;
  name: Locator;
  sku: Locator;
  price: Locator;
  weight: Locator;
  quantity: Locator;
  urlKey: Locator;
  metaTitle: Locator;
  saveButton: Locator;
   constructor(page: Page) {
    this.page = page;
    this.name = page.locator('input[name="name"], input#name, [data-test="product-name"], input[placeholder*="Name"]');
    this.sku = page.locator('input[name="sku"], input#sku, [data-test="product-sku"]');
    this.price = page.locator('input[name="price"], input[type="number"][name="price"], [data-test="product-price"]');
    this.weight = page.locator('input[name="weight"], input[name="weight"]');
    this.quantity = page.locator('input[name="quantity"], input[name="qty"], input[name="stock"]');
    this.urlKey = page.locator('input[name="urlKey"], input[name="url_key"], [data-test="url-key"]');
    this.metaTitle = page.locator('input[name="metaTitle"], input[name="meta_title"], [data-test="meta-title"]');
    this.saveButton = page.locator('button:has-text("Save"), button:has-text("Save product"), button[type="submit"], [data-test="save"]');
  }
  async enterProductName(name: string) {
    await this.name.waitFor({ state: "visible", timeout: 10000 });
    await this.name.fill("");
    await this.name.fill(name);
  }
  async enterSKU(sku: string) {
    await this.sku.waitFor({ state: "visible", timeout: 5000 });
    await this.sku.fill("");
    await this.sku.fill(sku);
  }
  async enterPrice(price: string) {
    await this.price.waitFor({ state: "visible", timeout: 5000 });
    await this.price.fill("");
    await this.price.fill(price);
  }
  async enterWeight(weight: string) {
    if ((await this.weight.count()) === 0) return;
    await this.weight.fill("");
    await this.weight.fill(weight);
  }
  async enterQuantity(qty: string) {
    if ((await this.quantity.count()) === 0) return;
    await this.quantity.fill("");
    await this.quantity.fill(qty);
  }
   async updateName(newName: string) {
    await this.name.waitFor({ state: "visible", timeout: 10000 });
    try {
      await this.name.click({ clickCount: 3 });
    } catch {}
    await this.name.fill(newName);
  }
async setUrlKey(value: string) {
    if ((await this.urlKey.count()) === 0) return;
    await this.urlKey.fill("");
    await this.urlKey.fill(value);
  }

  async setMetaTitle(title: string) {
    if ((await this.metaTitle.count()) === 0) return;
    await this.metaTitle.fill("");
    await this.metaTitle.fill(title);
  }
async save() {
    // Prefer visible & enabled save button
    const btn = this.saveButton.first();
    await btn.waitFor({ state: "visible", timeout: 10000 });
    await btn.click();
  }
   async uploadImage(fileRelOrAbs: string) {
    const resolved = path.isAbsolute(fileRelOrAbs) ? fileRelOrAbs : path.resolve(process.cwd(), fileRelOrAbs);
    if (!fs.existsSync(resolved)) {
      throw new Error(`uploadImage: file not found at ${resolved}`);
    }

    // Candidate reveal buttons (to reveal hidden file inputs)
    const revealSelectors = [
      'button:has-text("Add image")',
      'button:has-text("Upload image")',
      'button[aria-label*="image"], button[aria-label*="upload"]',
      '.media .camera, .product-gallery .camera, .media .upload-button, .product-media .upload'
    ];

    // Candidate input selectors
    const inputSelectors = [
      'input[type="file"][data-test="file-input"]',
      'input[type="file"][name="productImages"]',
      'input[type="file"][name="files[]"]',
      'input[type="file"]'
    ];

    // Preview indicators
    const previewSelectors = [
      '[data-test="preview"]',
      '.thumbnail',
      '.uploaded-preview',
      '.uploaded-file',
      '.product-gallery img',
      'img[src*=".jpg"]',
      'img[src*=".png"]'
    ];

    // Try reveal selectors first (non-fatal)
    for (const sel of revealSelectors) {
      try {
        const loc = this.page.locator(sel).first();
        if ((await loc.count()) > 0) {
          await loc.waitFor({ state: "visible", timeout: 1500 }).catch(() => {});
          await loc.click().catch(() => {});
          await this.page.waitForTimeout(200);
          break;
        }
      } catch {
    }
    }

    let attached = false;
    let lastError: any = null;

    // Try file inputs on page
    for (const sel of inputSelectors) {
      try {
        const loc = this.page.locator(sel).first();
        if ((await loc.count()) === 0) continue;
        await loc.setInputFiles(resolved);
        // dispatch change event in case app listens to it
        await loc.evaluate((el: HTMLInputElement) => el.dispatchEvent(new Event("change", { bubbles: true }))).catch(() => {});
        await this.page.waitForTimeout(500);

        // Verify file attached on input element
        const fileCount = await loc.evaluate((el: HTMLInputElement) => (el.files ? el.files.length : 0)).catch(() => 0);
        if (fileCount > 0) { attached = true; break; }

        // Or look for preview elements
        for (const p of previewSelectors) {
          if ((await this.page.locator(p).count()) > 0) { attached = true; break; }
        }
        if (attached) break;
      } catch (err) {
        lastError = err;
      }
    }
    if (!attached) {
      for (const frame of this.page.frames()) {
        for (const sel of inputSelectors) {
          try {
            const loc = frame.locator(sel).first();
            if ((await loc.count()) === 0) continue;
            await loc.setInputFiles(resolved);
            await loc.evaluate((el: HTMLInputElement) => el.dispatchEvent(new Event("change", { bubbles: true }))).catch(() => {});
            await this.page.waitForTimeout(500);

            const fileCount = await loc.evaluate((el: HTMLInputElement) => (el.files ? el.files.length : 0)).catch(() => 0);
            if (fileCount > 0) { attached = true; break; }

            for (const p of previewSelectors) {
              if ((await frame.locator(p).count()) > 0) { attached = true; break; }
            }
            if (attached) break;
          } catch (err) {
            lastError = err;
          }
        }
        if (attached) break;
      }
    }

    
    if (!attached) {
      for (const sel of inputSelectors) {
        try {
          await this.page.setInputFiles(sel, resolved);
          await this.page.waitForTimeout(300);
          const loc = this.page.locator(sel).first();
          const fileCount = await loc.evaluate((el: HTMLInputElement) => (el.files ? el.files.length : 0)).catch(() => 0);
          if (fileCount > 0) { attached = true; break; }
        } catch (err) {
          lastError = err;
        }
      }
    }
    if (attached) {
      for (const p of previewSelectors) {
        try {
          const loc = this.page.locator(p).first();
          if ((await loc.count()) === 0) continue;
          await loc.waitFor({ state: "visible", timeout: 4000 }).catch(() => {});
          if ((await loc.count()) > 0) break;
        } catch { /* continue */ }
      }
      return;
    }
    const now = Date.now();
    const ss = `debug-upload-failed-${now}.png`;
    const html = `debug-upload-failed-${now}.html`;
    try {
      await this.page.screenshot({ path: ss, fullPage: true }).catch(() => {});
      fs.writeFileSync(html, await this.page.content());
    } catch (e) {
      
    }
    throw new Error([
      `uploadImage: failed to attach ${resolved}`,
      `Tried selectors: ${inputSelectors.join(", ")}`,
      `Saved: ${ss}, ${html}`,
      lastError ? `LastError: ${String(lastError)}` : ""
    ].join("\n"));
  }
}
