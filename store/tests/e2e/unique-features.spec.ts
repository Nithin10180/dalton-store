import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "test-screenshots");

test("Command palette, coupon unlock radar, mini-cart drawer, compare tray, and dark mode work cleanly", async ({
  page,
}) => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");

  // 1. Command Palette (Ctrl+K) jumps straight to DLT-008
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Quick command palette" });
  await expect(palette).toBeVisible();
  await palette.getByRole("textbox", { name: "Search command palette" }).fill("DLT-008");
  await expect(palette.getByText("Airbook 14 Laptop")).toBeVisible();
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "command-palette-1366x768.png"),
    fullPage: false,
  });
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/product\/airbook-14-laptop$/);

  // 2. Compare tray appears when comparing an item from homepage
  await page.goto("/");
  await page.locator('button[aria-label^="Compare "]').first().click();
  const tray = page.getByRole("complementary", { name: "Compare selection tray" });
  await expect(tray).toBeVisible();
  await expect(tray).toContainText("1/3 selected");
  await tray.getByRole("button", { name: "Clear" }).click();
  await expect(tray).toBeHidden();

  // 3. Dark mode toggle persists across reload and restores cleanly
  const themeBtn = page.getByRole("button", { name: /Switch to dark theme/i });
  await themeBtn.click();
  await expect(page.locator("html")).toHaveClass(/dalton-dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dalton-dark/);
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "dark-mode-1366x768.png"),
    fullPage: false,
  });
  await page.getByRole("button", { name: /Switch to light theme/i }).click();
  await expect(page.locator("html")).not.toHaveClass(/dalton-dark/);

  // 4. Add DLT-032 twice -> cart Unlock Radar shows ₹1 away + filler suggestion
  await page.goto("/product/DLT-032");
  await page.getByRole("button", { name: "M", exact: true }).click();
  await page.getByRole("button", { name: "Add to cart", exact: true }).first().click();
  await page.getByRole("button", { name: "Add to cart", exact: true }).first().click();
  await page.goto("/cart");
  await expect(page.locator("main")).toContainText("Savings & delivery radar");
  await expect(page.locator("main")).toContainText("₹1 away");
  await expect(page.locator("main")).toContainText("Suggestion to unlock DALTON10:");

  // 5. Mini-cart drawer opens from header quick-bag button and closes on Escape
  await page.getByRole("button", { name: "Open quick bag drawer" }).click();
  const drawer = page.getByRole("dialog", { name: "Quick bag drawer" });
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("Quick bag (2)");
  await expect(drawer).toContainText("₹1 away");
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
});
