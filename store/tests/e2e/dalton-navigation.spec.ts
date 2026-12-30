import { test, expect, type Page } from "@playwright/test";

async function home(page: Page) {
  await page.goto("/");
  await page
    .locator("#department-links [data-clipped]")
    .first()
    .waitFor({ state: "attached" });
}

test("every campaign image opens the active product and rotation pauses cleanly", async ({
  page,
}) => {
  test.setTimeout(90000);
  const banner = page.getByRole("region", { name: "Featured campaign" });
  const slides = [
    "studio-one-wireless-headphones",
    "sprint-red-running-shoes",
    "pearl-slim-keyboard",
    "arc-wireless-gamepad",
    "airbook-14-laptop",
    "snap-instant-camera",
    "match-day-football",
    "loft-pendant-light",
  ];
  await home(page);
  for (const [step, slug] of slides.entries()) {
    await expect(banner).toContainText(
      `${String(step + 1).padStart(2, "0")} / 08`
    );
    await expect(banner.getByRole("link", { name: "Shop now" })).toHaveAttribute(
      "href",
      "/product/" + slug
    );
    if (step < slides.length - 1) {
      await banner.getByLabel("Next campaign").click();
    }
  }
  await banner.locator("img").click();
  await expect(page).toHaveURL(/\/product\/loft-pendant-light$/);
  await expect(page.locator("main h1")).toBeVisible();

  await home(page);
  await banner.getByLabel("Previous campaign").click();
  await expect(banner.locator("h1")).toContainText("Set the");
  const box = await banner.locator("h1").boundingBox();
  if (!box) throw new Error("Missing campaign headline");
  await page.mouse.click(box.x + 8, box.y + 8);
  await expect(page).toHaveURL(/product\/loft-pendant-light$/);

  await home(page);
  const pauseBtn = banner.getByRole("button", { name: "Pause banner rotation" });
  if (await pauseBtn.count()) {
    await pauseBtn.click();
    await expect(
      banner.getByRole("button", { name: "Resume banner rotation" })
    ).toBeVisible();
  }
  await banner.getByRole("link", { name: "View coupons" }).click();
  await expect(page).toHaveURL(/\/offers$/);
});

test("rail pages through all links without losing the directory on resize", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await home(page);
  const rail = page.locator("#department-links");
  const prev = page.getByRole("button", { name: "Previous categories" });
  const next = page.getByRole("button", { name: "Next categories" });
  for (const width of [1283, 1440, 1920, 1024, 768, 430, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await expect(prev).toBeDisabled();
    const seen = new Set<string>();
    for (let step = 0; step <= 24; step++) {
      await page.evaluate(
        () =>
          new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done()))
          )
      );
      const labels = await rail
        .locator('a[data-clipped="false"]')
        .allTextContents();
      for (const label of labels) seen.add(label.trim());
      if (
        await rail.evaluate(
          (e) => e.scrollLeft + e.clientWidth >= e.scrollWidth - 1
        )
      ) {
        break;
      }
      await next.click({ timeout: 3000 });
    }
    expect(seen.size, "department links and shortcuts at " + width).toBe(24);
    await expect(next).toBeDisabled();
    await expect(
      page.getByRole("link", { name: "See all categories" })
    ).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    ).toBe(true);
    for (let i = 0; i < 24; i++) {
      if (await rail.evaluate((e) => e.scrollLeft <= 1)) break;
      await prev.click({ timeout: 3000 });
    }
    await expect(prev).toBeDisabled();
  }
  await rail.locator("a").first().focus();
  await page.keyboard.press("End");
  await expect(rail.locator("a").last()).toBeFocused();
  await page.keyboard.press("Home");
  await expect(rail.locator("a").first()).toBeFocused();
});

test("category directory, menu, empty state and subcategory results", async ({
  page,
}) => {
  await home(page);
  const menu = page.getByRole("navigation", { name: "Departments" });
  await menu.getByRole("button", { name: "Categories", exact: true }).click();
  await page.locator("#dalton-mega-menu").getByText("All categories (21)").click();
  await expect(page).toHaveURL(/\/categories$/);
  await expect(page.locator("main article")).toHaveCount(21);
  await expect(page.locator("main")).toContainText("290 subcategories");
  const cards = page.locator("main article");
  for (const card of await cards.all()) {
    const button = card.getByRole("button", { name: /^Show all/ });
    if (await button.count()) await button.click();
  }
  await expect(cards.locator("li a")).toHaveCount(290);
  const search = page.getByRole("textbox", { name: "Search categories" });
  await search.fill("zzzzzz");
  await expect(page.getByText("Clear filter", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear filter" }).click();
  await search.fill("t shirt");
  await cards
    .filter({ hasText: "Fashion" })
    .getByRole("link", { name: /^T-shirts/ })
    .click();
  await expect(page).toHaveURL(/\/category\/fashion\/t-shirts$/);
  await expect(page.locator("main")).toContainText("11 results");
  await page.setViewportSize({ width: 390, height: 844 });
  await menu.getByRole("button", { name: "Categories", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "All categories & subcategories" })
    .click();
  await expect(page.locator("main article")).toHaveCount(21);
  await page.locator("main").getByText("Shop all 1,050 products").click();
  await expect(page).toHaveURL(/\/search$/);
});

test("offers use the current cart, reject ineligible offers and remove discounts", async ({
  page,
}) => {
  await home(page);
  await page.locator('a[href="/offers#coupon-DALTON10"]').click();
  const offer = page.locator("#coupon-DALTON10");
  await expect(offer).toContainText("₹999");
  await expect(offer.getByRole("button")).toHaveCount(0);
  await home(page);
  await page.getByRole("link", { name: "Shop now", exact: true }).first().click();
  await page.getByRole("button", { name: "Add to cart", exact: true }).first().click();
  await page.getByRole("link", { name: "DALTON home" }).click();
  await page.locator('a[href="/offers#coupon-DALTON10"]').click();
  await offer.getByRole("button", { name: "Apply DALTON10" }).click();
  await expect(offer).toContainText("₹1,799.10");
  await expect(page.locator("#coupon-WORK500").getByRole("button")).toHaveCount(0);
  await offer.getByText(/View cart/).click();
  await expect(page.locator("main")).toContainText("DALTON10 applied");
  await page.goBack();
  await offer.getByRole("button", { name: "Remove DALTON10" }).click();
  await expect(offer.getByRole("button", { name: "Apply DALTON10" })).toBeVisible();
});

test("quick view modal opens and closes cleanly from product cards", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await home(page);
  const qvButton = page.locator('button[aria-label^="Quick view "]').first();
  await expect(qvButton).toBeVisible();
  await qvButton.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("link", { name: /Full details/i })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
