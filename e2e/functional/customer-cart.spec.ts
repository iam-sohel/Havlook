import { test, expect, type Page } from "@playwright/test";

const customerEmail = process.env.E2E_CUSTOMER_EMAIL;
const customerPassword = process.env.E2E_CUSTOMER_PASSWORD;

async function signInCustomerAndOpenCart(page: Page) {
  await page.goto(`/login?return=${encodeURIComponent("/cart")}`);

  await page.getByRole("textbox", { name: "Email" }).fill(customerEmail!);
  await page.getByRole("textbox", { name: "Password" }).fill(customerPassword!);

  const cartResponsePromise = page.waitForResponse((response) => {
    if (response.request().method() !== "GET") return false;

    try {
      return new URL(response.url()).pathname === "/api/v1/cart";
    } catch {
      return false;
    }
  });

  await page.getByRole("button", { name: "Sign In" }).click();
  await page.waitForURL((url) => url.pathname === "/cart", {
    timeout: 20000,
  });

  return cartResponsePromise;
}

async function expectRenderedCartState(page: Page) {
  const populatedCart = page.getByRole("heading", {
    name: "Shopping Cart",
    exact: true,
  });
  const emptyCart = page.getByRole("heading", {
    name: "Your cart is empty",
    exact: true,
  });

  await expect
    .poll(async () => ({
      populated: await populatedCart.isVisible().catch(() => false),
      empty: await emptyCart.isVisible().catch(() => false),
    }))
    .toMatchObject({ populated: expect.any(Boolean), empty: expect.any(Boolean) });

  const hasItems = await populatedCart.isVisible();

  if (hasItems) {
    await expect(page.getByText("Order Summary", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Proceed to Checkout" }),
    ).toHaveAttribute("href", "/checkout");
  } else {
    await expect(emptyCart).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Continue Shopping" }),
    ).toHaveAttribute("href", "/products");
  }

  return hasItems;
}

test.describe("Customer cart read-only workflows", () => {
  test("guest sees the empty-cart state and can continue shopping", async ({ page }) => {
    const response = await page.goto("/cart");

    expect(response, "Cart route returned no document response").not.toBeNull();
    expect(response!.status()).toBe(200);

    await expect(
      page.getByRole("heading", { name: "Your cart is empty", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Continue Shopping" }),
    ).toHaveAttribute("href", "/products");
  });

  test.skip(
    !customerEmail || !customerPassword,
    "Set E2E_CUSTOMER_EMAIL and E2E_CUSTOMER_PASSWORD locally to run authenticated customer cart tests.",
  );

  test("customer cart loads from the backend and retains the same state after reload", async ({ page }) => {
    const initialResponse = await signInCustomerAndOpenCart(page);
    expect(initialResponse.status(), "GET /api/v1/cart status").toBe(200);

    const initialHasItems = await expectRenderedCartState(page);

    const refreshedCartResponsePromise = page.waitForResponse((response) => {
      if (response.request().method() !== "GET") return false;

      try {
        return new URL(response.url()).pathname === "/api/v1/cart";
      } catch {
        return false;
      }
    });

    await page.reload();
    const refreshedResponse = await refreshedCartResponsePromise;
    expect(refreshedResponse.status(), "GET /api/v1/cart after reload").toBe(200);

    const refreshedHasItems = await expectRenderedCartState(page);
    expect(refreshedHasItems, "Cart empty/non-empty state should persist after reload")
      .toBe(initialHasItems);
  });
});
