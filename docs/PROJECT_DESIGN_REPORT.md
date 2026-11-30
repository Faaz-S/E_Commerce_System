# Signal Supply
## EECS 4413 project design report draft

The implementation, diagrams and test plan below can be adapted to the instructor's submission template. Add your team member names, verified contributions, course-required AI-use disclosure, and the final deployment URL before submitting.

## 1. Scope and actors

Signal Supply is a sample Canadian electronics retailer. Guests can use the same catalogue, product details and cart as returning customers. A customer account unlocks checkout, purchase history, a wishlist and product reviews. Store administrators manage catalogue records and stock, inspect sales and edit customer profiles. A customer and an administrator sign in through the same form. Server-side role and ownership checks determine which resources each account can access.

The project supports a repeatable class demonstration with 12 products in six categories, four historical orders, and seeded customer and administrator accounts. There are examples of normal stock, low stock and zero stock.

## 2. Design goals and decisions

The system uses Next.js for both the web UI and REST API. A single deployment keeps the local setup and deployment small. Logical tiers still have separate responsibilities. The browser uses JSON over HTTP, controllers authorize and validate requests, services coordinate operations, and the DAO layer manages persistence. PostgreSQL supports concurrent stock changes and stores the records needed by customers and administrators.

Products, reviews, accounts, sessions, orders and carts use the database. Sample content is installed by a seed script that preserves existing inventory and profiles on rerun. The application uses integer cents for prices and displays CAD. The demonstration totals sum line prices and quantities.

## 3. MVC, DAO and module diagram

```mermaid
classDiagram
  class StoreView {
    +submitForm()
    +displayResults()
  }
  class RouteHandler {
    +parseRequest()
    +returnResponse()
  }
  class IdentityService {
    +authenticate()
    +signIn()
    +requireUser()
  }
  class CommerceService {
    +summarizeCart()
    +checkout()
  }
  class CatalogRepository {
    +listProducts()
    +productDetail()
    +updateProduct()
  }
  class OrderRepository {
    +placeOrder()
    +filterOrders()
  }
  class PostgreSQL
  StoreView --> RouteHandler : JSON over HTTP
  RouteHandler --> IdentityService : authorize
  RouteHandler --> CommerceService : process cart or checkout
  RouteHandler --> CatalogRepository : catalogue queries
  CommerceService --> OrderRepository : transaction
  CatalogRepository --> PostgreSQL : Prisma
  OrderRepository --> PostgreSQL : Prisma
```

The diagram represents TypeScript modules and their responsibilities. Read-only catalogue and admin controllers call repositories directly when the operation needs no additional business rules. The [architecture reference](ARCHITECTURE.md) lists the complete route surface and modules.

## 4. Database design

```mermaid
erDiagram
  USER ||--o{ SESSION : authenticates
  USER ||--o{ ORDER : places
  USER ||--o{ WISHLIST : saves
  USER ||--o{ REVIEW : writes
  PRODUCT ||--o{ CART_LINE : appears_in
  PRODUCT ||--o{ ORDER_ITEM : references
  PRODUCT ||--o{ STOCK_MOVEMENT : records
  PRODUCT ||--o{ WISHLIST : is_saved
  PRODUCT ||--o{ REVIEW : receives
  ORDER ||--|{ ORDER_ITEM : contains
```

Users have a unique normalized email and an assigned role. Session rows contain digests of random tokens plus expiry times. A product has a stable slug and a current price, category, brand, condition, stock count and active state. An inventory adjustment records a delta, reason and timestamp.

The cart uses a composite key of owner and product. An owner can represent an anonymous browser or a customer account. Orders and order lines capture the display values and prices used at purchase. An order can still be inspected after staff edit customer details or remove the product from the public catalogue. A unique user and request ID pair prevents duplicate orders when confirmation is retried.

## 5. Customer frontend

### 5.1 Storefront and product discovery

Signal Supply gives guests and account holders the same catalogue, product details and shopping bag. The lightning-bolt mark, cobalt actions, charcoal headings and neutral panels create a consistent visual hierarchy. Shared navigation provides search, account and wishlist links, and a live bag count. The catalogue combines keyword search with category and brand filters and sorting by price in either direction or by name. Product cards show images, prices and availability. The detail page adds the description, exact remaining stock and quantity selection.

![The desktop homepage, catalogue and product details, plus the homepage at 320 pixels](assets/frontend/01-storefront.png)

**Figure 1. Storefront and product discovery.** Top row shows the desktop homepage and catalogue controls. Bottom row shows the product detail with an exact quantity and low-stock badge, followed by the 320px header with a full-width search field and visible bag count.

### 5.2 Shopping bag and customer account

Shoppers can change quantities, remove items or continue shopping with the bag intact. The UI updates totals immediately and reconciles them with the cart response. A guest can sign in or register from checkout and return with their items. Registration from checkout collects default shipping and billing details and a demo payment choice. The account page lets customers update those defaults, sign out and open itemized purchase history.

![Populated shopping bag, sign-in form, registration form, and account page with purchase history](assets/frontend/02-cart-and-account.png)

**Figure 2. Bag and account screens.** The top row shows cart controls and total, sign-in, and registration. The bottom panel shows profile editing beside purchase history. The synthetic email value is masked.

### 5.3 Checkout, payment and order history

Checkout prefills saved details and accepts one-time shipping, billing and demo payment choices. A failed authorization displays **Credit Card Authorization Failed.** and leaves the bag intact. The shopper can retry or return to the bag. Approval creates an order, reduces inventory and clears the bag. The confirmation and history views display the priced order items for that purchase.

![Cart stock error, guest checkout, saved shipping details, payment decline, order confirmation and individual order details](assets/frontend/03-checkout-and-orders.png)

**Figure 3. Checkout outcomes.** Top row shows the cart stock error, guest authentication prompt and prefilled checkout. Bottom row shows the exact decline message with retry and return actions, a successful confirmation and the individual order-details page.

### 5.4 Architecture, accessibility and recovery

The Next.js App Router maps URLs to TypeScript React views. Shared styles and components supply navigation, forms, alerts and loading, empty, error and success states. `ShopProvider` keeps session and optimistic bag state available across customer routes. Views call same-origin APIs, including `/api/products`, `/api/cart`, `/api/account` and `/api/checkout`. Shared Zod rules give early feedback in the browser. Controllers and services enforce authorization, stock and order rules, and repositories handle persistence as shown in Section 3.

Forms show field-specific messages, associate them through `aria-invalid` and `aria-describedby`, and focus the first invalid control. The UI maps a duplicate-email response to the submitted email field. A late response leaves a newly edited email unflagged and prompts another submission. Auth forms specify POST even before JavaScript loads. Address drafts survive billing-option changes. A cart stock conflict restores the prior quantity and refreshes the bag. Catalogue retry keeps the chosen filters. On phones, address fields stack and the shared header gives search its own row. Visible focus and larger touch targets support keyboard and touch interaction.

![Wishlist, help conversation, not-found page, multiple inline registration errors and duplicate-email feedback](assets/frontend/04-support-and-validation.png)

**Figure 4. Support and validation.** Top row shows the wishlist, an order-history answer on the help page, and the not-found recovery link. Bottom row shows several inline registration errors with visible focus and duplicate-email feedback beside its field. The synthetic email value is masked.

### 5.5 Verification

ESLint, TypeScript, the production build, seven unit tests and 18 Playwright tests passed locally. Nine Playwright scenarios cover customer frontend regressions. Full Chromium journeys passed at 1440px and 320px. Firefox and WebKit passed targeted 320px storefront, sign-in and checkout smoke tests. The layout audit checked 38 states at five widths from 320px to 1440px, with zero document overflow or measured control clipping in 190 observations. All browser checks used a disposable PostgreSQL database and synthetic customer data. Accessibility verification covered selected keyboard, focus and error associations. The [feature checklist](FEATURE_CHECKLIST.md) records the test scope and dedicated model-filter dependency.

## 6. Payment and concurrency

```mermaid
sequenceDiagram
  actor Buyer
  participant API as Checkout controller
  participant Service as Commerce service
  participant DB as Order DAO and PostgreSQL
  Buyer->>API: Confirm order
  API->>Service: Authorized customer and validated form
  Service->>DB: Lock cart and load current quantities
  DB->>Service: Run payment simulation
  alt Declined
    Service-->>API: HTTP 402
    API-->>Buyer: Credit Card Authorization Failed.
  else Approved
    DB->>DB: Decrement stock conditionally
    DB->>DB: Insert order and history, clear cart
    DB-->>API: Commit and return order ID
    API-->>Buyer: Open order confirmation
  end
```

Stock can change after a shopper adds an item. Checkout rechecks availability using a transaction and conditional row updates. When two buyers compete for the last unit, one update succeeds and the other transaction returns a conflict. Consistent row-lock order reduces contention between multi-item orders. A declined payment or an inventory conflict leaves the cart available for correction or retry.

## 7. Administrator use cases

Sales views filter order snapshots by buyer name or email, order item name and UTC date range. The order detail includes the quantities and unit prices at the time of sale. Revenue, units and daily sales reflect the matching orders. The CSV report includes one row per order item and escapes spreadsheet formula prefixes.

The inventory view creates and edits products, including condition, price, stock and image URL. It also removes catalogue listings and shows recent stock movements. A stock edit made from an outdated admin form is rejected when another transaction has changed the quantity. The customer view shows current contact, billing and shipping details and historical orders.

## 8. Security and data handling

Passwords are salted and hashed with scrypt. Sessions are represented by opaque random tokens stored in HTTP-only cookies, with digest and expiration on the server. Authorization is checked on admin resource access and customer order reads. Registration validates profile fields and creates customers. Stock and checkout rules run on the server independently of browser control states. Prisma uses parameterized queries, including the explicit locking queries.

The payment method is a preset test choice. Persisted order data contains the demo brand and last four digits. The payment result is selected in the checkout UI so the success and failure paths are reproducible during a demonstration.

## 9. Testing, deployment and implementation challenges

Unit tests exercise password handling, input validation, payment simulation, URL handling and report formatting. Browser and HTTP tests cover the real Next.js and PostgreSQL flow from guest shopping through order confirmation, plus role boundaries, admin edits and competing checkouts. See the [feature checklist](FEATURE_CHECKLIST.md) for the actual verification results.

Two areas needed particular care. Guest and customer carts need a stable identity across navigation, login and logout. The transaction-scoped cart lock keeps merging, updates and checkout consistent for an owner. Inventory can change after the cart is loaded. Conditional decrements and stored order snapshots preserve stock and order history even after later catalogue edits.

The [setup instructions](../README.md) cover GitHub publication, Neon database setup, and Vercel deployment and verification.

## 10. Bonus features and team record

Implemented additions include a saved cart, wishlist, five-star reviews, low-stock labels, sales-based featured products, related recommendations, inventory history, sales charts, and CSV and PDF report output. A store-help chatbot answers common questions. Administrators can upload product images and review a declined demo payment at the customer's request. Approved orders can send a confirmation email through Resend. The featured section ranks best sellers and fills available slots with curated products.

### Sharwin Verma, fourth team member

Sharwin’s customer frontend workstream covered responsive navigation and forms, field-specific validation and accessible feedback, cart and catalogue recovery, checkout usability, frontend regression tests, cross-browser and responsive verification, screenshot evidence and the UI write-up. The team baseline already provided the storefront, authentication, cart, checkout, payment simulation, inventory, order history and administration workflows. Codex assisted with implementation, review, testing, screenshot preparation and documentation. The supplied specification gives no disclosure wording. Apply the course’s AI-use policy when assembling the final submission.

Include the final division of work for customer views, API and data access, testing, deployment and the report. Include the public Vercel address used during your demonstration. Add the course-required disclosure using your team's actual workflow.

