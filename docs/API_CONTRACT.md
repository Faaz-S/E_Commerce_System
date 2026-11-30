# API contract: cart, checkout and payment

This document lists every endpoint for the shopping cart, checkout and payment flow, with its inputs, outputs and errors. It describes the code in `src/server/controllers/cart.ts`, `src/server/controllers/payments.ts` and `src/server/controllers/account.ts`, with request rules taken from `src/lib/validation.ts`. The payment rule itself lives in `src/server/services/payment.ts`.

## Conventions

| Topic | Rule |
| --- | --- |
| Base URL | `http://localhost:3000` locally, or the Vercel production URL |
| Request bodies | JSON with `Content-Type: application/json`. Any other content type returns `415`. |
| Money | Integer **cents in CAD**. `119900` means $1,199.00. |
| IDs | Strings of 1–64 characters (Prisma `cuid`s in practice) |
| Errors | Every error response has the body `{ "error": "Human-readable message" }`. A validation error names the field, e.g. `"shipping.city: City is required."` |
| Caching | Every response sends `Cache-Control: no-store`. |
| Origin check | `POST`, `PATCH`, `PUT` and `DELETE` requests return `403 Request origin is not allowed.` when the `Origin` header names a different host, or when `Sec-Fetch-Site` is `cross-site`. curl and Postman send no `Origin` by default, so they pass. |

### Who owns the cart (cookies)

| Cookie | Set by | Purpose |
| --- | --- | --- |
| `signal_cart` | The first `GET` or `POST /api/cart` from a guest | Opaque 64-character hex token that identifies a guest cart. HTTP-only, kept for 30 days. |
| `signal_session` | `POST /api/auth/login` or `POST /api/auth/register` | Session token for a signed-in user. HTTP-only, kept for 7 days. |

- A signed-in request always uses the account's cart. Otherwise the `signal_cart` cookie selects the guest cart.
- When a guest signs in or registers, the guest cart is **merged** into the account's saved cart. Quantities of the same product are added together, up to 99. The `signal_cart` cookie is then cleared.
- The account cart is stored in the database, so it survives logout and comes back on the next login.

### Shared response shapes

**`Cart`** is returned by every cart endpoint.

```json
{
  "items": [
    {
      "product": {
        "id": "cm4x…", "slug": "zenbook-14-oled", "name": "Zenbook 14 OLED",
        "brand": "ASUS", "category": "Laptops", "description": "…", "quality": "New",
        "image": "/images/laptop2.jpg", "price": 119900, "stock": 4,
        "featured": false, "active": true
      },
      "quantity": 2
    }
  ],
  "count": 2,
  "total": 239800
}
```

- `count` is the total number of units across all lines.
- `total` is the amount due: the sum of `price × quantity` over all lines. The line total for one item is `product.price × quantity`.
- If a product has been removed from the store, its line stays in the cart with `active: false` and `stock: 0` so the UI can flag it.
- Lines are ordered by product ID. The `product` object can carry extra database fields such as `createdAt`. Clients should ignore fields they don't use.

**`Address`**

| Field | Type | Rule |
| --- | --- | --- |
| `name` | string | Required, at most 100 characters |
| `line1` | string | Required, at most 100 |
| `line2` | string | Optional, at most 100. Send `""` when empty. |
| `city` | string | Required, at most 100 |
| `region` | string | Required, at most 100 (province, state or region) |
| `postal` | string | Required, at most 20 |
| `country` | string | Required, at most 60 |

**`Order`**

```json
{
  "id": "cm4y…",
  "buyerName": "Demo Customer", "buyerEmail": "customer@signal.example",
  "createdAt": "2026-11-30T15:20:11.000Z",
  "total": 239800,
  "shipping": { "name": "…", "line1": "…", "line2": "", "city": "Toronto", "region": "ON", "postal": "M3J 1P3", "country": "Canada" },
  "billing":  { "…": "same Address shape" },
  "payment": { "brand": "Visa", "last4": "4242" },
  "confirmationSentAt": null,
  "items": [
    { "id": "…", "productId": "cm4x…", "name": "Zenbook 14 OLED", "price": 119900, "quantity": 2 }
  ]
}
```

Order items keep the product name and price **at the time of purchase**, so later price changes don't alter past orders.

---

## Cart endpoints

### `GET /api/cart`: view the cart

| | |
| --- | --- |
| Auth | None. Works for guests and signed-in users. |
| Request | No body |
| `200` | `Cart` |

A guest with no `signal_cart` cookie gets an empty cart and a new `signal_cart` cookie.

### `POST /api/cart`: add an item

| | |
| --- | --- |
| Auth | None |
| Body | `{ "productId": string, "quantity": integer 1–99 }` |
| `201` | The updated `Cart` |

Adding a product that is already in the cart **increases** its quantity by `quantity`.

| Error | When |
| --- | --- |
| `400` | Missing or invalid `productId` or `quantity` |
| `404 This product is no longer available.` | The product doesn't exist or was removed |
| `409 Only N units of <name> remain in stock.` | The new quantity would exceed the stock level |
| `409 The cart limit is 99 units per product.` | The new quantity would exceed 99 |

### `PATCH /api/cart/:productId`: change an item's quantity

| | |
| --- | --- |
| Auth | None. Uses the caller's cart. |
| Path | `productId`, the product's ID (not a cart-line ID) |
| Body | `{ "quantity": integer 1–99 }`, the **new** quantity, not a change amount |
| `200` | The updated `Cart` |

| Error | When |
| --- | --- |
| `400` | Invalid `quantity`. To remove an item, use `DELETE` instead of sending 0. |
| `404 This item is no longer in your cart.` | The product isn't in this cart, or the caller has no cart yet |
| `404 This product is no longer available.` | The product was removed from the store |
| `409 Only N units of <name> remain in stock.` | The quantity is being **raised** above stock. Lowering it is always allowed, even when the cart already holds more than is in stock. |
| `409 The cart limit is 99 units per product.` | The quantity is being raised above 99 |

### `DELETE /api/cart/:productId`: remove an item

| | |
| --- | --- |
| Auth | None |
| Path | `productId` |
| `200` | The updated `Cart` |

Removing a product that isn't in the cart is not an error. The current cart is returned unchanged.

---

## Checkout endpoint

### `POST /api/checkout`: confirm an order and run the payment

| | |
| --- | --- |
| Auth | Signed-in **customer** (`signal_session` cookie) |
| `201` | `{ "id": "<orderId>" }`. Fetch the order summary with `GET /api/account/orders/:id`. |

**Body**

| Field | Type | Rule |
| --- | --- | --- |
| `requestId` | string | A UUID made by the client **once per checkout attempt**, e.g. `crypto.randomUUID()`. Resending the same `requestId` returns the original order instead of charging twice. |
| `expectedTotal` | integer | The cart `total` in cents that the user saw. If the cart total has since changed, the order is rejected. |
| `shipping` | `Address` | The saved address, or a one-time address for this order only. Sending a one-time address does **not** change the saved profile. |
| `billing` | `Address` | Same as above |
| `payment` | `"visa"` or `"mastercard"` | A preset demo card. `visa` is stored as Visa •••• 4242 and `mastercard` as Mastercard •••• 5556. No real card numbers are accepted or stored. |
| `outcome` | `"auto"`, `"approve"` or `"decline"` | Optional, default `"auto"`. `auto` lets the payment service's rule decide (every 3rd payment request is declined). `approve` and `decline` force a result for testing. |
| `allowAdminReview` | boolean | Optional, default `false`. When the payment is declined, `true` lets an admin approve the order within 30 minutes. |

Example:

```json
{
  "requestId": "6f1c8a2e-3b7d-4d61-9a55-0c2f6e7b9d10",
  "expectedTotal": 239800,
  "shipping": { "name": "Demo Customer", "line1": "4700 Keele St", "line2": "", "city": "Toronto", "region": "ON", "postal": "M3J 1P3", "country": "Canada" },
  "billing":  { "name": "Demo Customer", "line1": "4700 Keele St", "line2": "", "city": "Toronto", "region": "ON", "postal": "M3J 1P3", "country": "Canada" },
  "payment": "visa"
}
```

**What happens, in one database transaction**

1. The cart is locked so two checkouts for the same cart can't run at once.
2. If an order with this `requestId` already exists, that order is returned.
3. Every line is checked again: the product must still be on sale and have enough stock. The cart total must equal `expectedTotal`.
4. The payment service is called (see [Payment service](#payment-service)) and its request is recorded in the same transaction. A decline stops here, and nothing else changes apart from that record.
5. Stock is reduced for each product with a conditional update (`stock >= quantity` and the price unchanged). This is what stops two buyers from both getting the last unit.
6. The order and its items are saved, stock movements are recorded and the cart is emptied.
7. After the commit, a confirmation email is sent if email is configured.

| Status | Body | When |
| --- | --- | --- |
| `201` | `{ "id": "…" }` | Payment approved and order created |
| `400` | `{ "error": "<field>: <message>" }` | Invalid body |
| `401` | `Please sign in to continue.` | Not signed in. The UI sends the user to sign in or register, and the cart is kept. |
| `402` | `Credit Card Authorization Failed.` | Payment declined. The cart, stock and purchase history are **unchanged**, so the user can try again or leave. |
| `403` | `You do not have access to this action.` | Signed in as an admin, not a customer |
| `409` | `Your cart is empty.` | Nothing to buy |
| `409` | `There is insufficient stock for <name>. Update your cart and try again.` | A line now asks for more than is in stock |
| `409` | `Your bag total changed. Review the updated total and try again.` | Prices or quantities changed since the user loaded the page |
| `409` | `Stock or price changed for <name>. Review your cart and try again.` | Another order took the stock during this checkout |
| `409` | `The store is busy. Please try again.` | Database lock timeout |
| `415` | `Send data as JSON.` | Wrong content type |

To retry after a `402`, the client can resend with the same `requestId`. The UI keeps it for the whole page visit. With `outcome: "auto"`, the retry is a new payment request, so a decline from the every-3rd rule is followed by an approval when the user tries again.

---

## Payment service

The mock payment service stands in for a real card processor. Checkout calls it directly in code, and this endpoint exposes the same service over REST so it can be tested on its own with curl or Postman.

**The rule:** each payment request gets the next request number from the database (the `PaymentAuthorization` table's auto-increment ID). Requests 3, 6, 9 and so on are declined, and all the others are approved. A `testOutcome` overrides the rule, the way test card numbers do on a real processor. The counter is shared, so calls to this endpoint and checkouts both move it.

### `POST /api/payments/authorize`: authorize a payment

| | |
| --- | --- |
| Auth | Any signed-in account. This stops anonymous traffic from moving the counter. |

**Body**

| Field | Type | Rule |
| --- | --- | --- |
| `amount` | integer | Amount in cents, at least 1 |
| `card` | `"visa"` or `"mastercard"` | A preset demo card. Real card numbers are rejected with `400`. |
| `testOutcome` | `"approve"` or `"decline"` | Optional. Forces the result and skips the every-3rd rule. |

**Response**

| Status | Body | When |
| --- | --- | --- |
| `201` | `{ "authorizationId": 7, "approved": true, "decidedBy": "every-third", "message": "Approved" }` | Approved |
| `402` | `{ "error": "Credit Card Authorization Failed.", "authorizationId": 9, "approved": false, "decidedBy": "every-third", "message": "Credit Card Authorization Failed." }` | Declined |
| `400` | `{ "error": "…" }` | Invalid body |
| `401` | `Please sign in to continue.` | Not signed in |

`decidedBy` is `"every-third"` when the rule decided, or `"forced-approve"` / `"forced-decline"` when `testOutcome` was sent.

---

## Order summary and purchase history

These belong to the account module, but checkout depends on them for the order summary page.

### `GET /api/account/orders/:id`: one order

| | |
| --- | --- |
| Auth | Signed-in customer. Only their own orders are returned. |
| `200` | `{ "order": Order }` |
| `401` / `403` | Not signed in / not a customer |
| `404 Order not found.` | No such order, or it belongs to someone else |

### `GET /api/account/orders`: purchase history

| | |
| --- | --- |
| Auth | Signed-in customer |
| `200` | `{ "orders": Order[] }`, newest first |

---

## Payment review endpoints (admin bonus)

When a declined checkout had `allowAdminReview: true`, the decline is recorded so an admin can approve it later.

### `GET /api/admin/payments`: list declined payments

| | |
| --- | --- |
| Auth | Admin |
| `200` | `{ "attempts": [ { "id", "buyerName", "buyerEmail", "payment": { "brand", "last4" }, "total", "createdAt", "orderId", "approvedByAdmin", "status" } ] }` |

Returns the 50 most recent attempts, newest first. `status` is one of `"Pending"`, `"Expired"` (more than 30 minutes old), `"Approved by admin"` or `"Retried by customer"`.

### `POST /api/admin/payments/:id/approve`: approve a declined payment

| | |
| --- | --- |
| Auth | Admin |
| Body | None |
| `200` | `{ "id": "<orderId>" }` |

Runs the same checkout transaction as `POST /api/checkout` and skips the payment step. Approving the same attempt twice returns the same order.

| Error | When |
| --- | --- |
| `401` / `403` | Not signed in / not an admin |
| `404 The requested record is unavailable.` | Unknown attempt ID |
| `409 This review expired. Ask the customer to submit a new checkout.` | More than 30 minutes have passed |
| `409 The customer's bag changed. Ask them to submit a new checkout.` | The customer changed their cart after the decline |
| `409` stock errors | Same as checkout |

---

## Related identity endpoints

These are owned by the identity module. They're listed because checkout requires sign-in and they merge the guest cart.

| Endpoint | Body | Success | Cart effect |
| --- | --- | --- | --- |
| `POST /api/auth/login` | `{ "email", "password" }` | `200 { "ok": true }`, sets `signal_session` | Merges the guest cart into the account cart |
| `POST /api/auth/register` | `{ "name", "email", "phone", "password" (8+ characters), "shipping": Address \| null, "billing": Address \| null, "payment": "visa" \| "mastercard" \| null }` | `201 { "ok": true }`, sets `signal_session` | Merges the guest cart into the new account |
| `POST /api/auth/logout` | None | `200 { "ok": true }` | The account cart stays saved for the next login |
| `GET /api/account` | None | `200 { "user": User \| null }` | Loads the saved `shipping`, `billing` and `payment` to prefill checkout |
