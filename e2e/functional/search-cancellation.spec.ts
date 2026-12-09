import { test, expect } from "@playwright/test";

test("a newer search aborts stale product enrichment and keeps the newer results", async ({ page }) => {
  let firstDetailStartedResolve!: () => void;
  let firstDetailAbortedResolve!: (errorText: string) => void;

  const firstDetailStarted = new Promise<void>((resolve) => {
    firstDetailStartedResolve = resolve;
  });

  const firstDetailAborted = new Promise<string>((resolve) => {
    firstDetailAbortedResolve = resolve;
  });

  const firstDetailUrl = /\/api\/v1\/products\/101\/details(?:\?|$)/;

  page.on("requestfailed", (request) => {
    if (firstDetailUrl.test(request.url())) {
      firstDetailAbortedResolve(
        request.failure()?.errorText ?? "unknown request failure",
      );
    }
  });

  await page.route("**/api/v1/products/search?keyword=*", async (route) => {
    const url = new URL(route.request().url());
    const keyword = url.searchParams.get("keyword");

    const product =
      keyword === "first-term"
        ? {
            id: 101,
            name: "First-Term Stale Product",
            slug: "first-query-stale-product",
            description: "First query summary",
            status: "ACTIVE",
          }
        : {
            id: 202,
            name: "Second-Term Current Product",
            slug: "second-query-current-product",
            description: "Second query summary",
            status: "ACTIVE",
          };

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Products retrieved",
        data: [product],
      }),
    });
  });

  await page.route("**/api/v1/products/*/details", async (route) => {
    const url = new URL(route.request().url());

    if (url.pathname.endsWith("/101/details")) {
      firstDetailStartedResolve();

      // Keep the first query's enrichment pending while the user starts
      // another search. Its browser request should be aborted by the store.
      await new Promise((resolve) => setTimeout(resolve, 10000));

      try {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Product details retrieved",
            data: {
              id: 101,
              name: "First-Term Stale Product",
              slug: "first-query-stale-product",
              variants: [
                {
                  id: 1011,
                  sku: "FIRST-101",
                  available: true,
                  price: {
                    mrp: 1500,
                    sellingPrice: 1200,
                  },
                  attributes: [],
                },
              ],
              images: [],
            },
          }),
        });
      } catch {
        // Expected if the browser has already aborted this request.
      }

      return;
    }

    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        success: false,
        message: "Detail fixture intentionally unavailable",
        data: null,
      }),
    });
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/search?q=first-term");

  await firstDetailStarted;

  // Search summaries must be visible while the product detail request is
  // intentionally held open. This fails if the page waits for enrichment.
  await expect(
    page.getByText("First-Term Stale Product", { exact: true }),
  ).toBeVisible({ timeout: 2000 });

  const search = page.getByPlaceholder(
    "Search for Products, Brands and More",
  );

  await expect(search).toBeVisible();
  await search.fill("second-term");
  await search.press("Enter");

  await expect(page).toHaveURL(/\/search\?q=second-term/i);

  const abortError = await Promise.race([
    firstDetailAborted,
    new Promise<string>((_, reject) =>
      setTimeout(
        () => reject(new Error("First detail request was not aborted")),
        10000,
      ),
    ),
  ]);

  expect(abortError).toMatch(/ABORT|abort|cancel/i);

  await expect(
    page.getByText("Second-Term Current Product", { exact: true }),
  ).toBeVisible();

  await expect(
    page.getByText("First-Term Stale Product", { exact: true }),
  ).toHaveCount(0);
});
