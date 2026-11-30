import { test } from "node:test";
import assert from "node:assert/strict";
import { cartAddSchema, catalogSchema, checkoutSchema, paymentAuthorizeSchema, productSchema, salesSchema } from "../src/lib/validation";
import { emptyAddress, localDestination } from "../src/lib/store";
import { hashPassword, verifyPassword } from "../src/server/password";
import { csvCell, salesRange } from "../src/server/services/admin";
import { decide } from "../src/server/services/payment";
import { sendConfirmation } from "../src/server/services/confirmation-email";
import { answerQuestion } from "../src/lib/help";

test("passwords are salted, verified, and rejected when incorrect or missing", async () => {
  const password = "TestPassword!123";
  const [first, second] = await Promise.all([hashPassword(password), hashPassword(password)]);
  assert.notEqual(first, second);
  assert.ok(!first.includes(password));
  assert.equal(await verifyPassword(password, first), true);
  assert.equal(await verifyPassword("different", first), false);
  assert.equal(await verifyPassword(password, undefined), false);
});

test("cart, catalogue, image and date inputs are validated", () => {
  assert.equal(cartAddSchema.safeParse({ productId: "one", quantity: -1 }).success, false);
  assert.equal(cartAddSchema.safeParse({ productId: "one", quantity: 1.5 }).success, false);
  assert.equal(catalogSchema.safeParse({ sort: "unknown" }).success, false);
  assert.equal(salesSchema.safeParse({ from: "2026-12-01", to: "2026-11-30" }).success, false);
  assert.equal(productSchema.shape.image.safeParse("javascript:alert(1)").success, false);
  assert.equal(productSchema.shape.image.safeParse("/images/laptop.jpg").success, true);
});

test("checkout requires a complete address and preset simulated card", () => {
  const address = { ...emptyAddress, name: "Test Buyer", line1: "100 Demo Lane", city: "Toronto", region: "ON", postal: "M5V 1A1" };
  const payload = { requestId: "00000000-0000-4000-8000-000000000001", expectedTotal: 4999, shipping: address, billing: address, payment: "visa", outcome: "approve" };
  assert.equal(checkoutSchema.safeParse(payload).success, true);
  assert.equal(checkoutSchema.safeParse({ ...payload, payment: "4111111111111111" }).success, false);
  assert.equal(checkoutSchema.safeParse({ ...payload, billing: { ...address, city: "" } }).success, false);
  assert.equal(checkoutSchema.parse(payload).outcome, "approve");
  assert.equal(checkoutSchema.parse({ ...payload, outcome: undefined }).outcome, "auto");
  assert.equal(checkoutSchema.safeParse({ ...payload, outcome: "maybe" }).success, false);
});

test("the payment service declines every third request unless a test result is forced", () => {
  const results = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => decide(n).approved);
  assert.deepEqual(results, [true, true, false, true, true, false, true, true, false]);
  assert.equal(decide(4).decidedBy, "every-third");
  assert.deepEqual(decide(3, "approve"), { approved: true, decidedBy: "forced-approve" });
  assert.deepEqual(decide(1, "decline"), { approved: false, decidedBy: "forced-decline" });
  assert.equal(paymentAuthorizeSchema.safeParse({ amount: 4999, card: "visa" }).success, true);
  assert.equal(paymentAuthorizeSchema.safeParse({ amount: 4999, card: "4111111111111111" }).success, false);
  assert.equal(paymentAuthorizeSchema.safeParse({ amount: 0, card: "visa" }).success, false);
  assert.equal(paymentAuthorizeSchema.safeParse({ amount: 49.99, card: "visa" }).success, false);
});

test("return destinations remain same-origin", () => {
  assert.equal(localDestination("/checkout"), "/checkout");
  for (const url of ["https://elsewhere.example", "//elsewhere.example", "//signal.example", "/\\elsewhere.example", "/\t/elsewhere.example"]) {
    assert.equal(localDestination(url), "/account");
  }
});

test("sales dates include the final UTC day and CSV escapes text safely", () => {
  const range = salesRange({ from: "2026-11-29", to: "2026-11-30" });
  assert.equal(range.from?.toISOString(), "2026-11-29T00:00:00.000Z");
  assert.equal(range.until?.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(csvCell('A "quoted" name'), '"A ""quoted"" name"');
  assert.equal(csvCell("=1+2"), "\"'=1+2\"");
});

test("the help assistant finds store topics and falls back for other questions", () => {
  assert.equal(answerQuestion("Why was my payment declined?").link?.href, "/cart");
  assert.equal(answerQuestion("Show me my receipt").link?.href, "/account");
  assert.equal(answerQuestion("Help me find a gaming mouse").link?.href, "/catalog");
  assert.equal(answerQuestion("What is the weather?").link, undefined);
});

test("order confirmations send a plain-text receipt with a stable idempotency key", async () => {
  const order = { id: "order-12345678", buyerName: "Demo Buyer", buyerEmail: "buyer@signal.example",
    total: 7998, items: [{ name: "Demo gear", price: 3999, quantity: 2 }] };
  const config = { key: "test-provider-key", from: "Store <orders@signal.example>" };
  await sendConfirmation(order, config, async (url, options) => {
    assert.equal(url, "https://api.resend.com/emails");
    assert.equal(options?.method, "POST");
    assert.equal(new Headers(options?.headers).get("Idempotency-Key"), "order-confirmation/order-12345678");
    const payload = JSON.parse(String(options?.body));
    assert.deepEqual(payload.to, [order.buyerEmail]);
    assert.match(payload.text, /2 × Demo gear.*\$79\.98/);
    assert.equal(payload.html, undefined);
    return new Response(null, { status: 200 });
  });
  await assert.rejects(sendConfirmation(order, config, async () => new Response(null, { status: 503 })), /did not accept/);
});

