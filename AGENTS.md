AGENTS.md - Codex instructions for E_Commerce_System
Objective
Build the complete EECS 4413 e-commerce assignment autonomously in this local VS Code workspace. This is a student project, not an enterprise application. Prioritize correct working requirements, a presentable UI, reasonable tests, and straightforward deployment. Read docs/PROJECT_REQUIREMENTS.md first. docs/Description.pdf is the instructor's source of truth, including the red required vs blue optional feature distinction. If the PDF is not readable, use the Markdown checklist and disclose the limitation.
Autonomy: finish the project, don't seek milestone approval
- You are authorized to create/edit/delete project code and documentation in this workspace, initialize Next.js if needed, install npm packages, add tests, run local commands, and fix bugs.
- Work through architecture, setup, customer features, checkout, admin, prioritized bonuses, tests and documentation without pausing after phases. Plan internally or in a short file, then execute.
- Make sensible choices about UI, libraries, architecture, sample products and code organization. Do not offer multiple options or ask for approval on routine decisions.
- Only ask the user for truly necessary credentials, service-account authorization, or potentially destructive operations outside this project. When blocked, implement everything possible with .env.example, mockable local paths or setup instructions and continue other tasks.
- No need for routine milestone reports or repeated progress questions. At completion provide a short factual summary, check results, blockers, and exact manual setup/deployment steps.
- Use the installed tool and permission context; do not try to bypass security prompts or restrictions.
Absolute Git restrictions
- Never run git commit, git push, git merge, git rebase, git reset --hard, create branches/tags or open pull requests.
- Do not modify Git author/email, .git/config, or append Codex/AI co-author trailers.
- Non-mutating inspection (git status, git diff, git log) is allowed. Keep all work uncommitted for the user to review and commit.
- Never remove unrelated files or discard existing work. Do not introduce automated Git hooks/scripts that commit or push.
Stack and scale
- Next.js App Router + TypeScript, Tailwind CSS, simple accessible UI components.
- Prisma ORM + Neon-hosted PostgreSQL, configured through environment variables.
- Credentials login with password hashing and secure sessions; customer/admin roles.
- Next.js Route Handlers provide actual REST endpoints. Organize logic as UI -> API/controllers -> services -> DAO/repositories -> Prisma/database so MVC and DAO can be explained in the report. Keep it simple and avoid excessive abstractions.
- Theme: attractive but practical electronics store (laptops, smartphones, headphones, wearables, accessories). Sample content and product images may be seeded, but inventory/orders/accounts must use database persistence.
- Do not add real payments, complex subscriptions, microservices, excessive integrations or a separate backend unless clearly necessary.
Essential functional rules
- Implement all PDF-required features before optional additions; use docs/PROJECT_REQUIREMENTS.md as acceptance criteria.
- Guest browsing and cart are allowed. Require login for checkout and preserve cart contents across login. Keep cart totals in sync immediately.
- Checkout collects saved or temporary shipping/billing information. Payment must be simulated and support success and rejection. Never store real card numbers/CVV or process real money.
- Failed payment must display Credit Card Authorization Failed. and must not create a successful order or lower stock.
- Successful checkout must validate remaining stock, prevent overselling with a transaction/conditional update, create order/history, reduce inventory and clear the cart.
- Admin APIs must enforce authorization on the server. Implement order/sales filtering, order details, product/inventory management and customer management.
- Prioritized extras: persistent cart, wishlist, five-star reviews, low-stock notices, recommendations, sales charts. Add lower-priority extras only if core work is stable.
Execution and verification
1. Inspect current files. If repository is empty, scaffold application directly here; do not create an unwanted nested project folder.
2. Develop implementation and update docs/FEATURE_CHECKLIST.md as functionality is built.
3. Configure database schema, Prisma migrations and seed script, plus .env.example; keep secrets out of source.
4. Prefer running real tests, TypeScript/lint/build checks, and fixing errors, rather than writing extensive status reports.
5. If DB/network/credentials are missing, continue independently on code and offline checks. Do not say live integration passed if it was not tested.
6. Create concise README.md (local setup, seed/demo credentials, manual smoke test, Neon/Vercel instructions) and docs/ARCHITECTURE.md (MVC/DAO/API layering and schema overview).
7. Before finishing, inspect feature checklist against requirements, note incomplete/blocked functionality, and report actual test/build output.
Safety and academic correctness
- Use passwords hashed at rest; never include real credentials or secrets in tracked files. Demo accounts are seeded with clearly test-only credentials and documented for local demo; warn to change/remove for public deployment.
- Stay within this repository. Require explicit authorization for destructive operations outside the project or for external billing/account changes.
- Do not misrepresent work performed, passing tests, deployment status, or assignment compliance.
- The user handles review and source-control history; remind them to follow their course's AI-use disclosure requirements where applicable.