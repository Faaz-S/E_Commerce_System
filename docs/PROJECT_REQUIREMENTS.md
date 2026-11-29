EECS 4413 E-Commerce System - Requirements and Acceptance Checklist
Project: E_Commerce_System
Original source: docs/Description.pdf (8 pages; EECS 4413, Winter 2026: Team Project Specifications - V1)
Purpose: Practical, searchable acceptance checklist for an autonomous Codex build. This is a course assignment, not a production commerce platform.  
Source-of-truth rule: This document organizes the assignment; it does not replace the original PDF. Pages 4-5 of the PDF mark required functionality in red and examples of extra features in blue. In any conflict, follow the original PDF; document uncertainty and make a reasonable implementation decision rather than interrupting work unless it prevents progress. Items under "Implementation choices" and "Suggested verification" below are engineering recommendations, not additional instructor requirements.

1. System goal and actors (PDF pp. 1-3)
Build and deploy a multi-tier retail online store that supports both customers and administrators. The UI must be usable on the web. Core features include a product catalogue, identity/profile management, shopping cart, checkout/order management, inventory and sales/customer administration.
Customer
- Register, sign in, and sign out.
- Browse a catalogue, find products by sorting/searching/filtering, view product details.
- Add products to a cart and modify or remove cart items.
- Check out with shipping and billing information, view purchase history.
- Maintain a personal profile.
Administrator
- Manage sales history and inspect order details.
- Manage products and inventory.
- Maintain customer account information.
2. Required design and quality (PDF pp. 1-2, 4)
- [ ] Multi-tier design with clear frontend/backend separation.
- [ ] MVC architectural separation between presentation and business logic.
- [ ] Web API mediating frontend and backend.
- [ ] DAO / repository-style data-access pattern.
- [ ] Code organized into understandable layers and reusable components.
- [ ] Robust handling and validation of user inputs and errors.
- [ ] Testcases for backend APIs (examples given: browser, cURL, Postman).
- [ ] Good coding style and readability; meaningful comments and modularity.
- [ ] A database supporting products, accounts, orders and related information.
The PDF proposes data access, catalog, ordering, identity and shopping cart services, an API/controller layer, and catalogue, cart, checkout, registration and administration views. These are suggested components; a different structure is allowed if justified in the project report.
3. Required customer functionality (PDF pp. 1, 3-5)
3.1 Accounts and profile
- [ ] Customer registration (name and other customer information, including shipping and billing/payment information as specified).
- [ ] Sign in.
- [ ] Sign out.
- [ ] Profile page showing customer information and purchase history.
- [ ] Edit customer information including name, shipping and billing/payment details.
Security interpretation: The assignment describes customer credit card information. For an actual internet-deployed app, use only clearly labeled simulated payment methods, such as a fake card brand and last four digits. Never persist real full card numbers or CVVs; never process live transactions. Record this safe design decision in the report.
3.2 Catalogue and discovery (available with or without login)
- [ ] List all products.
- [ ] Show images for catalogue products.
- [ ] Filter by category, genre, or brand as appropriate to the chosen merchandise.
- [ ] Search by product type, genre, keyword, etc.
- [ ] Sort by price, ascending.
- [ ] Sort by price, descending.
- [ ] Sort alphabetically by product name.
- [ ] Click a product (including its image) to view detailed information (description, brand, price, etc.).
- [ ] Show inventory quantity remaining on the product-detail page.
3.3 Cart (available with or without login)
- [ ] Add items to the shopping cart.
- [ ] View cart contents and the relevant product/order information and totals.
- [ ] Increase/decrease item quantities.
- [ ] Remove items.
- [ ] Update the displayed amount/total immediately as items are added, removed or adjusted.
- [ ] Continue shopping without losing cart contents.
- [ ] Provide a checkout action.
3.4 Checkout, payment simulation, orders
- [ ] Prevent orders that request more units than current inventory; show an error and reject the invalid operation (the PDF permits displaying this at the shopping cart page).
- [ ] If not signed in at checkout, ask the customer to sign in or register, retaining the selected cart items.
- [ ] On new account creation during checkout, collect necessary account/billing/shipping details and retain the selected cart items.
- [ ] For signed-in users, prefill saved billing/payment and shipping details.
- [ ] Allow temporary alternate billing/payment and shipping information at checkout.
- [ ] Provide a Confirm order action.
- [ ] Simulate payment approval/rejection; no external payment provider is required (PDF p. 3).
- [ ] After successful payment: create an order and order-summary page, reduce inventory appropriately, empty the cart, and add the order to purchase history.
- [ ] On rejection, display "Credit Card Authorization Failed." and allow the user to retry or quit; do not falsely create a successful order.
Suggested verification: Inventory and order changes must be atomic to prevent overselling during concurrent purchases. Use a database transaction and an appropriate conditional inventory update/locking strategy, and cover the failure paths with tests. This is an implementation recommendation to reliably meet the required behavior.
4. Required administrator functionality (PDF pp. 1, 3, 5)
- [ ] Admin-only page(s) with server-enforced role authorization.
- [ ] View sales history.
- [ ] Filter sales by customers, products and/or date.
- [ ] For each sales order, inspect details such as customer, product, price and quantity.
- [ ] View customer account details and purchase history.
- [ ] Update customer information as allowed.
- [ ] View and manage inventory of existing products.
- [ ] Increase or decrease existing inventory quantities.
- [ ] Add new products with relevant information, including quality/description as stated in the PDF.
5. Additional innovative features: OPTIONAL (PDF p. 5)
The assignment lists examples that may earn bonus marks. It does not state that every example must be implemented or guarantee a particular number of marks for any example.
Architecture / technology examples
- [ ] Additional design patterns beyond MVC and DAO (e.g., Singleton, Factory, Observer, Facade).
- [ ] More RESTful web services (e.g., payment as a separate web service).
- [ ] Technologies beyond those discussed in class.
Customer-facing examples
- [ ] Shopping cart preserved after logout and subsequent login.
- [ ] Persistent wishlist.
- [ ] Read and write five-star item reviews and ratings.
- [ ] Basic customer-service chatbot.
- [ ] Confirmation email after checkout.
- [ ] Featured/hot/recommended products based on sales.
- [ ] "Almost gone" / low-stock product labels.
- [ ] Product trailer video, book preview, or product virtual try-on (depending on store category).
- [ ] Secure/encrypted login information.
- [ ] Other original features.
Administrator examples
- [ ] Sales summary with visual charts.
- [ ] Export sales report to a file (e.g., PDF).
- [ ] Upload a product image while adding an inventory item.
- [ ] Change an existing product image.
- [ ] Approve/authorize rejected payments.
- [ ] Other original features.
Suggested initial bonus scope for this project
Prioritize these six, after completing all required functionality:
1. Persistent cart across logout/login.
2. Saved customer wishlist.
3. Five-star product reviews and ratings.
4. Low-stock notices.
5. Related/featured products.
6. Admin sales charts.
These six are a project decision, not a demand from the PDF. Attempt them after required features, but do not sacrifice required functionality or a successful build to finish optional extras.
6. Technology and proposed design choices (project decisions, not mandated)
- Frontend and API: Next.js App Router, TypeScript, Tailwind CSS, accessible reusable UI components.
- Database: Hosted PostgreSQL (Neon) for reliable Vercel deployment, accessed through Prisma ORM.
- Authentication: Secure credentials flow with hashed passwords, protected sessions and separate customer/admin roles. Use a maintained authentication library.
- Architecture: Next.js React pages/components -> HTTP REST Route Handlers/controllers -> application services -> DAO/repositories -> Prisma/database. An integrated Next.js project is acceptable only insofar as the logical separation is clear and the team can justify it in the report.
- Products: Premium electronics retailer is the suggested store theme; maintain meaningful categories, brands, images, prices and inventory, backed by realistic database seed data.
- Payments: Test-only simulated approval/rejection with no real transactions or stored full card data.
- Deployment: GitHub repository + Vercel + hosted PostgreSQL database.
- Tests: Automated tests for important services and API logic, especially checkout, rejected payment, insufficient stock, roles, and order/cart behaviors; manual browser flows.
7. Delivery, deadline and submission (PDF p. 6)
- [ ] Present the running application at end of term.
- [ ] Deploy the app including the database to a publicly accessible/cloud address, OR provide Docker deployment that the instructor/TA can run.
- [ ] Cloud deployment link or Docker file / setup.
- [ ] Source code (GitHub link with TA access, or supplied files as specified).
- [ ] Approx. 10-15 page project design report (instructor template may be provided).
- [ ] Report covers design decisions/rationale, design details, class diagrams, database design, team member contributions, challenges, and creative features; follow any later instructor template.
Date caution: The source document is titled "Winter 2026" and says "Around Dec 10, TBD" for presentation/submission. Confirm the actual date with the current course announcements; don't treat that tentative date as verified.

Deployment grading caution: The PDF says lack of working public/Docker deployment may cost about 5-8% of marks (p. 6). Prioritize a working end-to-end deploy early.
8. Suggested development and verification order (project decisions)
1. Foundation: Next.js, layered architecture, Prisma schema, local setup, seed data, initial deployed app.
2. Catalogue: product listing/details, search, filters, sorting, stock display.
3. Accounts/cart: customer auth, profile, guest cart, cart persistence/merging.
4. Checkout/orders: fake payments, transaction-safe inventory and order creation, customer history.
5. Administration: inventory/products, customer maintenance, order/sales filtering.
6. Extras: six proposed innovations.
7. Tests, manual acceptance walkthrough, cloud deployment hardening, report, demo.
For each requirement, record Not started / Implemented / Tested / Blocked in docs/FEATURE_CHECKLIST.md. A checkbox is not a claim of successful manual testing unless it was actually exercised. Keep this checklist current without waiting for user sign-off.
9. Autonomous completion criteria (project workflow, not an instructor requirement)
- [ ] All required customer shopping flows implemented with working UI and API.
- [ ] All required admin flows implemented and server-authorized.
- [ ] Seed script produces browseable sample electronics and demo customer/admin users using secure passwords.
- [ ] Six prioritized bonus features attempted after required flows; any omissions recorded honestly.
- [ ] Local setup has a documented working path, with DATABASE_URL configured by the user if required.
- [ ] Automated tests and production build attempted, with real results recorded.
- [ ] README contains exact local commands and Vercel/Neon deployment instructions.
- [ ] No Git commit, push, merge, branch creation or pull request performed by Codex.
Autonomy policy: Continue from initial setup through implementation, tests, bonus work and documentation without asking for milestone approvals. If external accounts, credentials, or irreversible actions are unavailable, do the code-side work, document the blocker, and continue on independent tasks. Do not fabricate successful live deployment or test results.