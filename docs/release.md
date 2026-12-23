# Pilot operations and release checks

**Synthetic data only.** Pages deployment `7a47edb9` serves [Kaya](https://kayaai.pages.dev/app). All 23 public assets matched the release build. All 13 tested API routes rejected anonymous requests. The quota Worker is version `46fdd7a4-824a-4a74-ad97-854d2a9b0e76`.

Choose **Kaya Synthetic Demo** after signing in. The browser remembers the lender ID per user and checks it against active memberships each time. A revoked choice falls back to an authorized workspace. No authentication token is stored by this preference.

## Demo profiles

After signing in to **Kaya Synthetic Demo**, open your name or avatar to choose an assigned profile. Select **Executive · My view** to return. Reloading or changing lenders resets the profile. Demo writes persist. Staff sign-ins stay locked.

Migration `202612200002_demo_profiles.sql` was rehearsed and applied separately. Migration `202612210001_demo_operators.sql` now permits independent grants for multiple executives. Only explicitly mapped operators can use their assigned profiles. Each request checks the operator, lender and active profile. Audit entries retain the operator. All 72 tests passed. Hosted SQL checks exercised all six profiles. Desktop and mobile browser switching used simulated sessions.

## December audit release

These six migrations were rehearsed with rollback and applied to the hosted database.

1. `202612170001_proposal_origin.sql`
2. `202612170002_conversations.sql`
3. `202612180001_integrity.sql`
4. `202612180002_sync.sql`
5. `202612180003_administration.sql`
6. `202612200001_pilot.sql`

The pilot migration defaults every lender to non-synthetic. The rollout explicitly flagged only the existing synthetic lender and backfilled its 248 products from the original seed. New hosted CSV files accept an optional tenth column named `product`. Omitted values remain unknown. The server checks role, assignment, holds, the IST contact window and caps for simulated calls and links at preview and approval. These actions write evidence and never contact borrowers.

### Release checks

- All 70 automated tests passed. The local browser interaction suite checked 29 views. The Pages simulation checked tenant switching, persistence and a revoked membership.
- Four hosted roles were exercised with separate synthetic identities. Management saw 248 cases and 2,209 receipts. The tested field agent saw 11 cases and the caller saw 63. Product, assignment, amount, score, route and receipt comparisons matched the local snapshot for these four accounts.
- The executive was refused allocation. A manager previewed 43 assignments and rejected them. A caller and field agent each approved a test note. Duplicate approvals and access to another collector’s cases were denied.
- Pune and Mumbai net receipts for October and November 2026 were ₹1,76,999 and ₹1,76,227. The product breakdown totaled ₹1,74,07,000. The hosted comparison produced PNG, SVG, CSV, Markdown, spreadsheet XML and JSON. The PNG was 2,000 pixels wide.
- The live quota run across four sessions produced six GPT responses (904 tokens), six Qwen responses (348 tokens) and two blocked requests. D1 recorded all 14 outcomes, both blocked paths and six fallback reasons. A subsequent request returned to GPT after the window expired. This measures narration only. Provider-side throttling was also observed on a later planner request.
- The approved write-intent examples use local routing before inference. Model output cannot approve a change. A bare promise or visit request asks for case details. The plain open-count route requires no provider call.

The quota burst and product comparison ran on the first deployment of this release. The final deployment added local open-count routing and clearer action prompts. Real delivery, live payment settlement and production-scale load were outside this pilot.

Verify authenticated access to `kaya_admin` and denial for unauthorised roles. Assign a lender identity administrator to review `kaya_private.access_requests` and verify staff references through the lender’s identity process. Requests alone grant no access. The correction form changes city only. See the [remediation review](remediation-audit.md) for the remaining pilot checks.

The integrity migration backfills missing opening facts from recorded imports and applies each latest verified balance. It schedules `kaya_private.run_breaks()` every 15 minutes where pg_cron is available. Otherwise schedule the same call as a trusted database operator. Confirm a successful run for each lender in `kaya_private.break_runs`. Managers and executives see a warning after a failure or 45 minutes without success. Verify lender holidays and payment reconciliation before enabling this job on real records.

A trusted database operator may call `kaya_private.import_verified(tenant, records)` with 1–1,000 records. Every record requires the private loan number in `loan` and a `kind`. Use integer paise throughout. A `balance` supplies `at` with timezone, `outstanding` and `arrears`. A `receipt` supplies a UUID in `receipt`, a posting date in `posted`, positive `paise` and optional original UUID in `reversal_of`. A `coverage` record attests a complete past `month` in YYYY-MM format. Reconcile duplicate feed keys before retrying. Receipts alone do not establish a new outstanding balance or allocate money to individual promises.

The new hosted client depends on `kaya_sync` and `kaya_file`. Check the [engineering audit](engineering-audit.md) before release. The pilot package is built with `npm run build:pages`. Verify the authenticated Groq planner and streamed interpretation with synthetic users before using this release. The model receives allowlisted vocabulary and screen references. Verified monetary results come from application code.

The demo uses browser storage for synthetic conversations. The hosted app stores threads through `kaya_chats` with a membership and case visibility check. One record contains the prompt history, scope references, report specifications and proposal links. The local activity buffer is separate, capped at 25 steps and discarded on reload or identity change. Reopened reports use current evidence. Saved balance answers keep the original result until a user requests a separate calculation. Completed streamed interpretations are saved with the conversation. Source access and exports recheck case visibility and versions. Keep personal information out of prompts. Define retention and deletion policy before accepting real lender data.

## Hosted baseline

The 17 December 2026 deployment record reports that the [kayaai pilot](https://kayaai.pages.dev/) was updated and migrations 003 and 004 were applied together after a rollback rehearsal. **The first four SQL files were applied manually. Do not replay them against Mumbai.** Reconcile the migration history before using the CLI. Keep a recoverable snapshot before further schema changes.

Sign in with a Supabase app account. Sessions live in memory. Supabase sends invitations and recovery links to the pilot root by default. The exact hosted /workspace and /workspace.html paths are also allowed. The original kaya-ai-pilot project redirects visitors to kayaai.pages.dev and returns 410 for API requests. Its two old callback paths remain allowlisted for earlier emails. Keep cloud/legacy separate from the main deployment. Local development uses [the local sign-in page](http://127.0.0.1:4317/workspace.html) for password sign-in.

## Environment boundaries

| Area | Local demo | Hosted pilot |
| --- | --- | --- |
| Identity | Synthetic role switcher on loopback | Supabase membership, lender and assignment checks plus explicitly mapped synthetic profiles |
| Data | Local SQLite in `.local/portfolio-v4.db` | Mumbai Postgres with a permitted portfolio snapshot and paged evidence |
| Decisions | Preview, revision, rejection and replay tests | Atomic approval, expiry, version checks and optional L1/L2 review |
| Assistant | Deterministic examples | Worker validates supported query labels. Calculations use deterministic code. Signed-in planning and narration were tested. |
| Contact and payments | Simulation and mocked gateway tests | Synthetic simulations only. Settlement and external delivery require trusted integrations. |

## Verify locally

Use Node 24 and install the Playwright engines with `npx playwright install chromium webkit`. Run the browser suites one at a time. Repeat each with `KAYA_BROWSER=webkit` for WebKit.

| Command | Coverage | Port |
| --- | --- | --- |
| `npm test` | Rules, transactions, embedded Postgres, Worker and payment mocks | — |
| `npm run test:remediation` | Selection, resize, ledger, retry and permission checks | 4443 |
| `npm run test:ui` | Filters, export, approvals and evidence | 4321 |
| `npm run test:copilot` | Saved charts, scope clarification and prior-view replay | 4374 |
| `npm run test:reports` | Report sources, downloads and allocation revisions | 4386 |
| `npm run test:ask` | Conversation, simulated dictation and draft approval | 4327 |
| `npm run test:visual` | Role and viewport sweep | 4331 or 4332 |
| `npm run test:interaction` | Open menus, keyboard, difficult data and axe checks | 4338 |
| `npm run test:pages` | Packaged assets, simulated hosted session and scoped refresh | — |
| `npm run test:motion` | Motion preferences, chart movement and scroll restoration | 4351 or 4352 |

The [UI audit](ui-audit.md) records the tested builds and remaining device checks. Browser tests generate local captures under `.local/`.

## Publish and recover

Build with `npm run build:pages` and publish with `wrangler pages deploy dist/pilot --project-name kayaai --branch main`. Keep the project binding in `wrangler.toml`. Verify the deployed assets with `node test/release.mjs` and run `npm run test:hosted`.

After each release, verify authentication, callback destinations, expired links, API denial, cross-lender isolation and each role using test identities. Establish rate limits, retention, monitoring, recovery and audit completeness before a lender trial.

Run `npm run test:hosted` for anonymous denial, authentication reachability and framing checks. Run `node test/release.mjs` to compare public assets with the local package. Neither check covers an authenticated session.

If a regression occurs, restore the previous Pages deployment, pause affected jobs, preserve evidence and reconcile writes before database repair. A Pages rollback leaves the database unchanged.

## Before using lender data

- Verify all roles, account recovery, session revocation, MFA for privileged users, cross-lender isolation and denied requests. Enrol an L2 reviewer before restricting a manager to L1. Full custom delegation remains open.
- Retain denied hosted requests in a separate trusted transaction when a batch rolls back. Validate audit retention, restoration, rate limits and monitoring.
- Supply authoritative facility links, holiday calendars, reconciled postings and complete case-month coverage. Verify partial payments, reversals and NPA upgrades. The settlement routine requires a trusted scheduler.
- Load-test 10,000 accounts. Measure snapshot latency and memory and move large aggregations into scoped database queries as needed.
- Verify model redaction, speech privacy and language support. Browser dictation depends on local language packs. Whisper and signed-in provider behaviour need separate validation.
- Keep contact disabled until consent, holds, caps, lender identity, GRO details and delivery-time checks are verified. Confirm reply matching and idempotent delivery with the lender.

The isolated [Razorpay test link](https://razorpay.com/docs/api/payments/payment-links/create-standard/) adapter and [webhook verification](https://razorpay.com/docs/webhooks/validate-test/) use mocks in tests. No live credentials, borrower messages or payment updates are connected. Validate signed events, persistent deduplication, settlement matching and GRO templates before enabling any external action.

The Pages build uses extensionless HTML routes. The root forwards visitors to /home and sends legacy case, proposal and authentication fragments to /app. The hosted /app is the Supabase workspace. Local development uses a synthetic /app and keeps /workspace.html for hosted sign-in testing. The standalone reference.html is for local comparisons only. Run npm run test:home and npm run build:pages before publishing. Check /app and /home directly after release, including reloads and recovery redirects.

## Ask Kaya shared provider limits

Deploy the private coordinator with `wrangler deploy --config cloud/quota.toml`. Pages uses the production KAYA_QUOTA binding. Keep GROQ_API_KEY on Pages only. Optional GROQ_API_KEY_FALLBACK goes in Pages production encrypted secrets. Redeploy after setting it. Use only an account approved for the same data, including voice audio. The hosted provider retries once per model on HTTP 401 or 5xx using the same shared quota. It never switches keys on HTTP 429. For a fresh environment provision a separate D1 database and apply `cloud/usage.sql` before deployment. Never share production namespaces with previews using separate provider credentials.

The pilot caps each model at 6 requests and 8,000 reserved tokens per rolling minute and 100 requests and 100,000 tokens per rolling 24 hours. These are application budgets. Provider limits can differ. Each reservation uses the request byte count plus maximum completion tokens. Actual usage replaces that estimate when available. Unknown usage keeps the reservation. Provider throttling also triggers shared cooldown.

The private D1 database `kaya-ai-usage` holds attempt and outcome records. The daily cleanup removes records older than 30 days. Use a Cloudflare identity with database read access. Group attempts by invocation and use the request ID to join planner and narration stages. A null model identifies a request outcome. Null token values mean unavailable usage. Do not sum the same events again from Worker logs.

```sh
wrangler d1 execute kaya-ai-usage --config cloud/quota.toml --remote --command "SELECT request,stage,model,status,reason,fallback,input,output,total,ms FROM ai_usage ORDER BY recorded DESC LIMIT 100"
```
