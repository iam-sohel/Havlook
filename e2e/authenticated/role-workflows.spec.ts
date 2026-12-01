import { test, expect, type Page } from "@playwright/test";

const sellerEmail = process.env.E2E_SELLER_EMAIL;
const sellerPassword = process.env.E2E_SELLER_PASSWORD;
const adminEmail = process.env.E2E_ADMIN_EMAIL;
const adminPassword = process.env.E2E_ADMIN_PASSWORD;

function redactDiagnostic(value: string): string {
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/\b[6-9]\d{9}\b/g, "[redacted-phone]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\beyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[redacted-token]");
}

async function safeLoginResponse(response: Awaited<ReturnType<Page["waitForResponse"]>> | null) {
  if (!response) return { received: false };

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Do not capture raw response text; it could contain sensitive data.
  }

  const root = payload && typeof payload === "object"
    ? payload as Record<string, unknown>
    : {};
  const data = root.data && typeof root.data === "object"
    ? root.data as Record<string, unknown>
    : {};

  const message = typeof root.message === "string"
    ? redactDiagnostic(root.message).slice(0, 240)
    : undefined;

  return {
    received: true,
    status: response.status(),
    ok: response.ok(),
    success: typeof root.success === "boolean" ? root.success : undefined,
    errorCode: typeof root.errorCode === "string" ? root.errorCode : undefined,
    message,
    returnedRole: typeof data.role === "string" ? data.role : undefined,
    hasAccessToken: typeof data.accessToken === "string" && data.accessToken.length > 0,
    hasRefreshToken: typeof data.refreshToken === "string" && data.refreshToken.length > 0,
  };
}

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

  const endpointPath = options.loginPath.startsWith("/seller")
    ? "/api/v1/auth/login"
    : "/api/v1/auth/admin/login";
  const loginResponsePromise = page.waitForResponse(
    (response) => {
      try {
        return new URL(response.url()).pathname.endsWith(endpointPath);
      } catch {
        return false;
      }
    },
    { timeout: 15000 },
  ).catch(() => null);

  await page.getByRole("button", { name: "Sign In" }).click();

  try {
    await page.waitForURL((url) => url.pathname === options.landingPath, {
      timeout: 20000,
    });
  } catch {
    const loginResponse = await loginResponsePromise;
    const visibleAlerts = await page.locator('[role="alert"]').allTextContents();
    const safeAlerts = visibleAlerts
      .map((message) => redactDiagnostic(message.trim()).slice(0, 240))
      .filter(Boolean);

    throw new Error(
      [
        `Login did not reach expected route "${options.landingPath}".`,
        `Current route: ${new URL(page.url()).pathname}`,
        `Login API: ${JSON.stringify(await safeLoginResponse(loginResponse))}`,
        `Visible alerts: ${JSON.stringify(safeAlerts)}`,
      ].join("\n"),
    );
  }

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
