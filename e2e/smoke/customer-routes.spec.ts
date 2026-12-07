import { test, expect } from "@playwright/test";

const customerRoutes = [
  { name: "Homepage", path: "/" },
  { name: "Products", path: "/products" },
  { name: "Login", path: "/login" },
  { name: "Search", path: "/search?q=havlook" },
  { name: "Cart", path: "/cart" },
  { name: "Wishlist", path: "/wishlist" },
];

for (const route of customerRoutes) {
  test(`${route.name} route loads successfully`, async ({ page }) => {
    const response = await page.goto(route.path);

    expect(response, `${route.path} returned no document response`)
      .not.toBeNull();

    expect(response!.status(), `${route.path} HTTP status`)
      .toBe(200);

    await expect(page.locator("body")).toBeVisible();
  });
}

test("Homepage has correct document title", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/HavLook/i);
});

test("Homepage has no uncaught browser exceptions", async ({ page }) => {
  const errors: string[] = [];

  page.on("pageerror", (error) => {
    errors.push(error.message);
  });

  await page.goto("/");
  await page.waitForLoadState("networkidle");

  expect(errors).toEqual([]);
});

test("Customer homepage has no horizontal overflow", async ({ page }) => {
  const widths = [360, 375, 390, 440, 768, 1024, 1440];

  // Load the homepage once. Re-navigating at every viewport adds network and
  // image-loading time without improving the layout measurement.
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("body")).toBeVisible();

  for (const width of widths) {
    await page.setViewportSize({
      width,
      height: 900,
    });

    // Allow the browser to apply the responsive layout before measuring.
    await page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    );

    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));

    expect(
      dimensions.document,
      `Document overflow at ${width}px: ${JSON.stringify(dimensions)}`
    ).toBeLessThanOrEqual(width + 1);

    expect(
      dimensions.body,
      `Body overflow at ${width}px: ${JSON.stringify(dimensions)}`
    ).toBeLessThanOrEqual(width + 1);
  }
});


test("Customer can open a real catalogue product details page without signing in", async ({ page }) => {
  const mutationRequests: string[] = [];

  page.on("request", (request) => {
    const method = request.method();

    if (!["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      return;
    }

    try {
      const pathname = new URL(request.url()).pathname;

      if (/^\/api\/v1\/(cart|wishlist|orders)(\/|$)/.test(pathname)) {
        mutationRequests.push(`${method} ${pathname}`);
      }
    } catch {
      // Ignore non-URL requests.
    }
  });

  await page.goto("/products");

  const productLinks = page.locator('a[href^="/products/"]');

  await expect(productLinks.first()).toBeVisible({
    timeout: 20000,
  });

  const href = await productLinks.evaluateAll((anchors) =>
    anchors
      .map((anchor) => anchor.getAttribute("href"))
      .find((value) => value && /^\/products\/[^/?#]+$/.test(value)),
  );

  expect(
    href,
    "The real catalogue should expose a product details link",
  ).toBeTruthy();

  const response = await page.goto(href!);

  expect(response, "Product details returned no document response").not.toBeNull();
  expect(response!.status()).toBe(200);

  const heading = page.getByRole("heading", { level: 1 }).first();

  await expect(heading).toBeVisible();
  await expect(heading).not.toHaveText("");

  expect(
    mutationRequests,
    "The read-only product journey must not mutate customer data",
  ).toEqual([]);
});


test("Product details quantity controls work without mutating the cart", async ({ page }) => {
  const mutationRequests: string[] = [];

  page.on("request", (request) => {
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) {
      return;
    }

    try {
      const pathname = new URL(request.url()).pathname;

      if (/^\/api\/v1\/(cart|wishlist|orders)(\/|$)/.test(pathname)) {
        mutationRequests.push(`${request.method()} ${pathname}`);
      }
    } catch {
      // Ignore non-URL requests.
    }
  });

  await page.goto("/products");

  const productLinks = page.locator('a[href^="/products/"]');
  await expect(productLinks.first()).toBeVisible({ timeout: 20000 });

  const href = await productLinks.evaluateAll((anchors) =>
    anchors
      .map((anchor) => anchor.getAttribute("href"))
      .find((value) => value && /^\/products\/[^/?#]+$/.test(value)),
  );

  expect(href).toBeTruthy();

  const response = await page.goto(href!);
  expect(response).not.toBeNull();
  expect(response!.status()).toBe(200);

  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await expect(
    page.getByRole("button", { name: "Add to cart", exact: true }).first(),
  ).toBeVisible();

  await expect(
    page.getByRole("button", { name: "Buy now", exact: true }),
  ).toBeVisible();

  const quantity = page.getByRole("spinbutton", {
    name: "Quantity value",
  });
  await expect(quantity).toHaveValue("1");

  const increase = page.getByRole("button", {
    name: "Increase quantity",
  });

  if (await increase.isEnabled()) {
    await increase.click();
    await expect(quantity).toHaveValue("2");

    await page.getByRole("button", {
      name: "Decrease quantity",
    }).click();

    await expect(quantity).toHaveValue("1");
  } else {
    // Inventory may limit the product to one or fewer selectable units.
    await expect(increase).toBeDisabled();
  }

  expect(
    mutationRequests,
    "Quantity interaction must not mutate cart, wishlist or orders",
  ).toEqual([]);
});
