# Signal Supply

**Live store** · [ecommercesystem-chi.vercel.app](https://ecommercesystem-chi.vercel.app/)

Signal Supply is an electronics store built for EECS 4413. It sells sample laptops, smartphones, audio gear, gaming accessories, wearables, and other electronics. Prices are displayed in Canadian dollars. Checkout uses simulated cards and payment outcomes.

## Run locally

Use Node.js 22 and a development PostgreSQL database. Copy `.env.example` to `.env` and configure it for that database. Then run:

```sh
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

Open [localhost:3000](http://localhost:3000). The seed creates sample products, stock levels, demo accounts, and historical orders. On Windows, use `npm.cmd` if PowerShell blocks the npm script wrapper.

## Store features

| Who | What they can do |
| --- | --- |
| Guest | Browse the catalogue, search by keyword, filter by category or brand, sort by price or name, and open product pages with images, descriptions, condition, and stock. Add, remove, or change quantities in the shopping bag and see totals update immediately. |
| Customer | Register, sign in, and manage profile details, saved addresses, and a demo payment method. Keep the bag across sign-ins, check out with saved or temporary details, and view itemized order history. Save items to a wishlist and write or update a five-star rating and review. |
| Administrator | Add, edit, and remove listings, adjust stock, view stock movements, and upload or replace product images. View and update customer accounts, inspect orders, and filter sales by customer, product, or date. View daily revenue charts and export sales as CSV or print them to PDF. |

The home page features in-stock best sellers and curated products. Product pages show related items and low-stock notices. The store-help assistant answers common questions and links to relevant pages. The optional Resend integration sends a plain-text receipt after an approved order when configured.

## Checkout and inventory

1. **Keep the bag through sign-in.** A guest can build a bag before signing in. On sign-in or registration, the server merges guest quantities into the saved customer bag.
2. **Confirm the order.** Checkout loads the saved shipping, billing, and demo payment choices. The customer can supply temporary details for the current order. The test outcome defaults to approval, and **Decline payment** exercises the failure path.
3. **Validate against current inventory.** The order repository locks the bag for the transaction, checks that products are active and in stock, and compares the current total with the submitted total.
4. **Handle the result.** A decline returns HTTP 402 with **Credit Card Authorization Failed.** and leaves the bag, stock, and order history intact. Approval conditionally decrements stock, creates the order and stock movement records, and clears the bag in one transaction. If stock or pricing changes during checkout, the transaction rolls back.
5. **Protect retries.** Each checkout includes a request ID. Repeating a successful request returns the original order. Customers can also opt in to administrator review of a decline. An administrator has 30 minutes to approve it, subject to the original bag and current inventory checks.

## Architecture

The application uses **Next.js App Router, React, TypeScript, Tailwind CSS, and Zod**. Vercel hosts the application, and **Prisma** connects it to **Neon PostgreSQL**. The UI and REST endpoints run in the same Next.js deployment. PostgreSQL stores catalogue, inventory, account, cart, and order data separately.

```mermaid
flowchart LR
    Browser["React views"] --> API["Next.js route handlers and controllers"]
    API --> Services["Identity, checkout, and reporting services"]
    API --> Repositories["DAO repositories"]
    Services --> Repositories
    Repositories --> Database["Neon PostgreSQL via Prisma"]
```

| Layer | Location | Responsibility |
| --- | --- | --- |
| Views | [src/app](src/app), [src/components](src/components) | Render the storefront, account pages, and admin dashboard. Handle navigation, forms, and immediate cart totals. |
| Controllers | [src/app/api](src/app/api), [src/server/controllers](src/server/controllers) | Expose JSON endpoints, validate input, enforce access, and translate results into HTTP responses. |
| Services | [src/server/services](src/server/services) | Coordinate authentication, cart identity, checkout, payment simulation, sales reporting, and order receipts. |
| Data access | [src/server/repositories](src/server/repositories) | Query and update data through Prisma and manage transactions and concurrency. |
| Storage | [prisma/schema.prisma](prisma/schema.prisma), [prisma/migrations](prisma/migrations) | Define the PostgreSQL schema, relationships, indexes, and migrations. |

The views and controllers provide the MVC separation. Repositories act as DAOs and keep database operations out of UI code. Controllers can call a repository directly for simple reads. Services coordinate operations with additional business rules.

### Database model

| Records | What they store |
| --- | --- |
| `User`, `Session` | Customer and admin roles, password hashes, saved profile data, and expiring session-token digests. |
| `Product`, `ProductImage`, `StockMovement` | Catalogue entries, optimized uploaded images, inventory counts, and stock adjustments. Prices are stored in integer cents. Removing a listing preserves its order and inventory history. |
| `CartLine` | One quantity per product and bag owner. Guest bags use a cookie-backed identity. Signed-in bags belong to the customer. |
| `Order`, `OrderItem` | The buyer, addresses, demo payment details, and item names, quantities, and prices at the time of the order. A unique customer and request ID pair prevents duplicate orders. |
| `Wishlist`, `Review`, `DeclinedPayment` | Per-product customer bookmarks and ratings, plus opt-in payment review requests and their eventual order links. |

### Authentication and payment data

Passwords are salted and hashed with scrypt. Sessions use random tokens in HTTP-only, SameSite cookies, with secure cookies on HTTPS. Admin routes check the role on the server, and customer order reads check ownership. The server maps preset demo card choices to a brand and last four digits. Checkout processes no real funds and stores no full card numbers or security codes.

### REST API overview

| Area | Routes |
| --- | --- |
| Catalogue | `GET /api/products`, `GET /api/products/featured`, `GET /api/products/:slug` |
| Shopping bag | `GET, POST /api/cart`, `PATCH, DELETE /api/cart/:id` |
| Authentication | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` |
| Account and orders | `GET, PATCH /api/account`, `GET /api/account/orders`, `GET /api/account/orders/:id` |
| Checkout | `POST /api/checkout` |
| Wishlist and reviews | `GET /api/account/wishlist`, `PUT, DELETE /api/account/wishlist/:id`, `PUT /api/products/:slug/review` |
| Admin inventory and images | `GET, POST /api/admin/products`, `PATCH, DELETE /api/admin/products/:id`, `GET /api/product-images/:slug` |
| Admin customers | `GET /api/admin/customers`, `GET, PATCH /api/admin/customers/:id` |
| Admin sales | `GET /api/admin/sales`, `GET /api/admin/sales/:id`, `GET /api/admin/sales/export` |
| Admin payment reviews | `GET /api/admin/payments`, `POST /api/admin/payments/:id/approve` |

## Testing and CI

The unit suite in [tests/core.test.ts](tests/core.test.ts) covers password handling, validation, simulated payments, redirect handling, sales reporting, store help, and receipt behavior. The [Playwright suite](tests/e2e) exercises the catalogue, account edits, checkout, competing orders, admin operations, and mobile and form behavior.

[Store CI](.github/workflows/ci.yml) runs on pull requests and branch pushes and can also be started manually. It installs dependencies, runs lint, TypeScript, and unit tests, then migrates and seeds a temporary PostgreSQL database, builds the application, and runs Playwright in Chromium. Failed browser runs can attach Playwright traces to the workflow run.

To run the checks locally:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Run the browser and API tests against a disposable, seeded database. The tests create accounts and orders and adjust inventory.
