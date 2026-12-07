import { test, expect } from "@playwright/test";

test("Desktop navbar search navigates with the submitted query", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  const search = page.getByPlaceholder("Search for Products, Brands and More");
  await expect(search).toBeVisible();
  await search.fill("wireless earbuds");
  await search.press("Enter");

  await expect(page).toHaveURL(/\/search\?q=wireless(?:%20|\+)earbuds/i);
});

test("Mobile search navigates with the submitted query", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const search = page.getByPlaceholder("Search products, brands and more");
  await expect(search).toBeVisible();
  await search.fill("wireless earbuds");
  await search.press("Enter");

  await expect(page).toHaveURL(/\/search\?q=wireless(?:%20|\+)earbuds/i);
});

test("Mobile navigation drawer opens, navigates and closes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await page.getByRole("button", { name: "Open navigation menu" }).click();

  const drawer = page.locator(".MuiDrawer-paper");
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Close navigation menu" })).toBeVisible();

  await drawer.getByText("Wishlist", { exact: true }).click();

  await expect(page).toHaveURL(/\/wishlist$/);
  await expect(drawer).not.toBeVisible();
});

test("Mobile bottom navigation exposes the primary customer destinations", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const bottomNavigation = page.locator(".MuiBottomNavigation-root");
  await expect(bottomNavigation).toBeVisible();

  const destinations = [
    { label: "Home", href: "/" },
    { label: "Categories", href: "/products" },
    { label: "Wishlist", href: "/wishlist" },
    { label: "Cart", href: "/cart" },
    { label: "Account", href: "/login" },
  ];

  for (const { label, href } of destinations) {
    const action = bottomNavigation.locator(
      `a.MuiBottomNavigationAction-root[href="${href}"]`,
    );
    await expect(action, `${label} bottom navigation destination`).toBeVisible();
  }
});

test("Category navigation renders category links", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const categoryNavigation = page.getByRole("navigation", { name: "Shop by category" });
  await expect(categoryNavigation).toBeVisible();

  const categoryLinks = categoryNavigation.locator("a.category-link");
  await expect(categoryLinks.first()).toBeVisible();
  expect(await categoryLinks.count()).toBeGreaterThan(0);
});
