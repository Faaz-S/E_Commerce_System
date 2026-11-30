# Design: shopping cart, ordering and payment

This section covers the shopping cart, checkout and ordering, and the mock payment service. It describes how these parts are structured, the key decisions behind them, and how they are tested. The endpoint inputs, outputs and errors are listed in the [API contract](API_CONTRACT.md).

## 1. Responsibilities

| Component | Responsibility |
| --- | --- |
| Shopping cart | Keep a cart for guests and signed-in customers, add, change and remove items, reject quantities above stock, return line totals and the amount due, and keep the cart across login and logout |
| Ordering (checkout) | Require a customer account, accept saved or one-time addresses and a demo card, re-check stock and the total, run the payment, then save the order, reduce stock, empty the cart and return an order summary |
| Payment service | Stand in for a card processor: approve or decline each payment request, decline every 3rd one, and log every request |

## 2. Layers

The project follows MVC with a DAO layer. Each request passes through the same layers in order, and each layer only calls the one below it.

| Layer | Files | What it does here |
| --- | --- | --- |
| **View** | `src/components/shop.tsx`, `src/components/checkout.tsx` | `ShopProvider` holds the cart in React state and updates the total immediately, then replaces it with the server's response. `CartView` and `CheckoutForm` render the pages and call the REST API. |
| **Controller** | `src/app/api/...` route files, `src/server/controllers/cart.ts`, `src/server/controllers/payments.ts` | Map each HTTP route to a handler, check who is signed in, validate the JSON body with Zod, and turn errors into HTTP status codes. |
| **Model: services** | `src/server/services/commerce.ts`, `payment.ts`, `identity.ts` | Business rules: cart totals, the checkout process, the payment rule, and which cart belongs to the caller. |
| **Model: DAO** | `src/server/repositories/cart.ts`, `orders.ts`, `payments.ts` | All database access through Prisma, including the transactions and locks. No other layer runs queries. |
| **Storage** | `prisma/schema.prisma`, PostgreSQL | Tables, keys, constraints and indexes |

## 3. Class diagram

![Class diagram for cart, ordering and payment](diagrams/cart-checkout-payment-classes.png)

The code is written as TypeScript modules rather than classes, so each box in the diagram is one module and its exported functions. Stereotypes show the layer. Arrows show which module calls which. The diagram source is [cart-checkout-payment-classes.mmd](diagrams/cart-checkout-payment-classes.mmd), and an [SVG version](diagrams/cart-checkout-payment-classes.svg) is available for the report.

Key points:

- **`CartController`** handles the four cart routes and `POST /api/checkout`. It asks `IdentityService` whose cart it's working with, uses `CartRepository` for simple cart changes, and passes checkout to `CommerceService`.
- **`CommerceService.checkout`** is the single entry point for placing an order. It builds the purchase details, then hands `OrderRepository` a `charge` function that calls `PaymentService` inside the order transaction.
- **`PaymentService`** has two parts. `decide()` is a pure function holding the approve/decline rule. `authorizePayment()` records the request through `PaymentRepository` and applies the rule. `PaymentController` exposes the same service as `POST /api/payments/authorize`.
- **`OrderRepository`** owns the checkout transaction. It locks the cart, re-checks stock, calls the payment, then writes the order and updates stock. It reuses `CartRepository` to lock, read and clear the cart.
- **`IdentityService.signIn`** calls `CartRepository.mergeCarts`, so a guest's cart moves into the account on login or registration.

## 4. Data model

![Data model for cart, ordering and payment](diagrams/cart-checkout-payment-data.png)

- **CART_LINE** has a two-part key: the cart owner and the product. The owner is either `guest:<hash of a cookie token>` or `user:<account id>`, so guests and customers share one table and one set of code. A product can only appear once per cart.
- **ORDER** and **ORDER_ITEM** copy the buyer, addresses, card brand and last 4 digits, and each item's name and price at the time of purchase. Later price changes or product removals don't alter past orders. `(userId, requestId)` is unique, which makes a repeated checkout request return the original order instead of creating a second one.
- **STOCK_MOVEMENT** records each stock change, including "Order placed", for the admin's inventory history.
- **PAYMENT_AUTHORIZATION** logs every request to the payment service. Its auto-increment `id` is the request number that the every-3rd rule uses.
- **DECLINED_PAYMENT** supports the admin-review bonus. It stores a declined checkout and a hash of the cart, so an admin's approval only goes through if the cart hasn't changed.

Money is stored in integer cents (CAD) everywhere to avoid floating-point rounding errors.

## 5. Checkout flow

![Checkout sequence](diagrams/checkout-sequence.png)

Checkout runs as one database transaction:

1. Lock the cart with a PostgreSQL advisory lock, so two checkouts of the same cart can't run at once.
2. If an order with this `requestId` already exists, return it. This covers a double-click or a retried request.
3. Read the cart and products. Every line must still be on sale and in stock, and the total must equal the `expectedTotal` the user saw.
4. Call the payment service. A decline returns 402. The transaction commits only the payment record (plus a review request, if the customer allowed admin review), so the cart, stock and history are unchanged and the user can try again.
5. For each product, run `UPDATE … SET stock = stock - qty WHERE stock >= qty AND price = <price read in step 3>`. If any update matches no row, another order took the stock first, and the whole transaction rolls back with a 409.
6. Insert the order, its items and the stock movements, then empty the cart and commit.

## 6. Payment service

The assignment asks for a simple mock payment that accepts or denies requests. Our rule is to **decline every 3rd payment request**:

```ts
export function decide(requestNumber: number, testOutcome?: TestOutcome) {
  if (testOutcome === "approve") return { approved: true, decidedBy: "forced-approve" };
  if (testOutcome === "decline") return { approved: false, decidedBy: "forced-decline" };
  return { approved: requestNumber % DECLINE_EVERY !== 0, decidedBy: "every-third" };
}
```

- **The request number comes from the database**, not a variable in memory. The store runs on Vercel, where each request can be handled by a different server instance, and an in-memory counter would reset or diverge between them. PostgreSQL's auto-increment is shared by every instance and stays correct when requests arrive at the same time.
- **`testOutcome` forces a result**, the way real processors provide test card numbers. The automated tests and the demo use it to get a known result regardless of where the counter is. The checkout page defaults to letting the service decide.
- **Checkout calls the service in code, inside its transaction.** This way a payment is only attempted after stock and the total are confirmed, and the payment record is saved atomically with the order. The same service is also published as a REST endpoint, `POST /api/payments/authorize`, so it can be tested on its own. Moving it to a separate deployment would only require replacing the `authorizePayment` call in `CommerceService` with an HTTP request to that endpoint.
- **No real card data is accepted.** The API only accepts the preset demo cards `"visa"` and `"mastercard"`, and validation rejects anything else, including real card numbers.

## 7. Design patterns

| Pattern | Where | Why |
| --- | --- | --- |
| MVC | Views, controllers and model as in [section 2](#2-layers) | Keeps the UI, the HTTP handling and the business rules separate, so each can change on its own |
| DAO | `CartRepository`, `OrderRepository`, `PaymentRepository` | All queries and transactions live in one layer. Services work with plain function calls and never write SQL. |
| Facade | `CommerceService.checkout` | One call hides the cart lookup, the order transaction and the payment from the controller |
| Singleton | `src/server/db.ts` | One shared Prisma client (and its connection pool) per server process. In development it is kept on `globalThis` so hot reloads don't open new connections. |
| Decorator-style wrapper | `endpoint()` in `src/server/http.ts` | Every handler is wrapped with the same cross-origin check and error-to-status mapping, so individual handlers don't repeat it |
| Idempotency key | `requestId` on checkout | A retried or double-submitted checkout returns the same order instead of charging twice |

## 8. Robustness

| Problem | How it's handled |
| --- | --- |
| Quantity above stock | Rejected when adding or raising a quantity (409, "Only N units of … remain in stock."). Lowering a quantity is always allowed. Checkout checks again because stock can change after items are added. |
| Two buyers want the last unit | Conditional stock update inside a transaction. Exactly one succeeds, and the other gets a 409. Rows are locked in product ID order to avoid deadlocks. |
| Price or stock changed after the page loaded | `expectedTotal` must match, or checkout returns 409 and the page reloads the cart |
| Double submit or network retry | The same `requestId` returns the existing order |
| Declined payment | 402 "Credit Card Authorization Failed." The cart, stock and history are untouched, and the user can retry or leave. |
| Bad input | Zod validation on every body (400). A non-JSON body gets 415, and an unknown product gets 404. |
| Not signed in, or wrong role | 401 for guests at checkout, 403 for admins placing orders or customers calling admin routes |
| Requests from other websites | Mutating requests whose `Origin` names a different host are rejected (403) |

## 9. Testing

| Suite | What it covers | Result |
| --- | --- | --- |
| Unit tests (`tests/core.test.ts`) | Checkout validation, the payment rule (`decide` over requests 1–9 and forced results), payment request validation | 8 of 8 passing (whole project) |
| Browser and HTTP tests (`tests/e2e/store.spec.ts`, Playwright) | Full cart-to-order flow in a real browser, competing buyers for the last unit, the payment service's every-3rd pattern, and a checkout that is declined and then approved on retry | 10 of 10 scenarios passing (whole project) |
| curl script (`tests/api/curl-tests.sh`) | Every cart, checkout and payment endpoint, including over-stock and payment denial | 61 of 61 checks passing |
| Postman collection (`tests/api/`) | The same scenarios, runnable in Postman or Newman | 106 of 106 assertions passing |

All suites ran against a local PostgreSQL database with the project's migrations and seed data applied.

## 10. Limitations

- The decline counter is shared by every customer, so whether a particular checkout is a "3rd request" depends on everyone else's traffic. A real processor would decide from the card and account instead. For the assignment, a shared, predictable counter is easier to demonstrate.
- Guest carts are kept for the 30-day life of their cookie, and abandoned ones are not cleaned up yet. A scheduled job could delete guest cart lines older than 30 days.
