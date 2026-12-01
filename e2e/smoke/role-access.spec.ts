import { test, expect } from "@playwright/test";

test.describe("Seller portal access", () => {
  test("seller login page renders the seller sign-in form", async ({ page }) => {
    const response = await page.goto("/seller/login");

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: "Welcome back, Seller" }),
    ).toBeVisible();
    await expect(page.getByLabel("Email or Mobile Number")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Password" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Create seller account" }),
    ).toHaveAttribute("href", "/seller/signup");
  });

  test("guest is redirected from a protected seller route to seller login", async ({
    page,
  }) => {
    await page.goto("/seller/orders");
    await page.waitForURL(/\/seller\/login\?reason=login-required/);

    const url = new URL(page.url());
    expect(url.searchParams.get("return")).toBe("/seller/orders");
    await expect(
      page.getByRole("heading", { name: "Welcome back, Seller" }),
    ).toBeVisible();
  });
});

test.describe("Admin portal access", () => {
  test("admin login page renders the restricted admin sign-in form", async ({
    page,
  }) => {
    const response = await page.goto("/admin/login");

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: "Admin sign in" }),
    ).toBeVisible();
    await expect(page.getByText("Restricted HavLook administration")).toBeVisible();
    await expect(page.getByLabel("Email or Mobile Number")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Password" })).toBeVisible();
    await expect(page.getByText("Authorized administrators only.")).toBeVisible();
  });

  test("guest is redirected from a protected admin route to admin login", async ({
    page,
  }) => {
    await page.goto("/admin/orders");
    await page.waitForURL(/\/admin\/login\?reason=login-required/);

    const url = new URL(page.url());
    expect(url.searchParams.get("return")).toBe("/admin/orders");
    await expect(
      page.getByRole("heading", { name: "Admin sign in" }),
    ).toBeVisible();
  });
});

test("seller and admin sign-in pages remain usable on mobile widths", async ({
  page,
}) => {
  for (const path of ["/seller/login", "/admin/login"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.locator("form")).toBeVisible();

    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));

    expect(dimensions.document, `Document overflow on ${path}: ${JSON.stringify(dimensions)}`)
      .toBeLessThanOrEqual(391);
    expect(dimensions.body, `Body overflow on ${path}: ${JSON.stringify(dimensions)}`)
      .toBeLessThanOrEqual(391);
  }
});
