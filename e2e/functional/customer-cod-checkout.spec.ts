import { test, expect, type Page } from "@playwright/test";

const customerEmail = process.env.E2E_CUSTOMER_EMAIL;
const customerPassword = process.env.E2E_CUSTOMER_PASSWORD;
const codOrderEnabled = process.env.E2E_ENABLE_COD_ORDER === "true";
const approvedProductPath = process.env.E2E_COD_PRODUCT_PATH;
const maxCodOrderAmount = Number(process.env.E2E_COD_MAX_ORDER_AMOUNT);

async function signIn(page: Page) {
  await page.goto(`/login?return=${encodeURIComponent("/products")}`);
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(customerEmail!);
  await page.getByRole("textbox", { name: "Password" }).fill(customerPassword!);

  const loginResponse = page.waitForResponse((response) => {
    if (response.request().method() !== "POST") return false;
    try {
      return new URL(response.url()).pathname === "/api/v1/auth/customer/login";
    } catch {
      return false;
    }
  });

  await page.getByRole("button", { name: "Sign In" }).click();
  expect((await loginResponse).status()).toBe(200);
  await page.waitForURL((url) => url.pathname === "/products", { timeout: 20000 });
}

function pathnameIs(response: { url(): string }, pathname: string) {
  try {
    return new URL(response.url()).pathname === pathname;
  } catch {
    return false;
  }
}

async function waitForGet(
  page: Page,
  pathname: string,
  action: () => Promise<unknown>,
) {
  const responsePromise = page.waitForResponse((response) =>
    response.request().method() === "GET" && pathnameIs(response, pathname),
  );
  await action();
  return responsePromise;
}

test.describe("Customer COD checkout (QA-only, side-effecting)", () => {
  test.skip(
    !customerEmail || !customerPassword,
    "Set E2E_CUSTOMER_EMAIL and E2E_CUSTOMER_PASSWORD locally.",
  );
  test.skip(
    !codOrderEnabled,
    "Set E2E_ENABLE_COD_ORDER=true to explicitly enable one COD QA order.",
  );
  test.skip(
    !approvedProductPath || !/^\/products\/[^/]+$/.test(approvedProductPath),
    "Set E2E_COD_PRODUCT_PATH to one explicitly approved product route, e.g. /products/123.",
  );
  test.skip(
    !Number.isFinite(maxCodOrderAmount) || maxCodOrderAmount <= 0,
    "Set E2E_COD_MAX_ORDER_AMOUNT to a positive maximum COD amount in INR.",
  );

  test("adds one approved in-stock item and places exactly one COD QA order", async ({ page }) => {
    await signIn(page);

    // Never merge with an existing customer cart: this test requires an empty
    // starting cart so the only order line is the one added by this run.
    const initialCartResponse = page.waitForResponse((response) =>
      response.request().method() === "GET" &&
      pathnameIs(response, "/api/v1/cart"),
    );
    await page.goto("/cart");
    expect((await initialCartResponse).status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Your cart is empty", exact: true })).toBeVisible({
      timeout: 15000,
    });

    // Require an existing saved address. This test must not create or alter
    // address-book records as a hidden checkout prerequisite.
    const addressesResponse = await waitForGet(
      page,
      "/api/v1/addresses",
      () => page.goto("/account/addresses"),
    );
    expect(addressesResponse.status()).toBe(200);
    const addressPayload = await addressesResponse.json();
    const addresses = Array.isArray(addressPayload?.data)
      ? addressPayload.data
      : Array.isArray(addressPayload)
        ? addressPayload
        : [];
    expect(addresses.length, "A saved QA delivery address is required; test will not create one.").toBeGreaterThan(0);

    // Never choose the first arbitrary catalogue item. Require an explicitly
    // approved QA product and enforce its displayed INR price before cart mutation.
    await page.goto(approvedProductPath!);
    const addButton = page.getByRole("button", { name: "Add to cart", exact: true });
    await expect(addButton).toBeVisible({ timeout: 20000 });
    await expect(addButton).toBeEnabled();
    await expect(page.getByText("In stock", { exact: true })).toBeVisible();

    const pageText = await page.locator("body").innerText();
    const priceMatch = pageText.match(/₹\s*([\d,]+(?:\.\d{1,2})?)/);
    expect(priceMatch, "Could not read the approved product's displayed INR price; refusing cart mutation.").not.toBeNull();
    const displayedPrice = Number(priceMatch![1].replace(/,/g, ""));
    expect(
      displayedPrice,
      `Approved product price ₹${displayedPrice.toLocaleString("en-IN")} exceeds COD safety limit ₹${maxCodOrderAmount.toLocaleString("en-IN")}.`,
    ).toBeLessThanOrEqual(maxCodOrderAmount);

    const addResponsePromise = page.waitForResponse((response) =>
      response.request().method() === "POST" &&
      pathnameIs(response, "/api/v1/cart/items"),
    );
    await addButton.click();
    const addResponse = await addResponsePromise;
    const addResponseBody = await addResponse.text();
    const addRequestHeaders = await addResponse.request().allHeaders();
    const addResponseHeaders = await addResponse.allHeaders();
    const authPresent = Boolean(addRequestHeaders.authorization);
    const diagnostic = [
      `status=${addResponse.status()}`,
      `authorizationHeaderPresent=${authPresent}`,
      `url=${new URL(addResponse.url()).origin}${new URL(addResponse.url()).pathname}`,
      `contentType=${addResponseHeaders["content-type"] ?? "unknown"}`,
      `server=${addResponseHeaders.server ?? "unknown"}`,
      `body=${addResponseBody || "<empty>"}`,
    ].join("; ");
    expect(addResponse.status(), `Cart API rejected the add request: ${diagnostic}`).toBe(200);

    await page.goto("/cart");
    await expect(page.getByRole("heading", { name: "Shopping Cart", exact: true })).toBeVisible();
    await expect(page.getByText(/1 item/).first()).toBeVisible();

    const checkoutLink = page.getByRole("link", { name: "Proceed to Checkout" });
    await expect(checkoutLink).toBeEnabled();
    await checkoutLink.click();
    await expect(page.getByRole("heading", { name: "Checkout", exact: true })).toBeVisible();

    // Confirm the saved address populated the form and COD remains selected.
    await expect(page.getByRole("textbox", { name: "Full Name" })).not.toHaveValue("");
    await expect(page.getByRole("textbox", { name: "Phone Number" })).not.toHaveValue("");
    await expect(page.getByRole("textbox", { name: "Address" })).not.toHaveValue("");
    await expect(page.getByRole("textbox", { name: "City" })).not.toHaveValue("");
    await expect(page.getByRole("textbox", { name: "State" })).not.toHaveValue("");
    await expect(page.getByRole("textbox", { name: "Pincode" })).not.toHaveValue("");
    await expect(page.getByRole("radio", { name: "Cash on Delivery" })).toBeChecked();

    let orderPostCount = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && pathnameIs(request, "/api/orders")) {
        orderPostCount += 1;
      }
    });

    const createOrderResponsePromise = page.waitForResponse((response) =>
      response.request().method() === "POST" &&
      pathnameIs(response, "/api/orders"),
    );
    await page.getByRole("button", { name: "Place Order", exact: true }).click();
    const createOrderResponse = await createOrderResponsePromise;
    expect([200, 201]).toContain(createOrderResponse.status());
    expect(orderPostCount).toBe(1);

    const orderEnvelope = await createOrderResponse.json();
    const order = orderEnvelope?.data ?? orderEnvelope;
    expect(order?.orderNumber, "Backend should return a server-generated order number.").toBeTruthy();
    expect(order?.paymentMethod).toBe("COD");
    expect(Number(order?.totalAmount ?? order?.total ?? 0)).toBeLessThanOrEqual(maxCodOrderAmount);

    await page.waitForURL(/\/order-success\?orderNumber=/, { timeout: 20000 });
    await expect(page.getByText(String(order.orderNumber))).toBeVisible();

    const clearedCartResponse = await waitForGet(
      page,
      "/api/v1/cart",
      () => page.goto("/cart"),
    );
    expect(clearedCartResponse.status()).toBe(200);
    const clearedPayload = await clearedCartResponse.json();
    const clearedCart = clearedPayload?.data ?? clearedPayload;
    expect(clearedCart?.items ?? []).toHaveLength(0);

    const historyResponse = await waitForGet(
      page,
      "/api/orders/my",
      () => page.goto("/account/orders"),
    );
    expect(historyResponse.status()).toBe(200);
    const historyPayload = await historyResponse.json();
    const historyData = historyPayload?.data ?? historyPayload;
    const historyOrders = Array.isArray(historyData) ? historyData : historyData?.content ?? [];
    expect(historyOrders.some((entry: { orderNumber?: string }) => entry.orderNumber === order.orderNumber)).toBe(true);
  });
});
