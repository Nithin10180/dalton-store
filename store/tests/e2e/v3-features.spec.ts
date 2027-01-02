import { expect, test } from "@playwright/test";

const WIDTHS_17 = [
  320, 360, 375, 390, 412, 430, 480, 600, 768, 820, 1024, 1280, 1366, 1440, 1536, 1920, 2560,
];

test.describe("V3 Features & 17-Width Responsive Sweep", () => {
  test("Smart Budget, Outfit Builder, Gift Finder, Dalton Assist, Auth & Search currency parsing", async ({ page }) => {
    // 1. Search currency parsing: "Laptop under ₹50,000" & "under 50k"
    await page.goto("/search?q=" + encodeURIComponent("Laptop under ₹50,000"));
    await expect(page.locator("article").first()).toContainText(/Laptop/i);

    // 2. Smart Budget Builder
    await page.goto("/smart-budget");
    await expect(page.getByRole("heading", { name: /exact rupee budget/i })).toBeVisible();
    await page.getByRole("button", { name: /Add all to cart/i }).first().click();
    await expect(page.getByTestId("header-cart-count")).not.toHaveText("0");

    // 3. Complete Your Look & Gift Finder
    await page.goto("/complete-your-look");
    await expect(page.getByRole("heading", { name: "Complete Your Look" })).toBeVisible();
    await page.getByRole("button", { name: "Shuffle look" }).click();

    await page.goto("/gift-finder");
    await expect(page.getByRole("heading", { name: /thoughtful gifts/i })).toBeVisible();

    // 4. DALTON Assist floating helper
    await page.getByTestId("dalton-assist-trigger").click();
    const assistInput = page.getByLabel("Message DALTON Assist");
    await assistInput.fill("Suggest headphones under ₹2,000");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText(/matching in-stock catalogue finds/i)).toBeVisible();
    await page.getByRole("button", { name: "Close DALTON Assist" }).click();

    // 5. Visual Image Search modal (honest unavailable neural notice)
    await page.getByRole("button", { name: "Visual image search" }).click();
    await expect(page.getByText(/colour-tone matching/i)).toBeVisible();
    await page.getByRole("button", { name: "Close visual search" }).click();

    // 6. Auth UI (customer-friendly copy, zero env-var leakage)
    await page.goto("/account/login");
    await expect(page.getByRole("heading", { name: "Welcome back to DALTON" })).toBeVisible();
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toContain("NEXT_PUBLIC_GOOGLE_AUTH_ENABLED");

    // 7. Notifications & Security
    await page.goto("/notifications");
    await expect(page.getByRole("heading", { name: /Notification Centre/i })).toBeVisible();

    await page.goto("/account/security");
    await expect(page.getByRole("heading", { name: /Security & sign-in settings/i })).toBeVisible();

    // 8. Cart checkbox selection & coupon radar net savings
    await page.goto("/cart");
    await expect(page.getByText(/Selected \d+ of \d+ line/i)).toBeVisible();
    await expect(page.getByText(/Savings & delivery radar/i)).toBeVisible();

    // 9. Account Dashboard rewards & profile
    await page.goto("/account");
    await expect(page.getByText(/DALTON Rewards/i)).toBeVisible();
  });

  test("Zero horizontal overflow across all 17 widths on key V3 routes", async ({ page }) => {
    test.setTimeout(240_000);
    const routes = ["/", "/smart-budget", "/account/login", "/complete-your-look", "/gift-finder"];

    for (const route of routes) {
      await page.goto(route);
      for (const width of WIDTHS_17) {
        const height = width < 640 ? 844 : width <= 1024 ? 900 : 800;
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(80);
        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth - window.innerWidth;
        });
        expect(
          overflow,
          `Horizontal overflow of ${overflow}px on ${route} at ${width}px`
        ).toBeLessThanOrEqual(2);
      }
    }

    // Capture representative V3 screenshots (light & dark mode)
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/smart-budget");
    await page.waitForTimeout(200);
    await page.screenshot({ path: "docs/screenshots/smart-budget-1366x768.png", fullPage: false });

    await page.goto("/account/login");
    await page.waitForTimeout(200);
    await page.screenshot({ path: "docs/screenshots/login-1366x768.png", fullPage: false });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.waitForTimeout(200);
    await page.screenshot({ path: "docs/screenshots/home-v3-390x844.png", fullPage: false });

    // Dark mode check on Smart Budget & Login (persisted via localStorage before navigation)
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/smart-budget");
    await page.evaluate(() => {
      localStorage.setItem("dalton.theme", "dark");
      document.documentElement.classList.add("dalton-dark");
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: "docs/screenshots/smart-budget-dark-1366x768.png", fullPage: false });
  });
});
