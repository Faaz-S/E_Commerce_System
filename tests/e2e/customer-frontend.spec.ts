import { expect, test, type Locator, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

const email = () => "frontend-" + randomUUID() + "@signal.example";
const password = () => randomUUID() + "Aa!";
const shipping = { name: "Frontend Buyer", line1: "42 Demo Lane", line2: "", city: "Toronto", region: "ON", postal: "M5V 1A1", country: "Canada" };

async function fieldError(field: Locator, text: string | RegExp) {
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(field).toHaveAccessibleDescription(text);
}

async function register(page: Page, address = false) {
  const details = address ? shipping : null;
  const response = await page.request.post("/api/auth/register", {
    data: { name: shipping.name, email: email(), phone: "", shipping: details, billing: details, payment: address ? "visa" : null, password: password() },
  });
  expect(response.status()).toBe(201);
}

async function addPixel(page: Page, quantity = 1) {
  const { product } = await (await page.request.get("/api/products/google-pixel-8")).json();
  expect((await page.request.post("/api/cart", { data: { productId: product.id, quantity } })).status()).toBe(201);
  return product;
}

test("registration exposes all invalid fields, focuses the first and clears individual errors", async ({ page }) => {
  await page.goto("/register");
  const name = page.getByLabel("Full name");
  const address = page.getByLabel("Email address");
  const secret = page.getByLabel("Password", { exact: true });
  const phone = page.getByLabel("Phone (optional)");
  await name.fill("   ");
  await address.fill("invalid");
  await secret.fill("short");
  // Programmatic entry exercises the shared maximum beyond the native typing limit.
  await phone.evaluate((input: HTMLInputElement) => { input.value = "x".repeat(33); });
  await page.getByRole("button", { name: "Create an account" }).click();

  await fieldError(name, "Name is required.");
  await fieldError(address, "Enter a valid email address.");
  await fieldError(secret, "Use at least 8 characters for the password.");
  await fieldError(phone, /32/);
  await expect(name).toBeFocused();
  await expect(secret).toHaveAttribute("type", "password");
  await expect(secret).toHaveValue("short");
  await name.fill("Corrected name");
  await expect(name).not.toHaveAttribute("aria-invalid", "true");
  await fieldError(address, "Enter a valid email address.");
});

test("duplicate registration places the existing API error beside email", async ({ page }) => {
  const duplicate = email();
  expect((await page.request.post("/api/auth/register", { data: {
    name: shipping.name, email: duplicate, phone: "", shipping: null, billing: null, payment: null, password: password(),
  } })).status()).toBe(201);
  await page.request.post("/api/auth/logout");
  await page.goto("/register");
  const address = page.getByLabel("Email address");
  await page.getByLabel("Full name").fill(shipping.name);
  await address.fill(duplicate);
  await page.getByLabel("Password", { exact: true }).fill(password());
  await page.getByRole("button", { name: "Create an account" }).click();
  await fieldError(address, "An account with that email already exists.");
  await expect(address).toBeFocused();
  await expect(page.getByLabel("Full name")).toHaveValue(shipping.name);
  await address.fill(email());
  await expect(address).not.toHaveAttribute("aria-invalid", "true");
});

test("empty login explains both fields and focuses the email", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator("main form")).toHaveAttribute("method", "post");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const address = page.getByLabel("Email address");
  await fieldError(address, "Enter a valid email address.");
  await fieldError(page.getByLabel("Password", { exact: true }), "Enter your password.");
  await expect(address).toBeFocused();
});

test("a delayed duplicate response does not mark a newly entered email invalid", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/auth/register", async (route) => {
    await gate;
    await route.fulfill({ status: 409, json: { error: "An account with that email already exists." } });
  });
  await page.goto("/register");
  await page.getByLabel("Full name").fill(shipping.name);
  const address = page.getByLabel("Email address");
  await address.fill(email());
  await page.getByLabel("Password", { exact: true }).fill(password());
  const submitted = page.waitForRequest((request) => new URL(request.url()).pathname === "/api/auth/register");
  try {
    await page.getByRole("button", { name: "Create an account" }).click();
    await submitted;
    await address.fill(email());
  } finally { release(); }
  await expect(page.locator("main .alert")).toHaveText("The previous submission was rejected. Review your changes and try again.");
  await expect(address).not.toHaveAttribute("aria-invalid", "true");
});

test("checkout registration reports separate address fields and the required card on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await addPixel(page);
  await page.goto("/checkout");
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Use the shipping address for billing").uncheck();
  const billing = page.getByRole("group", { name: "Billing address" });
  const shippingGroup = page.getByRole("group", { name: "Shipping address" });
  const card = page.getByLabel("Demo payment method");
  await card.evaluate((select: HTMLSelectElement) => { select.selectedIndex = 0; });
  await page.getByRole("button", { name: "Create an account" }).click();
  await fieldError(shippingGroup.getByLabel("City"), "City is required.");
  await fieldError(billing.getByLabel("Street address"), "Street address is required.");
  await fieldError(card, "Choose a valid demo card.");
  const nameBox = await page.getByLabel("Full name").boundingBox();
  const emailBox = await page.getByLabel("Email address").boundingBox();
  expect(nameBox).not.toBeNull();
  expect(emailBox!.y).toBeGreaterThan(nameBox!.y + nameBox!.height);
  await expect(page.getByRole("link", { name: "Shopping bag, 1 item" })).toBeVisible();
  const street = billing.getByLabel("Street address");
  const sameAddress = page.getByLabel("Use the shipping address for billing");
  await street.fill("28 Alternate Billing Road");
  await sameAddress.check();
  await expect(billing).toHaveCount(0);
  await sameAddress.uncheck();
  await expect(street).toHaveValue("28 Alternate Billing Road");
});

test("header fits all five widths with a populated cart and announces the selected category", async ({ page }) => {
  const product = await addPixel(page, 2);
  await page.goto("/catalog?category=Audio");
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  await expect(nav.getByRole("link", { name: "Audio" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Shop all" })).not.toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("navigation", { name: "Categories", exact: true }).getByRole("link", { name: "Audio" })).toHaveAttribute("aria-current", "page");
  const bag = page.getByRole("link", { name: "Shopping bag, 2 items" });
  await expect(bag).toBeVisible();
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const control of [bag, page.getByRole("link", { name: "Wishlist" }), page.getByRole("link", { name: "Sign in", exact: true }), page.getByRole("textbox", { name: "Search store" })]) {
      const box = await control.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    }
  }
  expect((await page.getByRole("textbox", { name: "Search store" }).boundingBox())!.width).toBeGreaterThan(180);
  await page.route("**/api/cart", (route) => route.fulfill({ json: { count: 12500, total: product.price * 2, items: [{ product, quantity: 2 }] } }));
  await page.reload();
  const longBag = page.getByRole("link", { name: "Shopping bag, 12500 items" });
  await expect(longBag).toContainText("999+");
  expect(await longBag.locator("b").evaluate((badge) => badge.getBoundingClientRect().right)).toBeLessThanOrEqual(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("catalog retries a failed request without clearing the filter", async ({ page }) => {
  let simulateOutage = true;
  await page.route("**/api/products?*", (route) => {
    if (simulateOutage) {
      return route.fulfill({
        status: 503,
        json: { error: "Product catalogue temporarily unavailable." },
      });
    }
    return route.continue();
  });
  await page.goto("/catalog?category=Audio");
  await expect(page.locator("main .alert")).toContainText("temporarily unavailable");
  simulateOutage = false;
  await page.getByRole("button", { name: "Retry loading products" }).click();
  await expect(page.getByText("3 products", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/category=Audio/);
  await expect(page.locator("main .alert")).toHaveCount(0);
});

test("cart refreshes a stock conflict and checkout keeps recovery controls beside errors at 320px", async ({ page }) => {
  await register(page, true);
  await page.setViewportSize({ width: 320, height: 844 });
  const product = await addPixel(page);
  let rejectQuantity = true;
  await page.route("**/api/cart/" + product.id, async (route) => {
    if (route.request().method() === "PATCH" && rejectQuantity) {
      rejectQuantity = false;
      return route.fulfill({ status: 409, json: { error: "Only 1 unit remains in stock." } });
    }
    return route.continue();
  });
  await page.goto("/cart");
  const increase = page.getByRole("button", { name: /increase quantity/i });
  await expect(increase).toBeEnabled();
  const refreshed = page.waitForResponse((res) => new URL(res.url()).pathname === "/api/cart" && res.request().method() === "GET");
  await increase.click();
  await expect(page.locator(".cart-line").getByRole("alert")).toHaveText("Only 1 unit remains in stock.");
  await refreshed;
  await expect(page.getByRole("link", { name: "Shopping bag, 1 item" })).toBeVisible();
  await page.getByRole("link", { name: "Checkout", exact: true }).click();

  const shipCity = page.locator('[name="shipping-city"]');
  const sameAddress = page.getByLabel("Use the shipping address for billing");
  const alternateStreet = page.getByRole("group", { name: "Billing address" }).getByLabel("Street address");
  await sameAddress.uncheck();
  await alternateStreet.fill("28 Alternate Billing Road");
  await sameAddress.check();
  await expect(alternateStreet).toHaveCount(0);
  await sameAddress.uncheck();
  await expect(alternateStreet).toHaveValue("28 Alternate Billing Road");
  await sameAddress.check();
  await shipCity.fill("   ");
  const summary = page.locator(".summary");
  const confirm = summary.getByRole("button", { name: "Confirm order" });
  await confirm.click();
  await fieldError(shipCity, "City is required.");
  await shipCity.fill(shipping.city);
  await page.getByLabel("Test result").selectOption("decline");
  await confirm.click();
  await expect(summary.getByRole("alert")).toHaveText("Credit Card Authorization Failed.");
  await expect(summary.getByRole("alert")).toBeFocused();
  await expect(confirm).toBeEnabled();
  await expect(summary.getByRole("link", { name: "Return to shopping bag" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await summary.getByRole("link", { name: "Return to shopping bag" }).click();
  await expect(page.getByRole("link", { name: "Shopping bag, 1 item" })).toBeVisible();
});

test("blank help and invalid product quantities have associated feedback", async ({ page }) => {
  await page.goto("/help");
  const question = page.getByLabel("Ask a store question");
  await question.fill("  ");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await fieldError(question, "Enter a question before sending.");
  await question.fill("Where is my order?");
  await expect(question).not.toHaveAttribute("aria-invalid", "true");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("log").getByRole("link", { name: "View my account" })).toBeVisible();

  await page.goto("/product/google-pixel-8");
  const quantity = page.getByLabel("Quantity", { exact: true });
  await quantity.fill("0");
  await page.getByRole("button", { name: "Add to bag" }).click();
  await fieldError(quantity, /Enter a whole number from 1 to/);
  await quantity.fill("1");
  await expect(quantity).not.toHaveAttribute("aria-invalid", "true");
});
