import { test, expect } from "@playwright/test";

test("Keyboard-only checkout submits a demo order cleanly", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/product/DLT-001");

  // Focus Add to cart and press Enter
  const addBtn = page.getByRole("button", { name: "Add to cart", exact: true }).first();
  await addBtn.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("header-cart-count")).toHaveText("1");

  // Navigate to checkout and apply best coupon + submit using keyboard only
  await page.goto("/checkout");
  const applyBtn = page.getByRole("button", { name: "Apply", exact: true });
  await applyBtn.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("checkout-total")).toHaveText("₹1,799.10");

  const submitBtn = page.getByTestId("checkout-submit-btn");
  await submitBtn.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/orders\/ord-/);
  await expect(page.locator("main")).toContainText("Simulated demo transaction");
  await expect(page.locator("main")).toContainText("Order confirmed! Thank you for shopping");
  await expect(page.locator("main")).toContainText("₹1,799.10");
});

test("Cold mobile 360px transfer budget check on homepage", async ({ browser }) => {
  const ctx = await browser.newContext({
    viewport: { width: 360, height: 740 },
    serviceWorkers: "block",
  });
  const page = await ctx.newPage();
  let totalBytes = 0;
  let imageBytes = 0;
  let jsBytes = 0;
  let requestCount = 0;

  page.on("response", async (res) => {
    try {
      const url = res.url();
      if (!url.startsWith("http://127.0.0.1:3107")) return;
      const body = await res.body();
      requestCount += 1;
      totalBytes += body.length;
      const ct = res.headers()["content-type"] ?? "";
      if (ct.startsWith("image/")) imageBytes += body.length;
      if (ct.includes("javascript")) jsBytes += body.length;
    } catch {
      // aborted prefetch
    }
  });

  await page.goto("/", { waitUntil: "networkidle" });
  const summary = {
    requestCount,
    totalKB: Math.round(totalBytes / 1024),
    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    imageKB: Math.round(imageBytes / 1024),
    jsKB: Math.round(jsBytes / 1024),
  };
  console.log("Cold 360px mobile transfer:", summary);
  expect(totalBytes).toBeLessThan(2_500_000);
  await ctx.close();
});
