# Feature checklist

Source reviewed against all eight pages of [Description.pdf](Description.pdf), including the red requirements on pages 4–5. The notes link features to the unit suite in [core.test.ts](../tests/core.test.ts) and the browser and HTTP suite in [store.spec.ts](../tests/e2e/store.spec.ts).

## Local verification

- A clean `npm ci`, production build, TypeScript check and ESLint passed on Node.js 22. The npm audit reported zero vulnerabilities.
- All seven unit tests and 18 Playwright scenarios passed after the final customer frontend review. Chrome ran nine existing and nine customer frontend scenarios against the production build and a disposable PostgreSQL 17 database.
- Full customer journeys passed in Chromium at 1440px and 320px. Firefox and WebKit passed 320px storefront, sign-in and checkout smoke checks. The responsive audit covered 38 states at 320, 390, 768, 1024 and 1440 pixels with zero horizontal overflow or measured control clipping in 190 observations. The four final report figures are in [the customer frontend section](PROJECT_DESIGN_REPORT.md#5-customer-frontend). Raw audit captures remain local.
- Bonus verification covered chatbot responses, print layout, product upload and replacement, and payment approval with consent, unchanged bag checks, and idempotency. The confirmation email request was tested with a mock provider.
- The initial migration applied on a clean database. Two seed runs completed successfully. Desktop and mobile checks loaded the storefront photos and exercised catalogue navigation at mobile width.

## Required application features

| Requirement | Implementation | Verification |
| --- | --- | --- |
| MVC separation, REST API, DAO and database | View, controller, service and repository modules. Prisma schema and migrations persist the store in PostgreSQL. | Production build, clean migration, repeat seed and HTTP tests |
| Input handling and backend test cases | Customer forms reuse shared Zod rules. Inline errors link to the relevant controls, with a general alert for other failures. | Unit suite, [customer frontend tests](../tests/e2e/customer-frontend.spec.ts), and existing browser and API scenarios |
| Customer registration, sign-in and sign-out | Password hashing, expiring sessions, inline registration errors, and saved addresses and a demo payment choice when entering registration from checkout. | Password unit tests and registration, checkout and session scenarios |
| Editable customer profile and purchase history | Name, email, phone, shipping, billing and demo payment fields. Account links to itemized order details. | Customer profile save, checkout and history scenario |
| Public catalogue and product images | Database-backed products, category and brand navigation, image links, detail pages showing brand, condition, description, price and exact stock. | Catalogue and mobile scenarios |
| Search, filters and sorting | Category and brand filters, product/type/brand/description keyword search, price both ways and alphabetical name sorting. | Catalogue browser and API scenario |
| Guest and signed-in carts | Add, remove, raise or lower quantities, instant totals, shopping navigation and checkout entry. | Checkout scenario holds the HTTP response to check the immediate total |
| Checkout requires sign-in and retains guest selection | Guest login and registration links return to checkout. Guest and saved carts merge on authentication. | Checkout registration and independent guest/saved cart merge scenarios |
| Saved and temporary checkout details | Prefilled saved addresses and preset card, alternate shipping, billing and payment selection, and a confirmation button. | Checkout scenario tests a temporary address and card and verifies the saved address stays intact |
| Authorization success and rejection | Preset test card and approval outcome. Rejection shows **Credit Card Authorization Failed.**, preserves the bag and leaves stock and history intact. | Unit and checkout scenarios |
| Inventory validation, stock deduction and order history | Atomically decreases stock and records the order, item and stock snapshots, clears the cart and shows confirmation. Displays an error when quantities or prices change. | Simultaneous checkout test and browser order confirmation |
| Administrator authentication and authorization | Admin layout guard and independent authorization checks on all admin APIs. | Guest, customer and administrator access scenarios |
| Sales history, filters and order detail | Filter by customer, product and UTC date. Individual order details show buyer, item price, quantity, and address and payment snapshots. | Admin sales browser and API scenario |
| Inventory and product maintenance | Create, edit, adjust stock and remove products. View recent inventory changes. Removal preserves prior sales references. | Admin browser scenario and concurrent inventory tests |
| Customer administration | List customers, view account details and orders, and edit customer information. | Admin customer browser scenario |

## Customer frontend tracker

Sharwin Verma's **23 assigned tasks pass**. Rows 74–95 retain their local browser verification. Row 96 was verified against the integrated UI section, all four relative image links, coverage of all 13 customer pages and confirmation views, and the individual contribution statement. The dedicated model filter and team submission items below are separate from these rows.

| Row | Task | Status | Evidence |
| --- | --- | --- | --- |
| 74 | Shared header, navigation, cart count and signed-in state | Pass | Populated and long-count header tests, Figure 1 |
| 75 | Reusable styling | Pass | Shared page shell and controls across the 38-state responsive audit |
| 76 | Product grid with images, names and prices | Pass | All 12 active listings and images loaded, Figure 1 |
| 77 | Category and brand filters | Pass | Combined-filter browser scenario |
| 78 | Search box | Pass | Keyword and model-name searches, including empty results |
| 79 | Price and name sorting | Pass | Both price directions and alphabetical checks |
| 80 | Product image links to details | Pass | Product-image navigation scenario |
| 81 | Product details and remaining stock | Pass | Exact count, low-stock badge and sold-out state, Figure 1 |
| 82 | Quantity and add to cart | Pass | Valid add and invalid or excessive quantity checks |
| 83 | Cart item prices and quantities | Pass | Populated cart and checked total, Figure 2 |
| 84 | Quantity changes, removal and immediate totals | Pass | Held-response optimistic update and removal tests |
| 85 | Continue shopping and checkout | Pass | Both actions retained the cart during the customer journeys |
| 86 | Over-stock error | Pass | Line alert, rollback and cart refresh, Figure 3 |
| 87 | Registration error beside each invalid field | Pass | Multiple errors, focus and duplicate-email tests, Figure 4 |
| 88 | Sign in and sign out | Pass | Invalid and successful sign-in and logout checks |
| 89 | Editable profile and purchase history | Pass | Saved profile edits and linked order details, Figure 2 |
| 90 | Guest checkout authentication prompt | Pass | Both auth paths retained the bag, Figure 3 |
| 91 | Saved and one-time checkout information | Pass | Separate saved defaults and temporary billing, shipping and demo payment checks |
| 92 | Confirm-order action | Pass | Confirmation, pending guard and duplicate request tests |
| 93 | Order summary, exact decline message and retry | Pass | Decline, retry and successful confirmation, Figure 3 |
| 94 | Empty and invalid form input handling | Pass | Targeted auth, profile, address, checkout, quantity, review, help and catalogue scenarios |
| 95 | Phone-sized page checks | Pass | All 38 states at 320px and 390px without measured overflow or clipping |
| 96 | UI report section with a screenshot of each page | Pass | [Section 5 and Figures 1–4](PROJECT_DESIGN_REPORT.md#5-customer-frontend) and [Section 10 contribution](PROJECT_DESIGN_REPORT.md#sharwin-verma-fourth-team-member) are ready for team assembly |

## Dedicated product model filter

Page 1 of the instructor specification includes filtering by model. Model names already appear in some searchable product names and descriptions. An independent model filter needs agreed product data and a catalogue contract.

- **Faaz** should agree what the field represents with the team, such as a manufacturer’s model identifier, and define its display and normalization rules. The minimum frontend contract is an optional `model` query parameter on `GET /api/products` and a `models: string[]` property alongside the existing `products` and `brands`. Each string serves as both its display label and query value. Return unique active model options sorted by label, scoped to category and brand and independent of the selected model. Apply an exact match after agreed normalization and combine it with category, brand and keyword filters before sorting. A well-formed unknown model returns an empty product list. Requests without `model` retain the current behavior. Add the field to admin catalogue editing so new data can be maintained.
- **Jathison** should add a nullable model column and migration, then backfill seed data from agreed product information. Existing products with no model should remain browseable and should be omitted from model options.
- **Sharwin** can then wire a URL-backed Model selector to the catalogue response and browser-test it with combined filters, unknown models and records without a model.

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

