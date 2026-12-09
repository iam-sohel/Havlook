import { test, expect } from "@playwright/test";

const viewports = [
  { name: "mobile-375", width: 375, height: 812 },
  { name: "mobile-430", width: 430, height: 932 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "regression-800", width: 800, height: 900 },
  { name: "desktop-1024", width: 1024, height: 768 },
  { name: "desktop-1440", width: 1440, height: 900 },
];

test("Homepage responsive layout stays within viewport and captures visual evidence", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const response = await page.goto("/", { waitUntil: "domcontentloaded" });

  expect(response, "Homepage returned no document response").not.toBeNull();
  expect(response!.status()).toBe(200);

  const hero = page.getByRole("region", { name: "Featured offer" });
  await expect(hero).toBeVisible();
  await expect(hero.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(hero.getByRole("link", { name: /shop now/i })).toBeVisible();

  // Wait for server-rendered homepage catalogue sections to appear.
  await expect(page.locator('ul[aria-label="Products"]').first()).toBeVisible({
    timeout: 20000,
  });

  for (const viewport of viewports) {
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    });

    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );

    const layout = await page.evaluate(() => {
      const heroElement = document.querySelector(
        'section[aria-label="Featured offer"]',
      );
      const heading = heroElement?.querySelector("h1");
      const heroImage = heroElement?.querySelector("img");
      const carousels = Array.from(
        document.querySelectorAll<HTMLUListElement>('ul[aria-label="Products"]'),
      );

      const rect = (element: Element | null | undefined) => {
        if (!element) return null;
        const box = element.getBoundingClientRect();
        return {
          left: box.left,
          right: box.right,
          top: box.top,
          bottom: box.bottom,
          width: box.width,
          height: box.height,
        };
      };

      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        hero: rect(heroElement),
        heading: rect(heading),
        heroImage: rect(heroImage),
        carousels: carousels.map((carousel) => ({
          width: carousel.getBoundingClientRect().width,
          right: carousel.getBoundingClientRect().right,
          cards: Array.from(carousel.children).map((card) => ({
            width: card.getBoundingClientRect().width,
            right: card.getBoundingClientRect().right,
          })),
        })),
      };
    });

    expect(
      layout.documentWidth,
      `Document horizontal overflow at ${viewport.width}px: ${JSON.stringify(layout)}`,
    ).toBeLessThanOrEqual(viewport.width + 1);

    expect(
      layout.bodyWidth,
      `Body horizontal overflow at ${viewport.width}px: ${JSON.stringify(layout)}`,
    ).toBeLessThanOrEqual(viewport.width + 1);

    expect(layout.hero, "Featured offer section should exist").not.toBeNull();
    expect(layout.heading, "Hero heading should have measurable dimensions").not.toBeNull();
    expect(layout.heroImage, "Hero image should have measurable dimensions").not.toBeNull();

    expect(layout.hero!.left).toBeGreaterThanOrEqual(-1);
    expect(layout.hero!.right).toBeLessThanOrEqual(viewport.width + 1);
    expect(layout.heading!.width).toBeGreaterThan(0);
    expect(layout.heroImage!.width).toBeGreaterThan(0);

    expect(
      layout.carousels.length,
      "At least one product carousel should be rendered",
    ).toBeGreaterThan(0);

    for (const [carouselIndex, carousel] of layout.carousels.entries()) {
      expect(
        carousel.width,
        `Carousel ${carouselIndex + 1} should fit its viewport container at ${viewport.width}px`,
      ).toBeLessThanOrEqual(viewport.width + 1);

      if (carousel.cards.length > 1) {
        const cardWidths = carousel.cards.map((card) => card.width);
        const widthSpread = Math.max(...cardWidths) - Math.min(...cardWidths);

        expect(
          widthSpread,
          `Product cards in carousel ${carouselIndex + 1} have inconsistent widths at ${viewport.width}px: ${JSON.stringify(cardWidths)}`,
        ).toBeLessThanOrEqual(2);
      }
    }

    await page.screenshot({
      path: testInfo.outputPath(`homepage-${viewport.name}.png`),
      fullPage: true,
      animations: "disabled",
    });
  }
});

test("Hero product is not repeated in homepage product carousels", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const hero = page.getByRole("region", { name: "Featured offer" });
  await expect(hero).toBeVisible();
  const heroProductHref = await hero
    .getByRole("link", { name: /shop now/i })
    .getAttribute("href");

  expect(heroProductHref).toMatch(/^\/products\/[^/?#]+$/);

  await expect(page.locator('ul[aria-label="Products"]').first()).toBeVisible({
    timeout: 20000,
  });

  const carouselHrefs = await page
    .locator('ul[aria-label="Products"] li a[href^="/products/"]')
    .evaluateAll((links) =>
      links
        .map((link) => link.getAttribute("href"))
        .filter((href): href is string => Boolean(href)),
    );

  expect(
    carouselHrefs,
    "The featured hero product must not appear in product carousels",
  ).not.toContain(heroProductHref);
});
