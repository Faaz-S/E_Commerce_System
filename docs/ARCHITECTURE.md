# Architecture

Signal Supply uses a single Next.js deployment with a separate PostgreSQL database. React views use the same JSON API available to HTTP clients. The admin layout also checks the active session on the server before rendering its pages.

```mermaid
flowchart LR
  UI["React views and shared cart state"] --> API["Next.js REST route handlers"]
  API --> C["Controllers and Zod validation"]
  C --> S["Identity, commerce and sales services"]
  C --> DAO["Prisma repositories"]
  S --> DAO
  DAO --> DB["PostgreSQL"]
```

| Layer | Location | Responsibility |
| --- | --- | --- |
| View | `src/app`, `src/components` | Navigation, forms, instant cart totals, order views and dashboard charts |
| Controller | `src/app/api`, `src/server/controllers` | Route contracts, request validation, authentication checks, HTTP status and response bodies |
| Model and services | `src/server/services`, `src/server/password.ts` | Session and cart identity, payment simulation, checkout orchestration and sales reporting |
| DAO | `src/server/repositories` | Prisma lookups, joins, writes and PostgreSQL transactions |
| Storage | `prisma/schema.prisma`, `prisma/migrations` | PostgreSQL schema, indexes, constraints and relations |

## Data model

- **User and Session** hold roles, password hashes, optional saved shipping and billing addresses, a demo card choice, and expiring session-token digests.
- **Product and StockMovement** hold the catalogue, prices in integer cents and inventory history. Removing a product hides it from the store and preserves its inventory and order history.
- **CartLine** is unique by owner and product. A guest owner uses the digest of an opaque cart cookie. A signed-in owner uses the customer ID. Login merges guest quantities into the saved cart.
- **Order and OrderItem** preserve customer, address, demo payment, price, product name and quantity at checkout. A unique request ID per user makes retries safe.
- **Wishlist and Review** each have a customer/product composite key. Customers can update their own rating and review.
- **ProductImage** holds one optimized WebP per uploaded product. Product queries keep image content separate and return a stable delivery URL.
- **DeclinedPayment** records a requested demo payment review, its bag fingerprint, and the resulting order ID if approved or retried.
- **PaymentAuthorization** logs every request to the mock payment service: amount, demo card, result and which rule decided it. Its auto-increment ID is the request number used by the decline-every-3rd rule.

## Checkout and stock

The commerce service maps the selected demo card to a brand and last four. The DAO starts a transaction and takes a transaction-scoped lock for the cart. It returns the original order for a repeated request ID. It reads the current cart and stock, then calls the mock payment service (`src/server/services/payment.ts`) inside the same transaction. The service declines every third payment request unless the tester forces a result. A decline returns HTTP 402 and leaves the cart, stock and order history unchanged; only the payment request record is kept. The same service is exposed as a REST endpoint, `POST /api/payments/authorize`.

For approval, a conditional SQL update for each product requires an active listing, unchanged price during the transaction and sufficient stock. The repository acquires row locks in product ID order. It then writes the order and stock movements and clears the cart in the same transaction. An error rolls those operations back together. Inventory edits also take a product row lock to keep adjustment records consistent.

A customer can request review of a declined demo payment. The decline commits a review record while leaving inventory and the cart intact. Admin approval within 30 minutes enters the same checkout transaction and additionally verifies the original bag fingerprint. The original checkout request ID makes approval and buyer retry resolve to one order. After a successful commit, the optional Resend integration sends the receipt with a stable idempotency key.

## REST routes

| Resource | Methods and paths |
| --- | --- |
| Public store | `GET /api/products`, `GET /api/products/featured`, `GET /api/products/:slug` |
| Cart | `GET, POST /api/cart`, `PATCH, DELETE /api/cart/:id` |
| Identity | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` |
| Account | `GET, PATCH /api/account`, `GET /api/account/orders`, `GET /api/account/orders/:id` |
| Checkout | `POST /api/checkout` |
| Payment service | `POST /api/payments/authorize` |
| Wishlist and reviews | `GET /api/account/wishlist`, `PUT, DELETE /api/account/wishlist/:id`, `PUT /api/products/:slug/review` |
| Admin inventory | `GET, POST /api/admin/products`, `PATCH, DELETE /api/admin/products/:id` |
| Admin customers | `GET /api/admin/customers`, `GET, PATCH /api/admin/customers/:id` |
| Admin sales | `GET /api/admin/sales`, `GET /api/admin/sales/:id`, `GET /api/admin/sales/export` |
| Admin payment reviews | `GET /api/admin/payments`, `POST /api/admin/payments/:id/approve` |
| Uploaded images | `GET /api/product-images/:slug`; multipart create or replace through the admin product endpoints |

Passwords use salted scrypt hashes. Sessions use random tokens in HTTP-only, SameSite cookies and secure cookies on HTTPS. The API validates mutation origins when present and checks authorization and ownership on protected reads and writes. The checkout API accepts a preset demo card key and an optional forced test outcome. Sales date filters and chart buckets use UTC. Customer-facing order dates display in Toronto time.

