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

    // This phase is read-only: no cart item mutation requests are permitted.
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

    expect(mutationRequests).toEqual([]);
  });

  test("customer order history loads from the read-only customer endpoint", async ({ page }) => {
    await signInCustomer(page, "/account/orders");

    const ordersResponse = await waitForGet(
      page,
      /^\/api\/orders\/my$/,
      () => page.goto("/account/orders"),
    );
    expect(ordersResponse.status()).toBe(200);

    await expect(
      page.getByRole("heading", { name: "My Orders", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByText(/No orders yet|Track your recent orders/i).first(),
    ).toBeVisible();
  });
});
