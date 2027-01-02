import { test, expect } from "@playwright/test";

test("Full shopping journey with resize preservation, coupons, reload, receipt, reorder, cancel, WORK500, and COD", async ({
  page,
}) => {
  const failedRequests: string[] = [];
  page.on("response", (res) => {
    if (res.url().startsWith("http://127.0.0.1:3107") && res.status() >= 400 && !res.url().includes("favicon")) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  // Start at 1440px desktop
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Big sound/i })).toBeVisible();

  // Search for DLT-032
  const searchInput = page.getByLabel("Search all products");
  await searchInput.fill("DLT-032");
  await searchInput.press("Enter");
  await page.waitForURL(/\/search\?q=DLT-032/);
  await page.getByRole("link", { name: /Marina Stripe T-Shirt/i }).first().click();
  await page.waitForURL(/\/product\//);

  // Choose size M and add 2 units
  await page.getByRole("button", { name: "M", exact: true }).click();
  await page.getByRole("button", { name: "Add to cart" }).first().click();
  await expect(page.getByTestId("header-cart-count")).toHaveText("1");

  await page.goto("/cart");
  await page.getByLabel(/Increase quantity of Marina Stripe T-Shirt/i).click();
  await expect(page.getByTestId("cart-subtotal")).toHaveText("₹998");
  await expect(page.getByText(/Add ₹1 more to unlock DALTON10/i)).toBeVisible();

  // Resize 1440 -> 390 -> 1440 and confirm size M, quantity 2, and ₹998 subtotal survive!
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  await expect(page.getByTestId("line-qty-DLT-032-03")).toHaveText("2");
  await expect(page.getByTestId("cart-subtotal")).toHaveText("₹998");

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(150);
  await expect(page.getByTestId("line-qty-DLT-032-03")).toHaveText("2");
  await expect(page.getByTestId("cart-subtotal")).toHaveText("₹998");

  // Add DLT-054 (₹1,199) -> subtotal ₹2,197 -> apply DALTON10 -> ₹1,977.30
  await page.goto("/product/DLT-054");
  await page.getByRole("button", { name: "Add to cart" }).first().click();
  await page.goto("/cart");
  await expect(page.getByTestId("cart-subtotal")).toHaveText("₹2,197");
  await page.getByRole("button", { name: "Apply best" }).click();
  await expect(page.getByTestId("cart-total")).toHaveText("₹1,977.30");

  // Checkout + resize during checkout -> confirm total & sample address survive -> submit once!
  await page.getByRole("button", { name: /Checkout.*₹1,977\.30/i }).click();
  await page.waitForURL(/\/checkout/);
  await expect(page.getByTestId("checkout-total")).toHaveText("₹1,977.30");
  await expect(page.getByText(/12 Example Road/i)).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  await expect(page.getByText("₹1,977.30").first()).toBeVisible();
  await expect(page.getByText(/12 Example Road/i)).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(150);

  // Force failure first, ensure basket survives, then succeed
  await page.getByRole("button", { name: "Simulate failure" }).click();
  await expect(page.getByText(/Payment failed/i)).toBeVisible();

  // Submit once and confirm exactly 1 demo order
  await page.getByTestId("checkout-submit-btn").click();
  await page.waitForURL(/\/orders\/ord-/);
  await expect(page.getByText(/Order confirmed! Thank you for shopping/i)).toBeVisible();
  await expect(page.getByText("₹1,977.30").first()).toBeVisible();

  // Reload persistence & receipt download button presence
  await page.reload();
  await expect(page.getByText("DLT-00001").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Download receipt/i })).toBeVisible();

  // Verify exactly 1 order on /orders
  await page.goto("/orders");
  await expect(page.getByText("DLT-00001")).toBeVisible();
  await expect(page.getByText("DLT-00002")).toHaveCount(0);

  // Reorder without charging
  await page.getByRole("button", { name: /Buy again/i }).first().click();
  await page.waitForURL(/\/cart/);
  await expect(page.getByTestId("cart-subtotal")).toHaveText("₹2,197");

  // Cancel order DLT-00001
  await page.goto("/orders");
  await page.getByRole("link", { name: /View details & receipt/i }).first().click();
  await page.getByRole("button", { name: /Cancel demo order/i }).click();
  await page.getByRole("button", { name: /Confirm cancel/i }).click();
  await expect(page.getByText(/cancelled/i).first()).toBeVisible();

  // Clear cart, test DLT-008 with WORK500 -> ₹38,490 via COD (payment due)
  await page.goto("/cart");
  while ((await page.getByRole("button", { name: /Remove/i }).count()) > 0) {
    await page.getByRole("button", { name: /Remove/i }).first().click();
    await page.waitForTimeout(80);
  }
  await page.goto("/product/DLT-008");
  await page.getByRole("button", { name: "Add to cart" }).first().click();
  await page.goto("/cart");
  await page.getByRole("button", { name: "Apply best" }).click();
  await expect(page.getByTestId("cart-total")).toHaveText("₹38,490");
  await page.getByRole("button", { name: /Checkout.*₹38,490/i }).click();
  await page.getByLabel(/Cash on delivery/i).check();
  await page.getByTestId("checkout-submit-btn").click();
  await page.waitForURL(/\/orders\/ord-/);
  await expect(page.getByRole("heading", { name: /Cash on Delivery payment due/i })).toBeVisible();

  expect(failedRequests, `Unexpected 4xx/5xx: ${failedRequests.join(", ")}`).toEqual([]);
});
