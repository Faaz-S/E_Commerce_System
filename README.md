# Signal Supply

**Live store** · [ecommercesystem-chi.vercel.app](https://ecommercesystem-chi.vercel.app/)

Signal Supply is an electronics store built for EECS 4413. It sells sample laptops, smartphones, audio gear, gaming accessories, wearables, and other electronics. Prices are displayed in Canadian dollars. Checkout uses simulated cards and payment outcomes.

## Local Setup Guide

Follow these instructions to run Signal Supply locally on your computer.

### 1. Prerequisites

Install the following software:

- [Node.js 22](https://nodejs.org/en/download/archive/v22)
- [Git](https://git-scm.com/downloads)
- [Visual Studio Code](https://code.visualstudio.com/)

Verify your installations by opening a terminal and running:

```sh
node -v
npm -v
git --version
```

### 2. Clone the Repository

```sh
git clone https://github.com/Faaz-S/E_Commerce_System.git
cd E_Commerce_System
code .
```

Open a new terminal inside VS Code using **Terminal → New Terminal**.

### 3. Set Up the PostgreSQL Database

The application uses PostgreSQL hosted on Neon.

1. Visit [Neon](https://neon.com/) and create an account.
2. Create a new project named `signal-supply-local`.
3. Select an available database region.
4. Open the project dashboard and click **Connect**.
5. Enable connection pooling and copy the PostgreSQL connection string.
6. Disable connection pooling and copy the direct connection string.

The pooled connection string is used for application operations. The direct connection string is used for database migrations.

### 4. Configure Environment Variables

Create a `.env` file in the root directory by copying `.env.example`.

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

On macOS or Linux:

```sh
cp .env.example .env
```

Open `.env` and configure the following variables:

```env
DATABASE_URL="YOUR_POOLED_NEON_CONNECTION_STRING"
DIRECT_URL="YOUR_DIRECT_NEON_CONNECTION_STRING"

SEED_ADMIN_EMAIL="admin@signal.example"
SEED_ADMIN_PASSWORD="LocalAdmin!2026"

SEED_CUSTOMER_EMAIL="customer@signal.example"
SEED_CUSTOMER_PASSWORD="LocalCustomer!2026"

RESEND_API_KEY=
ORDER_EMAIL_FROM=
```

Replace the database connection placeholders with the complete connection strings copied from Neon.

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string used by the application |
| `DIRECT_URL` | Direct database connection used for Prisma migrations |
| `SEED_ADMIN_EMAIL` | Initial administrator account email |
| `SEED_ADMIN_PASSWORD` | Initial administrator account password |
| `SEED_CUSTOMER_EMAIL` | Initial customer account email |
| `SEED_CUSTOMER_PASSWORD` | Initial customer account password |
| `RESEND_API_KEY` | Optional API key for order confirmation emails |
| `ORDER_EMAIL_FROM` | Optional sender address for confirmation emails |

Custom seed account passwords must contain at least 12 characters. The example credentials above are intended for private local testing.

**Important:** Keep the `.env` file private and never commit database credentials or API keys to GitHub.

### 5. Install Dependencies

```sh
npm ci
```

This installs the project dependencies and automatically generates the Prisma database client.

### 6. Initialize the Database

Apply the database migrations:

```sh
npm run db:migrate
```

This creates the required database tables, relationships and constraints.

Populate the database with sample data:

```sh
npm run db:seed
```

The seed script creates:

- Sample electronics products and inventory
- Customer and administrator accounts
- Historical orders and sales
- Sample product reviews
- Inventory movement records

### 7. Start the Application

```sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

Keep the terminal running while using the application. Press `Ctrl + C` to stop the development server.

### 8. Demo Accounts

If you used the example environment variables above, you can sign in using the following accounts:

| Account | Email | Password |
| --- | --- | --- |
| Administrator | `admin@signal.example` | `LocalAdmin!2026` |
| Customer | `customer@signal.example` | `LocalCustomer!2026` |

The administrator dashboard is available at [http://localhost:3000/admin](http://localhost:3000/admin).

Customers may also create new accounts through the registration page.

## Optional Email Configuration

Signal Supply includes an optional Resend integration for sending order confirmation emails. All core application features work with email delivery disabled.

### 1. Create a Resend API Key

1. Visit [Resend](https://resend.com/) and create an account.
2. Open the **API Keys** section of the dashboard.
3. Click **Create API Key**.
4. Name the key `Signal Supply Local`.
5. Select **Sending access**.
6. Create and copy the API key.

### 2. Configure the Environment Variables

Update your `.env` file:

```env
RESEND_API_KEY="re_your_actual_api_key"
ORDER_EMAIL_FROM="Signal Supply <onboarding@resend.dev>"
```

The Resend testing sender is restricted to eligible test recipients. Use the email address associated with your Resend account when testing order confirmations.

### 3. Configure a Verified Sending Domain

To send confirmation emails to general customer email addresses:

1. Open the **Domains** section in Resend.
2. Add a domain that you control.
3. Configure the DNS records provided by Resend.
4. Wait for domain verification.
5. Update the sender address in `.env`.

For example:

```env
ORDER_EMAIL_FROM="Signal Supply <orders@yourdomain.com>"
```

See the [Resend documentation](https://resend.com/docs) for additional configuration details.

### 4. Test Email Delivery

Restart the application after updating the environment variables:

```sh
npm run dev
```

Register a customer with an eligible email address, add a product to the shopping bag and complete an approved simulated checkout.

The application attempts to send an order confirmation email containing the order reference, purchased items and total cost.

Email delivery is handled after the order is successfully recorded. An email delivery failure does not reverse the order or inventory changes.

## Running Automated Tests

The project includes unit tests, browser tests and automated GitHub Actions checks.

### Code Quality and Unit Tests

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

### Playwright Browser and API Tests

Install the Chromium browser:

```sh
npx playwright install chromium
```

Run the complete Playwright test suite:

```sh
npm run test:e2e
```

Use a disposable development database when running Playwright tests because the tests create accounts, orders and inventory changes.

## Troubleshooting

| Problem | Solution |
| --- | --- |
| Node.js or npm is not recognized | Install Node.js and restart the terminal. |
| PowerShell blocks npm scripts | Replace `npm` with `npm.cmd`. |
| Products are missing | Verify the database connection and run the migrations and seed script. |
| Database authentication fails | Copy the complete connection strings again from Neon. |
| Administrator login fails | Verify the seed credentials. Existing account passwords are preserved when reseeding. |
| Port 3000 is unavailable | Use the alternative port displayed in the terminal. |
| Confirmation emails are missing | Verify the Resend API key, sender address and recipient restrictions. |

## Quick Start

Once the required software and environment variables have been configured, run:

```sh
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

After completing the initial setup, subsequent development sessions normally only require:

```sh
npm run dev
```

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
