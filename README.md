# Signal Supply

Signal Supply is an EECS 4413 electronics store with a public catalogue, guest shopping bags, customer checkout and a role-protected admin dashboard. The project uses Next.js App Router, TypeScript, Tailwind CSS, Prisma and PostgreSQL. All amounts are CAD and checkout uses preset demo cards.

## Run locally with Neon

1. Install Node.js 22 and open the repository root. Run `npm ci` to install dependencies and generate the Prisma client.
2. Create a Neon project and database. In **Connect**, copy the pooled connection string to `DATABASE_URL` and the direct connection string to `DIRECT_URL`. Copy `.env.example` to `.env` first. Keep `sslmode=require` from Neon. [Neon connection setup](https://neon.com/docs/connect/connect-from-any-app)
3. Apply the tracked migration, seed the database and start Next.js.

   ```sh
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

4. Open [localhost:3000](http://localhost:3000). Use `/admin` for the administration dashboard.

In PowerShell, use `npm.cmd` if the execution policy blocks `npm.ps1`.

| Local demo account | Email | Password |
| --- | --- | --- |
| Customer | `customer@signal.example` | `SignalCustomer!26` |
| Administrator | `admin@signal.example` | `SignalAdmin!26` |

The seed creates 12 products, four historical orders, a saved customer address and a sample review. Run it again to fill in missing seed records. Existing accounts and inventory retain their current values. Use a clean database for a fresh demo.

## Demo flow

1. Open **Shop all**, switch to **Audio**, search for wireless gear, and sort by price. Open a product image and check its stock.
2. Add an item as a guest. Increase or decrease its quantity in the bag, then go back to the catalogue and confirm your selection is still there.
3. Open checkout and sign in as the demo customer or create an account from checkout. Choose **Decline payment** and check that the bag remains populated. Switch to **Approve payment** and check the confirmation, empty bag, reduced stock, and account purchase history.
4. Sign out, then sign in as the admin. Filter sales by product or customer, open an order and export a CSV. Use **Inventory** to edit stock and an image URL. Use **Customers** to view an account and its orders.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

For the browser and HTTP integration suite, point `.env` at a **disposable PostgreSQL database**, migrate and seed it, install Chromium with `npx playwright install chromium`, then run `npm run test:e2e`. The tests create demo accounts, purchases and inventory changes. Set `PLAYWRIGHT_CHANNEL=chrome` to use installed Chrome or `E2E_BASE_URL` to exercise an already running server.

## Publish to GitHub and Vercel

### 1. Push the source

This checkout already uses `main` and the `origin` remote points to `Faaz-S/E_Commerce_System`. In the repository root, stage the source and review the list before committing. Commit `.env.example` and keep your real `.env` private. [GitHub push guide](https://docs.github.com/en/get-started/using-git/pushing-commits-to-a-remote-repository)

```sh
git add .
git diff --cached --name-only
git commit -m "Build EECS 4413 e-commerce store"
git push -u origin main
```

### 2. Prepare Neon

Create a fresh Neon project or database for the public store. In the Neon console, click **Connect** and select your branch, database and role. Copy the pooled PostgreSQL URL with connection pooling enabled. Turn pooling off and copy the direct URL for the same database. Use the full URLs from Neon, including their connection parameters. [Neon connection guide](https://neon.com/docs/connect/connect-from-any-app)

Copy `.env.example` to `.env` if you need a local env file. Fill it in as follows.

| Variable | Value | Where it goes |
| --- | --- | --- |
| `DATABASE_URL` | Pooled PostgreSQL URL, with `-pooler` in the hostname | Local `.env` and Vercel Production |
| `DIRECT_URL` | Direct PostgreSQL URL for the same database | Local `.env` for migrations |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Email and private password for the demo administrator | Local `.env` before the first seed |
| `SEED_CUSTOMER_EMAIL`, `SEED_CUSTOMER_PASSWORD` | A different email and private password for the demo customer | Local `.env` before the first seed |

Use at least 12 characters for each seed password. The connection URLs contain the database credentials. The app's only runtime credential is `DATABASE_URL`. Checkout uses the built-in simulator, and GitHub access is authorized through Vercel's import screen.

Use Node.js 22 and run these commands from the repository root, with `.env` pointing to the new database.

```sh
npm ci
npm run db:migrate
npm run db:seed
```

### 3. Deploy and verify

1. In Vercel, select **Add New → Project**, connect your GitHub account and import `Faaz-S/E_Commerce_System`. Use the Next.js preset, the repository root and the default build settings. The project's `package.json` selects Node.js 22. [Vercel Git import](https://vercel.com/docs/git) · [Vercel Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
2. Under **Environment Variables**, add `DATABASE_URL` with the full pooled Neon URL and select **Production**. Paste the value without surrounding quotes. If you add or change this variable after deployment, redeploy for it to take effect. Use a separate Neon branch if you later configure Preview deployments. [Vercel environment variables](https://vercel.com/docs/environment-variables)
3. Click **Deploy**. Open the production URL in a private browser window. Check that the catalogue loads, decline and then approve a demo purchase, and sign in to `/admin` to confirm the sale and reduced stock. Share the production URL for your submission.

Run `npm run db:migrate` locally against the target database before deploying any future schema changes.

See the [feature checklist](docs/FEATURE_CHECKLIST.md), [architecture](docs/ARCHITECTURE.md), [design report draft](docs/PROJECT_DESIGN_REPORT.md), and [photo credits](docs/PHOTO_CREDITS.md).

