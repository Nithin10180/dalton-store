import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "test-screenshots");

test("Dragonite-Pixel-48.gif logo keeps transparency, pixelated rendering, exact sizes/layout, and respects reduced motion", async ({
  page,
  request,
}) => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  // Verify the original 48x48 transparent GIF is served intact
  const gifRes = await request.get("/animations/dragonite-pixel-48.gif");
  expect(gifRes.ok()).toBe(true);
  expect(gifRes.headers()["content-type"]).toContain("image/gif");
  const buf = await gifRes.body();
  expect(buf.subarray(0, 6).toString("ascii")).toBe("GIF89a");
  expect(buf.readUInt16LE(6)).toBe(48);
  expect(buf.readUInt16LE(8)).toBe(48);
  expect(buf.length).toBe(24638);

  // Old 500x340 GIF should no longer exist in public/animations
  const oldRes = await request.get("/animations/dragonite.gif");
  expect(oldRes.ok()).toBe(false);

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");

  // No old bird/DALLY DOM remains
  await expect(
    page.locator("[data-dally-mode], .dally-mascot-wrap, .dally-svg")
  ).toHaveCount(0);

  const wrapper = page.locator("[data-dragonite-phase]");
  const stage = page.locator(".dragonite-stage");
  const homeLink = page.getByRole("link", { name: "DALTON home" });
  const wordmark = homeLink.getByText("DALTON", { exact: true });
  const searchBox = page.getByRole("combobox", { name: "Search all products" });

  await expect(wrapper).toHaveAttribute("data-dragonite-phase", "idle");
  await expect(stage.locator("img.dragonite-pixel-gif")).toHaveCount(0);

  const baseWordmark = await wordmark.boundingBox();
  const baseSearch = await searchBox.boundingBox();
  if (!baseWordmark || !baseSearch) throw new Error("Missing header geometry");

  // Exact icon dimensions across breakpoints:
  // Mobile 36px, Tablet 40px, Laptop 44px, Desktop 48px
  const expectedSizes: [number, number, number][] = [
    [390, 844, 36],
    [768, 1024, 40],
    [1024, 768, 44],
    [1366, 768, 48],
  ];
  for (const [w, h, px] of expectedSizes) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(100);
    const box = await stage.boundingBox();
    expect(Math.round(box?.width ?? 0), `stage width at ${w}px`).toBe(px);
    expect(Math.round(box?.height ?? 0), `stage height at ${w}px`).toBe(px);
  }

  // Hover immediately triggers sequence; verify pixelated rendering, transparency, and zero shift
  await homeLink.hover();
  await expect(wrapper).toHaveAttribute("data-dragonite-phase", "playing", {
    timeout: 2000,
  });
  const playWordmark = await wordmark.boundingBox();
  const playSearch = await searchBox.boundingBox();
  expect(Math.abs((playWordmark?.x ?? 0) - baseWordmark.x)).toBeLessThan(0.5);
  expect(Math.abs((playSearch?.x ?? 0) - baseSearch.x)).toBeLessThan(0.5);

  const gifMeta = await stage
    .locator("img.dragonite-pixel-gif")
    .evaluate((el) => {
      const img = el as HTMLImageElement;
      const cs = getComputedStyle(img);
      return {
        complete: img.complete,
        natW: img.naturalWidth,
        natH: img.naturalHeight,
        imageRendering: cs.imageRendering,
        bg: cs.backgroundColor,
      };
    });
  expect(gifMeta.complete).toBe(true);
  expect(gifMeta.natW).toBe(48);
  expect(gifMeta.natH).toBe(48);
  expect(gifMeta.imageRendering).toContain("pixelated");
  expect(gifMeta.bg).toBe("rgba(0, 0, 0, 0)");

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "dragonite-pixel-1366x768.png"),
    clip: { x: 0, y: 0, width: 620, height: 140 },
  });

  // Full 2.58s cycle completes and returns cleanly to idle (GIF unmounted)
  await expect(wrapper).toHaveAttribute("data-dragonite-phase", "idle", {
    timeout: 4500,
  });
  await expect(stage.locator("img.dragonite-pixel-gif")).toHaveCount(0);

  // Mobile hover check (move pointer off first so pointerenter fires cleanly)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.mouse.move(260, 420);
  await homeLink.hover();
  await expect(wrapper).toHaveAttribute("data-dragonite-phase", "playing", {
    timeout: 2000,
  });
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "dragonite-pixel-390x844.png"),
    clip: { x: 0, y: 0, width: 390, height: 130 },
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  ).toBe(true);

  // Clicking logo still navigates home
  await page.goto("/categories");
  await homeLink.click();
  await expect(page).toHaveURL(/\/$/);

  // Reduced motion keeps static D logo and never mounts GIF
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForTimeout(250);
  await expect(wrapper).toHaveAttribute("data-dragonite-phase", "static");
  await expect(stage.locator("img.dragonite-pixel-gif")).toHaveCount(0);
});
