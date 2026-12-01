import { test, expect, type Page } from "@playwright/test";

const sellerEmail = process.env.E2E_SELLER_EMAIL;
const sellerPassword = process.env.E2E_SELLER_PASSWORD;
const adminEmail = process.env.E2E_ADMIN_EMAIL;
const adminPassword = process.env.E2E_ADMIN_PASSWORD;

async function signIn(
  page: Page,
  options: {
    loginPath: string;
    identifier: string;
    password: string;
    landingPath: string;
    heading: string;
  },
) {
  await page.goto(options.loginPath);
  await page.getByLabel("Email or Mobile Number").fill(options.identifier);
  await page.getByRole("textbox", { name: "Password" }).fill(options.password);
  await page.getByRole("button", { name: "Sign In" }).click();

  await page.waitForURL((url) => url.pathname === options.landingPath, {
    timeout: 20000,
  });
  await expect(
    page.getByRole("heading", { name: options.heading }),
  ).toBeVisible();
}

test.describe("Authenticated seller workflows", () => {
  test.skip(
    !sellerEmail || !sellerPassword,
    "Set E2E_SELLER_EMAIL and E2E_SELLER_PASSWORD locally to run authenticated seller tests.",
  );

  test("seller can sign in and load the protected dashboard", async ({ page }) => {
    await signIn(page, {
      loginPath: "/seller/login",
      identifier: sellerEmail!,
      password: sellerPassword!,
      landingPath: "/seller",
      heading: "Seller Dashboard",
    });

    await expect(
      page.getByRole("navigation", { name: "Seller navigation" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Products", exact: true }),
    ).toHaveAttribute("href", "/seller/products");
    await expect(
      page.getByRole("link", { name: "Orders", exact: true }),
    ).toHaveAttribute("href", "/seller/orders");
  });

  test("seller can navigate to the protected orders page", async ({ page }) => {
    await signIn(page, {
      loginPath: "/seller/login",
      identifier: sellerEmail!,
      password: sellerPassword!,
      landingPath: "/seller",
      heading: "Seller Dashboard",
    });

    await page.getByRole("link", { name: "Orders", exact: true }).click();
    await page.waitForURL("**/seller/orders");
    await expect(
      page.getByRole("heading", { name: "Orders" }),
    ).toBeVisible();
  });
});

test.describe("Authenticated admin workflows", () => {
  test.skip(
    !adminEmail || !adminPassword,
    "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD locally to run authenticated admin tests.",
  );

  test("admin can sign in and load the protected console", async ({ page }) => {
    await signIn(page, {
      loginPath: "/admin/login",
      identifier: adminEmail!,
      password: adminPassword!,
      landingPath: "/admin",
      heading: "Admin Console",
    });

    await expect(
      page.getByRole("navigation", { name: "Admin navigation" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Sellers", exact: true }),
    ).toHaveAttribute("href", "/admin/sellers");
    await expect(
      page.getByRole("link", { name: "Orders", exact: true }),
    ).toHaveAttribute("href", "/admin/orders");
  });

  test("admin can navigate to the protected orders page", async ({ page }) => {
    await signIn(page, {
      loginPath: "/admin/login",
      identifier: adminEmail!,
      password: adminPassword!,
      landingPath: "/admin",
      heading: "Admin Console",
    });

    await page.getByRole("link", { name: "Orders", exact: true }).click();
    await page.waitForURL("**/admin/orders");
    await expect(
      page.getByRole("heading", { name: "Orders" }),
    ).toBeVisible();
  });
});
