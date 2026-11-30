# Feature checklist

Source reviewed against all eight pages of [Description.pdf](Description.pdf), including the red requirements on pages 4–5. The notes link features to the unit suite in [core.test.ts](../tests/core.test.ts) and the browser and HTTP suite in [store.spec.ts](../tests/e2e/store.spec.ts).

## Local verification

- A clean `npm ci`, production build, TypeScript check and ESLint passed on Node.js 22. The npm audit reported zero vulnerabilities.
- All seven unit tests and nine Playwright scenarios passed. The browser suite ran in Chrome against the production build and a disposable PostgreSQL 17 database.
- Bonus verification covered chatbot responses, print layout, product upload and replacement, and payment approval with consent, unchanged bag checks, and idempotency. The confirmation email request was tested with a mock provider.
- The initial migration applied on a clean database. Two seed runs completed successfully. Desktop and mobile checks loaded the storefront photos and exercised catalogue navigation at mobile width.

## Required application features

| Requirement | Implementation | Verification |
| --- | --- | --- |
| MVC separation, REST API, DAO and database | View, controller, service and repository modules. Prisma schema and migrations persist the store in PostgreSQL. | Production build, clean migration, repeat seed and HTTP tests |
| Input handling and backend test cases | Zod validation, user-facing errors, HTTP status codes and browser and API assertions. | Unit suite, Playwright suite, and the [curl script and Postman collection](../tests/api/README.md) for cart, checkout and payment |
| Customer registration, sign-in and sign-out | Password hashing, expiring sessions, and registration that collects saved addresses and a demo payment choice when entered from checkout. | Password unit tests and checkout and session scenarios |
| Editable customer profile and purchase history | Name, email, phone, shipping, billing and demo payment fields. Account links to itemized order details. | Customer profile save, checkout and history scenario |
| Public catalogue and product images | Database-backed products, category and brand navigation, image links, detail pages showing brand, condition, description, price and exact stock. | Catalogue and mobile scenarios |
| Search, filters and sorting | Category and brand filters, product/type/brand/description keyword search, price both ways and alphabetical name sorting. | Catalogue browser and API scenario |
| Guest and signed-in carts | Add, remove, raise or lower quantities, instant totals, shopping navigation and checkout entry. | Checkout scenario holds the HTTP response to check the immediate total |
| Checkout requires sign-in and retains guest selection | Guest login and registration links return to checkout. Guest and saved carts merge on authentication. | Checkout registration and independent guest/saved cart merge scenarios |
| Saved and temporary checkout details | Prefilled saved addresses and preset card, alternate shipping, billing and payment selection, and a confirmation button. | Checkout scenario tests a temporary address and card and verifies the saved address stays intact |
| Authorization success and rejection | Preset test card. The payment service declines every third request, or a tester can force approval or decline. Rejection shows **Credit Card Authorization Failed.**, preserves the bag and leaves stock and history intact. | Unit and checkout scenarios |
| Inventory validation, stock deduction and order history | Atomically decreases stock and records the order, item and stock snapshots, clears the cart and shows confirmation. Displays an error when quantities or prices change. | Simultaneous checkout test and browser order confirmation |
| Administrator authentication and authorization | Admin layout guard and independent authorization checks on all admin APIs. | Guest, customer and administrator access scenarios |
| Sales history, filters and order detail | Filter by customer, product and UTC date. Individual order details show buyer, item price, quantity, and address and payment snapshots. | Admin sales browser and API scenario |
| Inventory and product maintenance | Create, edit, adjust stock and remove products. View recent inventory changes. Removal preserves prior sales references. | Admin browser scenario and concurrent inventory tests |
| Customer administration | List customers, view account details and orders, and edit customer information. | Admin customer browser scenario |

## Bonus features

| Feature | Status and verification |
| --- | --- |
| Persistent shopping cart across login sessions | Implemented. Browser logout and login and independent-session quantity merge covered. |
| Wishlist | Implemented. Add, view and remove covered in the customer scenario. |
| Five-star reviews | Implemented. Customer writes or edits one rating and review per item. Customer scenario verifies a submitted review appears. |
| Low-stock warnings | Implemented. Inventory of five or fewer displays a warning. Customer scenario checks the exact message before purchase. |
| Featured and related products | Implemented. Homepage uses current in-stock best sellers and curated products. Details show products from the same category. |
| Admin sales charts | Implemented. Daily revenue chart and order, revenue and unit summaries use filtered sales. Admin browser scenario opens the chart. |
| Product image management | Bundled paths, HTTPS URLs, and direct JPEG, PNG or WebP upload and replacement from the inventory form. PostgreSQL stores the processed image. |
| Sales report export | Downloadable CSV and print layout with browser Save as PDF. |
| Store-help chatbot | Rule-based answers and links for the catalogue, cart, checkout, order history, and customer accounts. |
| Order confirmation email | Optional Resend integration sends a plain-text receipt after an approved order. Configure a provider key and verified sender to deliver messages. |
| Payment as a separate REST service | Implemented. `POST /api/payments/authorize` runs the mock processor, which declines every third request and logs each one. Checkout uses the same service. Unit test covers the rule; the browser and HTTP suite covers the endpoint and a declined-then-retried checkout. |
| Review and approve declined payments | Customers opt in. Admin approval checks review age, the original bag, current pricing, and stock before atomically creating one order. |
| Recent stock movement history | Implemented. Seed, admin updates and approved purchases record deltas. Admin browser scenario opens the history. |

## Deployment and submission

- [x] Source, environment template, migration, seed data, and local and Vercel setup instructions.
- [x] Neon migration and seed verified. The local production build showed 12 products and four sample orders. Chrome verified both sign-ins and the customer restriction on admin sales.
- [x] Applied the bonus migration to Neon and confirmed the schema is current. The local smoke test verified the catalogue, uploaded-image lookup, customer order history, and admin payment reviews against Neon.
- [ ] Redeploy the bonus features on Vercel and run the smoke test against the public URL.
- [x] Design report draft includes design decisions, module and database diagrams, implementation challenges and bonus features.
- [ ] Add actual team contributions, use the instructor's final report template if available, and supply the production Vercel URL to the TA.
- [ ] Present the running application and submit source access and the report according to the course instructions.

