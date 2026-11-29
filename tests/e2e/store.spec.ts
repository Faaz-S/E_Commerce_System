import { expect, request, test, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";

const email = () => `buyer-${randomUUID()}@signal.example`;
const password = "TestBrowser!26";
const address = { name: "Test Buyer", line1: "42 Demo Lane", line2: "", city: "Toronto", region: "ON", postal: "M5V 1A1", country: "Canada" };
const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@signal.example";
const adminPassword = process.env.SEED_ADMIN_PASSWORD || "SignalAdmin!26";

async function adminLogin(client: APIRequestContext) {
  const result = await client.post("/api/auth/login", { data: { email: adminEmail, password: adminPassword } });
  expect(result.status()).toBe(200);
}

async function productFixture(admin: APIRequestContext, stock: number) {
  const response = await admin.post("/api/admin/products", { data: {
    name: "Test headset " + randomUUID().slice(0, 8), brand: "Playwright", category: "Audio", price: 4999, stock,
    description: "Headset for local assignment verification.", quality: "New", image: "/images/headphones.jpg", featured: false,
  } });
  expect(response.status()).toBe(201);
  return (await response.json()).product as { id: string; slug: string; price: number; name: string; stock: number };
}

async function newCustomer(client: APIRequestContext) {
  const response = await client.post("/api/auth/register", { data: { name: address.name, email: email(), phone: "", password, shipping: address, billing: address, payment: "visa" } });
  expect(response.status()).toBe(201);
}

test("guest catalogue filters and sorts by category, brand, keyword, price and name", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Upgrade your everyday." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Featured gear" })).toBeVisible();
  await page.getByRole("link", { name: "Shop all gear" }).click();
  await expect(page.getByRole("heading", { name: "Shop all gear" })).toBeVisible();
  await page.locator(".catalog-chips").getByRole("link", { name: "Audio" }).click();
  await page.getByLabel("Search products").fill("wireless");
  await page.getByLabel("Sort by").selectOption("price-desc");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.locator(".product-card").first()).toContainText("WH-1000XM5");
  await page.getByLabel("Brand").selectOption("Apple");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.locator(".product-card")).toHaveCount(1);
  await expect(page.locator(".product-card")).toContainText("AirPods Pro");
  for (const sort of ["price-asc", "price-desc", "name"]) {
    const response = await page.request.get("/api/products", { params: { sort } });
    expect(response.ok()).toBe(true);
    const { products } = await response.json() as { products: { name: string; price: number }[] };
    if (sort !== "name") {
      const prices = products.map(({ price }) => price);
      expect(prices).toEqual([...prices].sort((a, b) => sort === "price-asc" ? a - b : b - a));
    } else {
      const names = products.map(({ name }) => name);
      const collator = new Intl.Collator("en-CA", { sensitivity: "base", numeric: true });
      expect(names).toEqual([...names].sort(collator.compare));
    }
  }
  const denied = await page.request.get("/api/admin/sales");
  expect(denied.status()).toBe(401);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?next/);
});

test("guest bag updates immediately, survives registration and logout, and supports decline and approved checkout", async ({ page, baseURL }) => {
  const admin = await request.newContext({ baseURL });
  await adminLogin(admin);
  const product = await productFixture(admin, 5);
  const buyer = email();
  try {
    await page.goto("/product/" + product.slug);
    await expect(page.locator(".detail-stock").getByText("Only 5 left")).toBeVisible();
    await page.getByRole("button", { name: "Add to bag" }).click();
    await expect(page.getByRole("link", { name: "Shopping bag, 1 item" })).toBeVisible();
    await page.getByRole("link", { name: "View shopping bag" }).click();
    const finalPrice = page.locator(".summary .total").getByText("$99.98");
    let releaseUpdate!: () => void;
    const updateGate = new Promise<void>((resolve) => { releaseUpdate = resolve; });
    await page.route("**/api/cart/" + product.id, async (route) => {
      await updateGate;
      await route.continue();
    });
    try {
      await page.getByRole("button", { name: /Increase quantity/ }).click();
      await expect(finalPrice).toBeVisible();
    } finally {
      releaseUpdate();
    }
    await expect(page.getByRole("button", { name: /Decrease quantity/ })).toBeEnabled();
    await page.getByRole("button", { name: /Decrease quantity/ }).click();
    await expect(page.locator(".summary .total")).toContainText("$49.99");
    await expect(page.getByRole("link", { name: "Checkout", exact: true })).toBeEnabled();
    await page.unroute("**/api/cart/" + product.id);
    await page.getByRole("button", { name: /Remove Test headset/ }).click();
    await expect(page.getByText("Your shopping bag is empty.")).toBeVisible();
    await page.goto("/product/" + product.slug);
    await page.getByRole("button", { name: "Add to bag" }).click();
    await expect(page.getByRole("link", { name: "View shopping bag" })).toBeVisible();
    await page.getByRole("link", { name: "View shopping bag" }).click();
    await page.getByRole("link", { name: "Continue shopping" }).click();
    await page.getByRole("link", { name: "Shopping bag, 1 item" }).click();
    await page.getByRole("link", { name: "Checkout", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Sign in to check out" })).toBeVisible();
    await page.getByRole("link", { name: "Create an account" }).click();
    await page.getByLabel("Full name").fill(address.name);
    await page.getByLabel("Email address").fill(buyer);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Recipient name").fill(address.name);
    await page.getByLabel("Street address").fill(address.line1);
    await page.getByLabel("City").fill(address.city);
    await page.getByLabel("Province, state or region").fill(address.region);
    await page.getByLabel("Postal or ZIP code").fill(address.postal);
    await page.getByRole("button", { name: "Create an account" }).click();
    await expect(page.getByRole("button", { name: "Confirm order" })).toBeVisible();
    await expect(page.getByLabel("Street address")).toHaveValue(address.line1);
    await page.getByRole("link", { name: "My account" }).first().click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("link", { name: "Shopping bag, 0 items" })).toBeVisible();
    await page.goto("/login?next=%2Fcheckout");
    await page.getByLabel("Email address").fill(buyer);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("link", { name: "Shopping bag, 1 item" })).toBeVisible();
    await page.getByLabel("Test result").selectOption("decline");
    await page.getByRole("button", { name: "Confirm order" }).click();
    await expect(page.locator(".summary").getByRole("alert")).toHaveText("Credit Card Authorization Failed.");
    expect((await (await page.request.get("/api/products/" + product.slug)).json()).product.stock).toBe(5);
    expect((await (await page.request.get("/api/account/orders")).json()).orders).toHaveLength(0);

    await page.getByRole("group", { name: "Shipping address" }).getByLabel("Street address").fill("75 Temporary Road");
    await page.getByLabel("Use the shipping address for billing").uncheck();
    await expect(page.getByRole("group", { name: "Billing address" }).getByLabel("Street address")).toHaveValue(address.line1);
    await page.getByLabel("Demo payment method").selectOption("mastercard");
    await page.getByLabel("Test result").selectOption("approve");
    await page.getByRole("button", { name: "Confirm order" }).click();
    await expect(page.getByRole("heading", { name: "Order confirmed" })).toBeVisible();
    await expect(page.getByText("Mastercard ending 5556")).toBeVisible();
    await expect(page.getByText("75 Temporary Road", { exact: false })).toBeVisible();
    await expect(page.getByRole("link", { name: "Shopping bag, 0 items" })).toBeVisible();
    const { orders } = await (await page.request.get("/api/account/orders")).json();
    expect(orders).toHaveLength(1);
    expect(orders[0].shipping.line1).toBe("75 Temporary Road");
    expect((await (await page.request.get("/api/account")).json()).user.shipping.line1).toBe(address.line1);
    expect((await (await page.request.get("/api/products/" + product.slug)).json()).product.stock).toBe(4);
    expect((await page.request.get("/api/admin/customers")).status()).toBe(403);
    await page.goto("/account");
    await page.getByLabel("Phone (optional)").fill("416-555-0150");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
    expect((await (await page.request.get("/api/account")).json()).user.phone).toBe("416-555-0150");

    await page.goto("/product/" + product.slug);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByLabel("Rating").selectOption("4");
    await page.getByLabel("Review", { exact: true }).fill("Clear audio and comfortable pads.");
    await page.getByRole("button", { name: "Save review" }).click();
    await expect(page.locator("article.review")).toContainText("Clear audio and comfortable pads.");
    await page.goto("/wishlist");
    await expect(page.locator(".product-card")).toContainText(product.name);
    await page.getByRole("button", { name: "Remove from wishlist" }).click();
    await expect(page.getByText("Your wishlist is empty.")).toBeVisible();
  } finally {
    await admin.delete("/api/admin/products/" + product.id);
    await admin.dispose();
  }
});

test("competing carts cannot oversell and repeated confirmation returns the same order", async ({ baseURL }) => {
  const [admin, first, second] = await Promise.all([request.newContext({ baseURL }), request.newContext({ baseURL }), request.newContext({ baseURL })]);
  await adminLogin(admin);
  const product = await productFixture(admin, 1);
  try {
    await Promise.all([newCustomer(first), newCustomer(second)]);
    for (const client of [first, second]) {
      expect((await client.post("/api/cart", { data: { productId: product.id, quantity: 2 } })).status()).toBe(409);
      expect((await client.post("/api/cart", { data: { productId: product.id, quantity: 1 } })).status()).toBe(201);
    }
    const payload = { requestId: randomUUID(), expectedTotal: product.price, shipping: address, billing: address, payment: "visa", outcome: "approve" };
    expect((await first.post("/api/checkout", { data: { ...payload, expectedTotal: 1 } })).status()).toBe(409);
    const results = await Promise.all([first.post("/api/checkout", { data: payload }), second.post("/api/checkout", { data: payload })]);
    expect(results.map((res) => res.status()).sort()).toEqual([201, 409]);
    const winner = results[0].status() === 201 ? 0 : 1;
    const successful = [first, second][winner];
    const unsuccessful = [second, first][winner];
    const { id } = await results[winner].json();
    expect((await (await successful.post("/api/checkout", { data: payload })).json()).id).toBe(id);
    expect((await (await successful.get("/api/cart")).json()).count).toBe(0);
    expect((await (await unsuccessful.get("/api/cart")).json()).count).toBe(1);
    expect((await unsuccessful.get("/api/account/orders/" + id)).status()).toBe(404);
    const stock = (await (await admin.get("/api/products/" + product.slug)).json()).product.stock;
    expect(stock).toBe(0);
    const sales = await admin.get("/api/admin/sales", { params: { product: product.name } });
    expect((await sales.json()).orders).toHaveLength(1);
    const exported = await admin.get("/api/admin/sales/export", { params: { product: product.name } });
    expect(exported.headers()["content-type"]).toContain("text/csv");
    expect(await exported.text()).toContain(product.name);
  } finally {
    await admin.delete("/api/admin/products/" + product.id);
    await Promise.all([admin.dispose(), first.dispose(), second.dispose()]);
  }
});

test("administrator manages inventory and customers, filters and opens sales", async ({ page }) => {
  await page.goto("/login?next=%2Fadmin");
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password", { exact: true }).fill(adminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sales dashboard" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Daily revenue (UTC)" })).toBeVisible();
  await page.getByLabel("Product", { exact: true }).fill("MacBook Air");
  await page.getByRole("button", { name: "Filter sales" }).click();
  const order = page.getByRole("link", { name: /^#/ }).first();
  await order.click();
  await expect(page.getByRole("heading", { name: "Order details" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "MacBook Air 13″" })).toBeVisible();
  const seededSale = await page.request.get("/api/admin/sales", { params: { product: "MacBook Air", customer: "Morgan Chen" } });
  const date = (await seededSale.json()).orders[0].createdAt.slice(0, 10);
  const dateFiltered = await page.request.get("/api/admin/sales", { params: { product: "MacBook Air", customer: "Morgan Chen", from: date, to: date } });
  expect((await dateFiltered.json()).orders).toHaveLength(1);

  await page.getByRole("link", { name: "Inventory", exact: true }).click();
  const name = "Test keyboard " + randomUUID().slice(0, 8);
  await page.getByRole("button", { name: "Add product" }).click();
  await page.getByLabel("Product name").fill(name);
  await page.getByLabel("Brand").fill("Playwright");
  await page.getByLabel("Price (CAD)").fill("39.99");
  await page.getByLabel("Stock quantity").fill("3");
  await page.getByLabel("Image URL").fill("/images/keyboard.jpg");
  await page.getByLabel("Description").fill("An inventory fixture created in the browser.");
  await page.getByRole("button", { name: "Save product" }).click();
  const row = page.getByRole("row").filter({ hasText: name }).first();
  const link = await row.getByRole("link", { name }).getAttribute("href");
  const slug = link?.split("/").pop();
  await row.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Stock quantity").fill("8");
  await page.getByLabel("Image URL").fill("/images/earbuds.jpg");
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(row).toContainText("8 in stock");
  expect((await (await page.request.get("/api/products/" + slug)).json()).product.image).toBe("/images/earbuds.jpg");
  await expect(page.getByRole("heading", { name: "Recent inventory history" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await row.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("link", { name })).toHaveCount(0);
  expect((await page.request.get("/api/products/" + slug)).status()).toBe(404);

  await page.getByRole("link", { name: "Customers", exact: true }).click();
  await page.getByRole("link", { name: "Morgan Chen" }).click();
  await expect(page.getByRole("heading", { name: "Purchase history" })).toBeVisible();
  const phone = await page.getByLabel("Phone (optional)").inputValue();
  await page.getByLabel("Phone (optional)").fill("416-555-0183");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
  await page.getByLabel("Phone (optional)").fill(phone);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("button", { name: "Save profile" })).toBeEnabled();
});

test("guest quantities merge with a separate saved cart and logout invalidates the session", async ({ baseURL }) => {
  const [admin, account, guest] = await Promise.all([request.newContext({ baseURL }), request.newContext({ baseURL }), request.newContext({ baseURL })]);
  await adminLogin(admin);
  const product = await productFixture(admin, 8);
  const buyer = email();
  try {
    const registration = await account.post("/api/auth/register", { data: {
      name: address.name, email: buyer, phone: "", password, shipping: null, billing: null, payment: null, role: "ADMIN",
    } });
    expect(registration.status()).toBe(201);
    expect((await (await account.get("/api/account")).json()).user.role).toBe("CUSTOMER");
    expect((await account.post("/api/cart", { data: { productId: product.id, quantity: 2 } })).status()).toBe(201);
    expect((await guest.post("/api/cart", { data: { productId: product.id, quantity: 1 } })).status()).toBe(201);
    expect((await guest.post("/api/checkout", { data: {} })).status()).toBe(401);
    expect((await guest.post("/api/auth/login", { data: { email: buyer, password } })).status()).toBe(200);
    expect((await (await guest.get("/api/cart")).json()).count).toBe(3);
    const session = (await guest.storageState()).cookies.find(({ name }) => name === "signal_session")!;
    expect(session.httpOnly).toBe(true);
    const replay = await request.newContext({ baseURL, storageState: { cookies: [session], origins: [] } });
    try {
      expect((await guest.post("/api/auth/logout")).status()).toBe(200);
      expect((await (await replay.get("/api/account")).json()).user).toBeNull();
      expect((await (await account.get("/api/cart")).json()).count).toBe(3);
    } finally {
      await replay.dispose();
    }
  } finally {
    await admin.delete("/api/admin/products/" + product.id);
    await Promise.all([admin.dispose(), account.dispose(), guest.dispose()]);
  }
});

test("mobile storefront fits the viewport and displays its images", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".product-card")).toHaveCount(4);
  await page.locator(".hero img").evaluate((img) => (img as HTMLImageElement).decode());
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.locator(".category-grid").getByRole("link", { name: "Audio" }).click();
  await expect(page.getByRole("heading", { name: "Audio", exact: true })).toBeVisible();
  await page.locator(".product-image").first().click();
  await expect(page.getByRole("button", { name: "Add to bag" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

