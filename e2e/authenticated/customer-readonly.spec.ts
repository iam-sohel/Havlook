import { test, expect, type Page } from "@playwright/test";

const customerEmail = process.env.E2E_CUSTOMER_EMAIL;
const customerPassword = process.env.E2E_CUSTOMER_PASSWORD;

async function signInCustomer(page: Page, returnPath: string) {
  await page.goto(`/login?return=${encodeURIComponent(returnPath)}`);
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(customerEmail!);
  await page.getByRole("textbox", { name: "Password" }).fill(customerPassword!);

  const loginResponsePromise = page.waitForResponse((response) => {
    if (response.request().method() !== "POST") return false;
    try {
      return new URL(response.url()).pathname === "/api/v1/auth/customer/login";
    } catch {
      return false;
    }
  });

  await page.getByRole("button", { name: "Sign In" }).click();
  const loginResponse = await loginResponsePromise;
  expect(loginResponse.status()).toBe(200);

  await page.waitForURL((url) => url.pathname === returnPath, {
    timeout: 20000,
  });
}

async function waitForGet(page: Page, pathname: RegExp, action: () => Promise<unknown>) {
  const responsePromise = page.waitForResponse((response) => {
    if (response.request().method() !== "GET") return false;
    try {
      return pathname.test(new URL(response.url()).pathname);
    } catch {
      return false;
    }
  });
  await action();
  return responsePromise;
}

test.describe("Authenticated customer read-only workflows", () => {
  test.skip(
    !customerEmail || !customerPassword,
    "Set E2E_CUSTOMER_EMAIL and E2E_CUSTOMER_PASSWORD locally to run customer E2E tests.",
  );

  test("customer can sign in and load the protected cart", async ({ page }) => {
    await signInCustomer(page, "/cart");

    // This phase is read-only: observe cart mutations from before navigation.
    const mutationRequests: string[] = [];
    page.on("request", (request) => {
      const method = request.method();
      let pathname = "";
      try {
        pathname = new URL(request.url()).pathname;
      } catch {
        return;
      }
      if (
        /^\/(api\/v1\/cart)(\/items(?:\/\d+)?)?$/.test(pathname) &&
        ["POST", "PUT", "PATCH", "DELETE"].includes(method)
      ) {
        mutationRequests.push(`${method} ${pathname}`);
      }
    });

    const cartResponse = await waitForGet(
      page,
      /^\/api\/v1\/cart$/,
      () => page.goto("/cart"),
    );
    expect(cartResponse.status()).toBe(200);

    const cartHeading = page.getByRole("heading", {
      name: /Shopping Cart|Your cart is empty/,
      level: 1,
    });
    await expect(cartHeading).toBeVisible();
    expect(mutationRequests).toEqual([]);
  });


  test("customer profile loads from the read-only profile endpoint", async ({ page }) => {
    await signInCustomer(page, "/account");

    const profileResponse = await waitForGet(
      page,
      /^\/api\/v1\/users\/me$/,
      () => page.goto("/account"),
    );
    expect(profileResponse.status()).toBe(200);

    await expect(page.getByRole("heading", { name: "My Account" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit personal details" })).toBeVisible();
  });


  test("customer logout from account returns to the homepage", async ({ page }) => {
    await signInCustomer(page, "/account");

    await page.getByRole("button", { name: "Sign out of HavLook" }).click();
    await page.waitForURL((url) => url.pathname === "/", { timeout: 15000 });

    expect(new URL(page.url()).search).toBe("");
    await expect(page.getByRole("heading", { name: /welcome|shop/i }).first()).toBeVisible();
  });

  test("customer address book loads without changing saved addresses", async ({ page }) => {
    await signInCustomer(page, "/account/addresses");

    const mutationRequests: string[] = [];
    page.on("request", (request) => {
      const method = request.method();
      if (!["POST", "PUT", "PATCH", "DELETE"].includes(method)) return;
      try {
        const pathname = new URL(request.url()).pathname;
        if (pathname.startsWith("/api/v1/addresses")) {
          mutationRequests.push(`${method} ${pathname}`);
        }
      } catch {
        // Ignore non-URL requests.
      }
    });

    const addressesResponse = await waitForGet(
      page,
      /^\/api\/v1\/addresses$/,
      () => page.goto("/account/addresses"),
    );
    expect(addressesResponse.status()).toBe(200);

    await expect(page.getByRole("heading", { name: "My Addresses" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Add New Address" })).toBeVisible();
    await expect
      .poll(async () =>
        (await page.getByText("No addresses saved yet").isVisible().catch(() => false)) ||
        (await page.getByRole("button", { name: "Edit address" }).first().isVisible().catch(() => false)),
      )
      .toBe(true);
    expect(mutationRequests).toEqual([]);
  });

  test("customer can open a real catalogue product details page", async ({ page }) => {
    await signInCustomer(page, "/products");
    await page.goto("/products");

    await expect(page.locator('a[href^="/products/"]').first()).toBeVisible({
      timeout: 20000,
    });
    const href = await page.locator('a[href^="/products/"]').evaluateAll((anchors) =>
      anchors
        .map((anchor) => anchor.getAttribute("href"))
        .find((value) => value && /^\/products\/[^/]+$/.test(value)),
    );
    expect(href, "Catalogue should expose at least one product detail link").toBeTruthy();

    const response = await page.goto(href!);
    expect(response, "Product details route returned no document response").not.toBeNull();
    expect(response!.status()).toBe(200);

    const productTitle = page.getByRole("heading", { level: 1 });
    await expect(productTitle).toBeVisible();
    await expect(productTitle).not.toHaveText("");
  });

  test("customer order history loads from the read-only customer endpoint", async ({ page }) => {
    await signInCustomer(page, "/account/orders");

    const ordersResponse = await waitForGet(
      page,
      /^\/api\/v1\/orders\/my$/,
      () => page.goto("/account/orders"),
    );
    expect(ordersResponse.status()).toBe(200);

    await expect(
      page.getByRole("heading", { name: "My Orders" }),
    ).toBeVisible();
    await expect(
      page.getByText(/No orders yet|Track your recent orders/i).first(),
    ).toBeVisible();
  });
});
