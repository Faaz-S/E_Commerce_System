# API tests: cart, checkout and payment

Two suites test the same endpoints and scenarios: a curl script and a Postman collection. Both create their own test product and customer, so they don't depend on the seed data's stock levels. Both remove the product when they finish.

Start the store first, with a migrated and seeded database:

```sh
npm run dev
```

## curl

From the repository root, in Git Bash (on Windows) or any bash shell:

```sh
bash tests/api/curl-tests.sh
```

Every check prints `PASS` or `FAIL`, followed by a count at the end. The script exits with code 1 if any check fails. To target another server or admin account, set environment variables first:

```sh
BASE_URL=https://your-app.vercel.app ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='…' bash tests/api/curl-tests.sh
```

## Postman

1. In the Postman **desktop app**, choose **Import** and select `signal-supply-cart-checkout-payment.postman_collection.json`. The web version of Postman adds an `Origin` header, which the API rejects with 403.
2. If your server or admin login differ from the local defaults, edit `baseUrl`, `adminEmail` and `adminPassword` under the collection's **Variables** tab.
3. Open the collection, choose **Run**, and run all folders in order. The requests depend on each other: they share cookies and variables, and they switch between the admin and the buyer by signing in.

From the command line, the same collection runs with Newman:

```sh
npx newman run tests/api/signal-supply-cart-checkout-payment.postman_collection.json
```

## What's covered

| Area | Scenarios |
| --- | --- |
| Cart | View, add, over-stock add (409), invalid quantity (400), unknown product (404), non-JSON body (415), change quantity, raise above stock (409), remove, change a removed item (404) |
| Checkout | Guest must sign in (401), guest cart kept after registering, saved address and card load, missing addresses and real card numbers rejected (400), out-of-date total (409), declined payment (402) leaves the cart, stock and history unchanged, retry succeeds, the same `requestId` returns the same order, order summary and history, cart emptied, stock reduced, admins can't check out (403) |
| Stock re-check | Stock drops to 0 between adding to the cart and checking out (409) |
| Payment service | Sign-in required (401), invalid card or amount (400), forced decline (402) and approval (201), every 3rd request declined, a checkout that lands on a 3rd request is declined and then approved on retry |
| Admin payment review | Decline with review allowed, customers refused (403), admin approves, approving twice returns the same order, unknown review (404) |

Both suites move the payment service's request counter, so run them before a demo rather than during it.
