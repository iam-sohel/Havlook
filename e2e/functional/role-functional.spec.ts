import { test, expect, type Page } from "@playwright/test";

const sellerEmail = process.env.E2E_SELLER_EMAIL;
const sellerPassword = process.env.E2E_SELLER_PASSWORD;
const adminEmail = process.env.E2E_ADMIN_EMAIL;
const adminPassword = process.env.E2E_ADMIN_PASSWORD;

async function waitForApiResponse(
  page: Page,
  pathname: RegExp,
  action: () => Promise<unknown>,
) {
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

async function signIn(
  page: Page,
  role: "seller" | "admin",
) {
  const credentials = role === "seller"
    ? { identifier: sellerEmail!, password: sellerPassword!, loginPath: "/seller/login", landingPath: "/seller" }
    : { identifier: adminEmail!, password: adminPassword!, loginPath: "/admin/login", landingPath: "/admin" };

  await page.goto(credentials.loginPath);
  await page.getByLabel("Email or Mobile Number").fill(credentials.identifier);
  await page.getByRole("textbox", { name: "Password" }).fill(credentials.password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.waitForURL((url) => url.pathname === credentials.landingPath, {
    timeout: 20000,
  });
}

test.describe("Seller functional workflows", () => {
  test.skip(
    !sellerEmail || !sellerPassword,
    "Set E2E_SELLER_EMAIL and E2E_SELLER_PASSWORD locally to run seller functional tests.",
  );

  test("seller product catalogue explains available capabilities and links to creation", async ({ page }) => {
    await signIn(page, "seller");
    await page.goto("/seller/products");

    await expect(page.getByRole("heading", { name: "Products", level: 1 })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Product listing, editing, deletion and activation are not available" })).toContainText(
      "Product listing, editing, deletion and activation are not available",
    );
    await expect(
      page.getByRole("link", { name: "Add product" }).first(),
    ).toHaveAttribute("href", "/seller/products/new");
  });

  test("seller product form validates empty submission without creating a product", async ({ page }) => {
    await signIn(page, "seller");
    await page.goto("/seller/products/new");

    await expect(page.getByRole("heading", { name: "Add Product" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Category", exact: true })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Subcategory" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Brand" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Product name" })).toBeVisible();

    let createRequests = 0;
    page.on("request", (request) => {
      try {
        if (
          request.method() === "POST" &&
          new URL(request.url()).pathname === "/api/v1/sellers/products"
        ) {
          createRequests += 1;
        }
      } catch {
        // Ignore non-URL request values.
      }
    });

    await page.getByRole("button", { name: "Create product" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Select an active category." })).toContainText("Select an active category.");
    expect(createRequests).toBe(0);
  });

  test("seller order list loads and status filter calls the matching read-only endpoint", async ({ page }) => {
    await signIn(page, "seller");

    const listResponse = await waitForApiResponse(
      page,
      /^\/api\/v1\/sellers\/orders$/,
      () => page.goto("/seller/orders"),
    );
    expect(listResponse.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Orders", exact: true, level: 1 })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Order status" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Sort" })).toBeVisible();

    const filteredResponsePromise = page.waitForResponse((response) => {
      if (response.request().method() !== "GET") return false;
      try {
        return new URL(response.url()).pathname === "/api/v1/sellers/orders/status/CONFIRMED";
      } catch {
        return false;
      }
    });
    await page.getByRole("combobox", { name: "Order status" }).click();
    await page.locator('[role="option"][data-value="CONFIRMED"]').click();
    const filteredResponse = await filteredResponsePromise;
    expect(filteredResponse.status()).toBe(200);
  });
});

test.describe("Admin functional workflows", () => {
  test.skip(
    !adminEmail || !adminPassword,
    "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD locally to run admin functional tests.",
  );

  test("admin seller list loads and opens a seller detail record", async ({ page }) => {
    await signIn(page, "admin");

    const listResponse = await waitForApiResponse(
      page,
      /^\/api\/v1\/admin\/sellers$/,
      () => page.goto("/admin/sellers"),
    );
    expect(listResponse.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Sellers" })).toBeVisible();

    const viewLinks = page.getByRole("link", { name: /^View / });
    await expect(viewLinks.first()).toBeVisible();

    const detailResponsePromise = page.waitForResponse((response) => {
      if (response.request().method() !== "GET") return false;
      try {
        return /^\/api\/v1\/admin\/sellers\/\d+$/.test(new URL(response.url()).pathname);
      } catch {
        return false;
      }
    });
    await viewLinks.first().click();
    const detailResponse = await detailResponsePromise;
    expect(detailResponse.status()).toBe(200);

    await expect(page.getByRole("navigation", { name: "Seller location" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Seller location" }).getByRole("link", { name: "Sellers", exact: true })).toBeVisible();
  });

  test("admin KYC screen loads pending records and switches to all records", async ({ page }) => {
    await signIn(page, "admin");

    const pendingResponse = await waitForApiResponse(
      page,
      /^\/api\/v1\/admin\/sellers\/kyc\/pending$/,
      () => page.goto("/admin/kyc"),
    );
    expect(pendingResponse.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Seller KYC" })).toBeVisible();
    await expect(page.getByRole("table", { name: "Seller KYC records" })).toBeVisible();

    const allResponsePromise = page.waitForResponse((response) => {
      if (response.request().method() !== "GET") return false;
      try {
        return new URL(response.url()).pathname === "/api/v1/admin/sellers/kyc";
      } catch {
        return false;
      }
    });
    await page.getByRole("button", { name: "All KYC" }).click();
    const allResponse = await allResponsePromise;
    expect(allResponse.status()).toBe(200);
  });

  test("admin order list loads and status filtering uses the read-only list endpoint", async ({ page }) => {
    await signIn(page, "admin");

    const listResponse = await waitForApiResponse(
      page,
      /^\/api\/v1\/admin\/orders$/,
      () => page.goto("/admin/orders"),
    );
    expect(listResponse.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Orders", exact: true, level: 2 })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Search orders" })).toBeVisible();

    const filteredResponsePromise = page.waitForResponse((response) => {
      if (response.request().method() !== "GET") return false;
      try {
        const url = new URL(response.url());
        return url.pathname === "/api/v1/admin/orders" && url.searchParams.get("status") === "PENDING";
      } catch {
        return false;
      }
    });
    const statusFilter = page.getByRole("combobox").first();
    await expect(statusFilter).toBeVisible();
    await statusFilter.click();
    await page.getByRole("option", { name: "PENDING", exact: true }).click();
    const filteredResponse = await filteredResponsePromise;
    expect(filteredResponse.status()).toBe(200);
  });
});
