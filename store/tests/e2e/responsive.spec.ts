import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const WIDTHS = [
  { width: 320, height: 700 },
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1283, height: 800 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1536, height: 864 },
  { width: 1920, height: 1080 },
];

const SCREENSHOT_DIR = path.resolve(process.cwd(), "test-screenshots");

test("Automatic responsiveness across 12 widths on all core pages, landscape, keyboard, zoom, and screenshots", async ({
  page,
}) => {
  test.setTimeout(150_000);
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  const routes = [
    { path: "/", name: "home" },
    { path: "/categories", name: "categories" },
    { path: "/search?q=t-shirt", name: "search" },
    { path: "/product/DLT-032", name: "product" },
    { path: "/offers", name: "offers" },
    { path: "/collections/marvel", name: "marvel" },
    { path: "/cart", name: "cart" },
    { path: "/checkout", name: "checkout" },
    { path: "/orders", name: "orders" },
    { path: "/account", name: "account" },
    { path: "/account/login", name: "login" },
    { path: "/account/register", name: "register" },
    { path: "/admin/login", name: "admin-login" },
    { path: "/admin", name: "admin" },
    { path: "/credits", name: "credits" },
  ];

  const overflowFindings: string[] = [];

  for (const r of routes) {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(r.path, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(100);

    for (const vp of WIDTHS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(60);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      if (metrics.scrollWidth > metrics.clientWidth + 1) {
        const culprits = await page.evaluate(() => {
          const cw = document.documentElement.clientWidth;
          const inScroll = (el: Element) => {
            let p = el.parentElement;
            while (p) {
              const ox = getComputedStyle(p).overflowX;
              if (ox === "auto" || ox === "scroll" || ox === "hidden") return true;
              p = p.parentElement;
            }
            return false;
          };
          return [...document.querySelectorAll("*")]
            .filter((el) => el.getBoundingClientRect().right > cw + 1 && !inScroll(el))
            .slice(0, 6)
            .map((el) => `${el.tagName}.${el.className?.toString().slice(0, 50)} right=${Math.round(el.getBoundingClientRect().right)}`);
        });
        overflowFindings.push(
          `${r.path} @ ${vp.width}x${vp.height}: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth} [${culprits.join("; ")}]`
        );
      }
      if (
        [390, 768, 1366, 1920].includes(vp.width) &&
        ["home", "categories", "search", "product", "offers"].includes(r.name)
      ) {
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `${r.name}-${vp.width}x${vp.height}.png`),
          fullPage: false,
        });
      }
    }
  }

  // Verify responsive grid column counts on home page
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const expectedCols: [number, number, number][] = [
    [390, 844, 2],
    [768, 1024, 3],
    [1024, 768, 4],
    [1440, 900, 5],
  ];
  for (const [w, h, expected] of expectedCols) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(100);
    const colCount = await page.evaluate(() => {
      const grid = document.querySelector(".dalton-grid");
      if (!grid) return 0;
      return getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length;
    });
    expect(colCount, `Expected ${expected} grid columns at ${w}px`).toBe(expected);
  }

  // Landscape rotation check on phone (844x390)
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/");
  await page.waitForTimeout(100);
  const landscape = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  if (landscape.scrollWidth > landscape.clientWidth + 1) {
    overflowFindings.push(
      `/ @ 844x390 landscape: scrollWidth=${landscape.scrollWidth} > clientWidth=${landscape.clientWidth}`
    );
  }

  // 200% zoom simulation (683 CSS px effective width on 1366px screen)
  await page.setViewportSize({ width: 683, height: 384 });
  await page.goto("/");
  await page.waitForTimeout(100);
  const zoom = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  if (zoom.scrollWidth > zoom.clientWidth + 1) {
    overflowFindings.push(
      `/ @ 683x384 (200% zoom): scrollWidth=${zoom.scrollWidth} > clientWidth=${zoom.clientWidth}`
    );
  }

  // Keyboard accessibility check: Categories mega menu open + Escape close
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await page.getByRole("button", { name: "Categories", exact: true }).click();
  await expect(page.getByRole("region", { name: /mega menu/i })).toBeVisible();
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "megamenu-1366x768.png"),
    fullPage: false,
  });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: /mega menu/i })).toBeHidden();

  // Capture Featured Picks / product cards at desktop and mobile
  await page.locator("#featured-heading").scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "cards-1366x768.png"),
    fullPage: false,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#featured-heading").scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "cards-390x844.png"),
    fullPage: false,
  });

  expect(overflowFindings, `Horizontal overflows:\n${overflowFindings.join("\n")}`).toEqual([]);
});
