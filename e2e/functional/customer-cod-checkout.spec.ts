import { test, expect, type Page, type Response } from "@playwright/test";

const customerEmail = process.env.E2E_CUSTOMER_EMAIL;
const customerPassword = process.env.E2E_CUSTOMER_PASSWORD;
const codOrderEnabled = process.env.E2E_ENABLE_COD_ORDER === "true";
const approvedProductPath = process.env.E2E_COD_PRODUCT_PATH;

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

    // Capture auth failures separately: apiRequest may refresh and retry a
    // 401/403 automatically. Do not mistake the first rejected attempt for
    // the final result if the retry succeeds.
    const authFailureDiagnostics: string[] = [];
    page.on("response", async (response) => {
      if (
        response.request().method() !== "POST" ||
        !pathnameIs(response, "/api/v1/cart/items") ||
        ![401, 403].includes(response.status())
      ) return;

      const headers = await response.request().allHeaders();
      authFailureDiagnostics.push(
        `status=${response.status()}, authorizationHeaderPresent=${Boolean(headers.authorization)}`,
      );
    });

    const addResponsePromise = page.waitForResponse((response) =>
      response.request().method() === "POST" &&
      pathnameIs(response, "/api/v1/cart/items") &&
      ![401, 403].includes(response.status()),
    );
    await addButton.click();

    let addResponse: Response;
    try {
      addResponse = await addResponsePromise;
    } catch {
      throw new Error(
        `Cart add did not complete successfully after auth handling. Attempts: ${authFailureDiagnostics.join(" | ") || "No 401/403 response captured"}`,
      );
    }

    const addResponseBody = await addResponse.text();
    const addRequestHeaders = await addResponse.request().allHeaders();
    const addResponseHeaders = await addResponse.allHeaders();
    const diagnostic = [
      `status=${addResponse.status()}`,
      `authorizationHeaderPresent=${Boolean(addRequestHeaders.authorization)}`,
      `contentType=${addResponseHeaders["content-type"] ?? "unknown"}`,
      `server=${addResponseHeaders.server ?? "unknown"}`,
      `body=${addResponseBody || "<empty>"}`,
      `priorAuthFailures=${authFailureDiagnostics.join(" | ") || "none"}`,
    ].join("; ");
    expect([200, 201], `Cart API rejected the add request: ${diagnostic}`).toContain(addResponse.status());
    expect(addResponse.request().postDataJSON()).toMatchObject({
      productVariantId: 18,
      quantity: 1,
    });

    const cartResponse = await waitForGet(
      page,
      "/api/v1/cart",
      () => page.goto("/cart"),
    );
    expect(cartResponse.status()).toBe(200);

    const cartPayload = await cartResponse.json();
    const cart = cartPayload?.data ?? cartPayload;

    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]).toMatchObject({
      productId: 18,
      productVariantId: 18,
      quantity: 1,
      unitPrice: 11998,
    });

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

    type SavedAddress = {
      id: number;
      isDefault?: boolean;
      fullName: string;
      phoneNumber: string;
      streetAddress: string;
      city: string;
      state: string;
      postalCode: string;
    };

    const typedAddresses = addresses as SavedAddress[];
    const savedAddress = typedAddresses.find(
      (address: SavedAddress) => address.isDefault === true,
    ) ?? typedAddresses[0];

    if (!savedAddress) {
      throw new Error("No saved QA delivery address was available.");
    }

    expect(await page.getByRole("textbox", { name: "Full Name" }).inputValue())
      .toBe(savedAddress.fullName);
    expect(await page.getByRole("textbox", { name: "Phone Number" }).inputValue())
      .toBe(savedAddress.phoneNumber);
    expect(await page.getByRole("textbox", { name: "Address" }).inputValue())
      .toBe(savedAddress.streetAddress);
    expect(await page.getByRole("textbox", { name: "City" }).inputValue())
      .toBe(savedAddress.city);
    expect(await page.getByRole("textbox", { name: "State" }).inputValue())
      .toBe(savedAddress.state);
    expect(await page.getByRole("textbox", { name: "Pincode" }).inputValue())
      .toBe(savedAddress.postalCode);

    let addressCreatePostCount = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && pathnameIs(request, "/api/v1/addresses")) {
        addressCreatePostCount += 1;
      }
    });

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
    expect(createOrderResponse.request().postDataJSON()).toMatchObject({
      addressId: savedAddress.id,
      paymentMethod: "COD",
    });
    expect(addressCreatePostCount).toBe(0);

    const orderEnvelope = await createOrderResponse.json();
    const order = orderEnvelope?.data ?? orderEnvelope;
    expect(order?.orderNumber, "Backend should return a server-generated order number.").toBeTruthy();
    expect(order?.paymentMethod).toBe("COD");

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
