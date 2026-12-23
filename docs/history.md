# Historical engineering evidence

These reviews describe earlier builds. File names, fingerprints, counts and findings belong to those snapshots. Use [the release guide](release.md) for current operating instructions and [the UI audit](ui-audit.md) for the later browser checks.

## Initial development review · 16 December 2026

**Decision — keep the system in development.** The hosted project supports authenticated, role-scoped reads. All case changes still belong to a local synthetic demonstration. The review covered the 22 project files listed below, including the lockfile. This report is the review output. Generated assets, the local SQLite state, installed dependency sources and Git internals are outside the source review. This is a development audit, without certification or a penetration test.

### Release blockers

| Priority | Finding | Required before using borrower data |
|---|---|---|
| Critical | The local identity selector deliberately lets any local visitor choose a manager. The SQLite server stores a full mutable snapshot. | Keep the demo on loopback with synthetic data. Exclude the demo and dev server from the production build. Use verified Supabase identities for all hosted writes. |
| High | Hosted tables deny direct writes. There is no transactional service for approvals, billing events, policy enforcement or user administration yet. | Implement a separate authenticated Worker API with atomic version checks, strict action schemas, idempotency and audit events within the same transaction. Prevent permission delegation beyond the grantor’s scope. |
| High | Email callbacks target a local development URL. Invite acceptance, password setup and signed-in UI have not been exercised with the recipient’s credentials. | Verify activation with the account owner, configure the final HTTPS origin and allow list, test recovery and session revocation, review SMTP and signup settings, and require MFA for privileged users. |
| High | The demo models contact eligibility per loan. Free text can contain personal information. Simulated links do not send notices. | Validate applicable borrower-level caps and calendars, add GRO templates, policy evidence, redaction, retention controls and signed payment reconciliation before external communications. |
| High | Provisional priority bands, historical break counts, NPA lock and grace calculations do not constitute a lender-approved servicing process. | Validate factor bands and missing-data handling with the lender. Connect linked-facility arrears, holiday calendars, verified payments, second-break escalation and scheduled reconciliation. |
| Medium | Seeded timelines are illustrative. The local store rewrites one large JSON object and returns full visible data. | Page and aggregate server-side. Run concurrency, load, failure recovery and backup restoration tests. The 10,000-row test covers intake only. |
| Medium | Mobile navigation and dialogs need wider accessibility testing. | Validate screen readers, keyboard traversal, session expiry during forms and mobile devices beyond the checked viewport. |

### File register

| File | Review and outcome |
|---|---|
| .gitignore | Excludes local databases, environment files, dependencies and generated output. Keep credentials outside browser assets. |
| KAYA.md | Confirmed product rules against the target. Custom permissions, voice, LLM proposals, communications and payment processing remain future work. |
| README.md | Updated first-account status, callback location, isolated test server and scope of hosted reads. |
| api/data.mjs | Deterministic seed uses synthetic identifiers, assignments and dated payments. Demo history is illustrative and cannot serve as a ledger. |
| api/engine.mjs | Restricted action fields, hid agent scoring inputs, tightened CSV headers and numeric parsing, added import limits and promise balance checks. Editing creates a replacement proposal and invalidates the original. Approval and rejection recheck current access. Same-user approval only. |
| api/rules.mjs | Checked score rescaling, NPA precedence, route boundaries, IST contact window, rolling seven-day nudge cap and grace. Added factor explanations without raw bureau values. A manager may still infer an approximate contribution from other points. |
| server.mjs | Checked host, origin, session identity, static file restrictions and request limits. Added response headers, disabled cross-origin development access, bounded demo sessions, enabled file polling and added an isolated in-memory test mode. It remains a local-only service. |
| index.html | Demo entry point with responsive viewport. Requires the local API. |
| workspace.html | Separate authenticated frontend entry point. Uses no demo identity token. |
| src/hosted.tsx | Added invite and recovery flows, password confirmation, sign-in feedback, scoped counts, hold and risk filters, refresh and empty states. Reads are subject to Supabase RLS. Session is memory-only. |
| src/main.tsx | Added mobile work list, case sorting, score details, contact restrictions, audit search, expiry display and batch editing. Reviewed loading, role changes and stale previews. The assistant remains rule-based. |
| src/project.json | Contains a project URL and publishable client key only. No service credential is needed by the frontend. |
| src/style.css | Reviewed dashboard, form, motion-free chart, drawer and mobile rules. Mobile demo tables now present case cards with explicit DPD and score labels. |
| supabase/migrations/202612160001_foundation.sql | Reviewed all six tables, membership policies, private schema, composite lender references and append-only trigger. Confirmed hosted executive scope using an authenticated-role transaction. Privileged DB administrators retain control over triggers and grants. Record migration history before CLI deployment. |
| package.json | Separated development tools from runtime dependencies. Added hosted and browser test commands. |
| package-lock.json | Checked every non-bundled resolution for npm registry origin and integrity metadata. Bundled entries inherit their parent package. npm audit reported zero known vulnerabilities at review time. |
| tsconfig.json | Strict TypeScript checks frontend sources. JavaScript server modules rely on runtime validation and tests. |
| vite.config.mjs | Verified both HTML entry points build. The combined build contains the demo and must not be published as a production workspace. |
| test/db.test.mjs | Embedded Postgres checks ownership, tenant isolation, denied writes, private schema restrictions, inactive membership, anonymous access, RLS coverage and audit protection. |
| test/hosted.mjs | Read-only smoke test verified email Auth availability and permission denial on all three public tables. Uses the publishable key. |
| test/rules.test.mjs | Expanded stale-role, expiry, hidden field, superseded proposal, masking, overcommitment and bulk intake coverage. |
| test/ui.mjs | Moved the optional Chrome smoke test onto a separate in-memory server. Sandbox Chrome launch was unavailable. Used the built-in browser for targeted checks instead. |

### Verification

- npm run build passed TypeScript checks and produced both frontend bundles.
- npm test passed 12 tests. A duplicate in a synthetic 10,000-row batch left the prior dataset intact. A valid 10,000-row import produced one audit entry per case.
- npm run test:hosted reached Auth and received HTTP 401 with PostgreSQL permission denial on lenders, memberships and cases.
- npm audit reported zero known vulnerabilities. This does not establish application security.
- Supabase confirmed one active executive membership and a scoped query returned only Kaya AI with zero cases. The invited user’s password and mailbox were never accessed.
- The built-in browser showed the new sign-in page and 390-pixel case cards. Removing one of 49 assignments yielded a fresh 48-item proposal. Rejection left all 49 eligible. No real loans were changed.

## Candidate review · 16 December 2026

| Phase | Implemented and checked in the workspace | Still open |
| --- | --- | --- |
| 1. Case records | Scoped server totals, reviewed intake with duplicate rejection and retry receipts, score contributions, missing data, tier routing, linked hold check, NPA lock, private verified cure, holiday-aware grace and historical event cursor | Validate provisional score scales, working days, authorised exceptions and source of linked balances with a lender. Connect the authoritative ledger. Cases still page by offset, so changing portfolios can shift between pages. |
| 2. Decisions | L1 independent approval path, L2 reviewer queue, permission narrowing and role-change evidence. Validation on execution and local outbox simulation | Provision real accounts and L2 membership, verify cross-role login, version all lender policies and retain failed hosted attempts. Hosted previews do not simulate every subsequent step of a compound change. Approval rechecks in a transaction. |
| 3. Recommendations | Prioritised findings, visible facts, direct case links, investigation and balancing drafts and session dismissal. Grace and repeat-break routines tested. | Findings are calculated for visible rows. Dismissal resets on remount. Durable portfolio-wide notification jobs, monitoring and a deployed scheduler remain open. |
| 4. Ask Kaya | Role-filtered ordered labels, local validated action parameters, city exclusions, controlled draft refinement, editable text, guided case forms and comparison charts | The model handles a constrained vocabulary. It cannot reliably compose arbitrary requests. No signed-in provider test, persistent conversation, Whisper streaming or verified external speech privacy path. Browser dictation requires device support. |
| 5. Staff experience | Role summaries, less crowded phone views, agent-aware case filters and selection, labelled mobile ledgers, review panel, evidence provenance, scroll restoration | Validate custom keyboard and focus paths, tablet orientation, detail overlays and large numbers of cases in browsers. Ledger-specific filters do not all carry over to chat. |
| 6. Assistance | Three-language synthetic assistance preview, preset inbound situations, proposed holds, simulated link dispatch, locally signed payment verification, replay protection and payment matching | No public borrower session, real inbound monitoring, automatic hardship detection, verified contact provider, Razorpay account call, partial-link lifecycle, settlement reversal or live dispatch. The simulation never sends a message. |
| 7. Audit | File inventory, automated checks, static layout review, corrections and retests | Real browser and device matrix, full manual line review, provider integration, live migration verification, rollback rehearsal, performance and accessibility sign-off remain open. |

### Verification and evidence

- **27 automated tests passed** using Node, embedded Postgres and local fixtures. The new multi-tenant test exercises 251 loans, 2,353 initial events, independent approvals, role restrictions, access filtering, calendar grace, repeat scheduling and linked arrears. The second lender is a denial fixture. A separate database test covers populated tenants.
- **Build passed** for the local app and authenticated Pages package, including TypeScript, Worker syntax and ZIP integrity. Dependency advisory scan returned zero known vulnerabilities at test time. It does not validate application logic.
- **Existing pilot only** — authentication endpoint reachable. Anonymous requests denied on three tables, two RPCs and three Worker routes. Old URL redirects and old POST API returns 410. These checks do not exercise new routes on the candidate.
- **UI evidence** — Exercised 30 menu/role combinations in a simulated DOM at 1440 and 390 pixels. Used the compiled demo, synthetic in-memory store and simulated request transport. Opened and rejected a manager allocation. Reviewed 60 static renders from the resulting markup and compiled CSS at 1440 × 900 and 390 × 844. It uses a separate renderer and first-screen views. Selects, charts, fonts and icons can differ. No live borrower records are included.
- **Browser limitation** — Chromium was denied a macOS process bootstrap operation. Firefox and WebKit aborted before opening a page. Browser screenshots, actual touch and keyboard interactions, iOS Safari, Android Chrome, zoom, landscape and screen readers are unverified. The Playwright matrix is in test/visual.mjs. It must run on a host that supports those browsers.

### Defects corrected during review

| Finding | Correction | Evidence |
| --- | --- | --- |
| Mobile insight panel displaced daily tasks | A compact summary opens on demand. Field, caller and executive views now have different headings and relevant summaries. | Second render pass of the four role homes |
| Ledger dates and currency wrapped vertically | Stacked phone cards preserve field labels and combine amount, status and due date. | Phone views of promises, exceptions, payments and follow-ups |
| Rupee glyph missing in the fallback renderer | Bundled Noto Sans Devanagari for ₹ and Indic text | Re-rendered with the bundled font and verified no missing rupee warnings |
| Case filters and selection could broaden an AI draft | Share case table city, route and checked rows with the agent. Reject ambiguous amount and time inputs. | Source review, planner tests and TypeScript build. Browser selection retest outstanding |
| Evidence expansion remounted the workspace | Fetch authorised history on demand and refresh it on reads without changing the selected route | Cursor integration test. Browser navigation retest outstanding |
| Restricted roles could lose context at approval | Recheck maker, approver, permission and loan versions. Filter L2 queue by capability. | Embedded Postgres actor and stale-version tests |
| A failed local write could leave partial state | Stage changes in a separate copy before committing to the persistent store | Atomicity, receipt replay and restart tests |

## Ask Kaya checks · 17 December 2026

- All 33 Node and embedded Postgres checks passed. The tests cover all role projections, incomplete history, duplicate and reversed postings, multiple lenders, 251 cases, 2,100 additional audit entries, revoked assignment, L1/L2 review and rejection of a closed case. The receipt series reconciled with a direct SQL sum. The earlier blanket assumption that a missing feed meant zero is removed.
- Chromium and WebKit exercised the reference questions, Pune filter, explanation, case return, card and receipt drill-downs at 1440 × 940, 390 × 844 and 320 × 844. The desktop caller test excluded Pune, corrected the time and checked the exact IDs before approval. The test observed no write requests until Review, then one preview and one approval, and checked applied evidence. Dictation was stubbed to verify correction before submission.
- Chromium exercised 400 role, page and viewport combinations with zero detected page overflow or clipped controls. Manually inspected a sample of desktop and phone captures. The test captures are in .local/ask and .local/visual. These are browser emulations. Firefox repeatedly failed to create its profile. Physical devices, screen readers and real microphones remain unverified.
- TypeScript, unused-local checks, Vite and the Pages build passed. The Pages ZIP passed an archive integrity check. The deployed pilot and Supabase project were left unchanged.

## Candidate file fingerprints

Candidate scope includes all 54 non-ignored source, configuration, documentation and test files. Fingerprints are the first 12 hexadecimal digits of SHA-256. The register combines automated inspection, test results and targeted manual review. It is not a line-by-line certification.

Git metadata, local state, installed packages and generated outputs have separate handling. The local SQLite database was excluded from sharing. Dependency metadata and the Pages package were checked separately.

| File | Lines | Fingerprint | Review focus and remaining work |
| --- | ---: | --- | --- |
| `.gitignore` | 6 | `b1e3d926cc22` | Local data, generated assets and environment files excluded. Source files remain uncommitted. |
| `AUDIT.md` | 55 | `c230feaa7d27` | Historical scope only. Do not treat the earlier 22-file snapshot as a current review. |
| `IMPLEMENTATION-PLAN.md` | 126 | `1fdc5fdf1b8b` | Seven phases and pending acceptance criteria reconciled in the release review. |
| `KAYA.md` | 100 | `b152337ca6ab` | Requirements baseline. Operational limits still need lender validation. |
| `README.md` | 47 | `9614e8f7226d` | Separates previous hosted version from the local migration. |
| `RELEASE-REVIEW.md` | 48 | `d3033937cc05` | Current decision, limitations, deployment order and rollback gates. |
| `api/data.mjs` | 58 | `6ff48e3fdd0c` | Deterministic synthetic cases and identities. Never deploy. |
| `api/dispatch.mjs` | 63 | `4b5f1cef7764` | Simulated queue rechecks role, ownership, hold, policy and version. No live provider dispatch. |
| `api/engine.mjs` | 531 | `3372b6557d0c` | Role-scoped visibility, imports and compound approvals. Tests cover replay, rejection and stale changes. |
| `api/operations.mjs` | 332 | `f08111343640` | Scheduler, role narrowing and contact group. Local holidays need lender inputs. |
| `api/payment-test.mjs` | 164 | `74b4f9860164` | Test credential prefix, HMAC and amount match. Reversals and provider settlement still pending. |
| `api/rules.mjs` | 123 | `0d6ec8d15a22` | Score boundaries, caps, missing factors and grace tested. Normalisation is provisional. |
| `api/store.mjs` | 126 | `7b8e21855e8a` | Transaction isolation, immutable evidence and signed settlement replay. Local chain lacks independent external anchoring. |
| `cloud/build.mjs` | 42 | `092f6c0bbb9d` | Inspected deployable ZIP contents and credential checks. Keep demo assets separate. |
| `cloud/legacy/_worker.js` | 21 | `7d1f423006c9` | Browser reads redirect, former API retired. Legacy endpoint checked. |
| `cloud/legacy/index.html` | 1 | `1d0b7921e1ed` | Fallback contains a fixed hosted link only. |
| `cloud/worker.mjs` | 218 | `784ed2c2daf2` | Same-origin JSON, caller JWT, allowlisted vocabulary and constrained tool outputs. No account-level rate limit verified. |
| `index.html` | 12 | `9aaac4e3ae4d` | Local demo entry point only. |
| `package-lock.json` | 2180 | `8975b7031d95` | Dependency manifest parsed. Advisory scan recorded separately. |
| `package.json` | 35 | `1dc8f8be8715` | Check build ordering and browser-specific prerequisites. |
| `server.mjs` | 105 | `64346cc2dac1` | Loopback demo, explicit host checks and test-only webhook. No production authentication. |
| `src/advisor.ts` | 351 | `84b4fbd2e9ca` | Deterministic proposals and exclusions. Ambiguous phrasing still requires human review. |
| `src/app.tsx` | 823 | `a9f81e84ff6d` | Role menus, scoped selection, focus restoration and case navigation. Real keyboard pass outstanding. |
| `src/assistance.tsx` | 123 | `c42b6fc89936` | Synthetic reply examples and placeholder GRO details, hidden from hosted users. |
| `src/audit.tsx` | 511 | `3922287b458c` | Operation grouping, filters and limited JSON export. Verify archive completeness before relying on downloads. |
| `src/case.tsx` | 536 | `1be9934bd915` | Interaction forms, preview and hold notices. Real touch and keyboard testing outstanding. |
| `src/dashboard.tsx` | 246 | `bf8e89a30463` | Synthetic comparison view. No claims about live collection outcomes. |
| `src/desks.tsx` | 414 | `59faec2b4ca5` | Agent-specific screens and workload panels rendered with fixtures. |
| `src/domain.ts` | 251 | `74851304ef71` | Date, label, money and eligibility helpers. Server remains authoritative. |
| `src/hosted.tsx` | 555 | `1f60d45640ea` | In-memory sign-in, tenant switch and evidence pagination. Full live verification required. |
| `src/main.tsx` | 14 | `107beaa1ec18` | Demo identities separated from the hosted entry. |
| `src/panels.tsx` | 805 | `7f89e14c72e1` | Review, intake mapping, dictation and conversational drafts. Device speech support unverified. |
| `src/project.json` | 4 | `f750328df19a` | Public endpoint and publishable key only. No administrator key needed. |
| `src/queues.tsx` | 670 | `5b6d288faa67` | Phone ledgers, selection and role restriction controls. Cross-page workload context remains limited. |
| `src/signals.tsx` | 166 | `776b94cf54cb` | Prioritised findings, role summaries and non-persistent dismissal. |
| `src/style.css` | 1039 | `f138285ac527` | Base typography, font fallback, responsive controls. Contrast needs a browser check. |
| `src/workspace.css` | 987 | `89fc8a4fdf96` | Compact agent summaries, mobile cards and navigation. Fixed overlays need device checks. |
| `supabase/migrations/202612160001_foundation.sql` | 92 | `c59c3b424208` | Existing grants, row security and append-only controls. Tenant isolation tested. |
| `supabase/migrations/202612160002_workspace.sql` | 173 | `add2c060319b` | Existing hosted functions. Replaced in staging by 003. Never rerun manually on the current pilot. |
| `supabase/migrations/202612160003_intelligence.sql` | 375 | `a013e4b1031c` | Staged permission and decision controls, intake, calendars, linked accounts, evidence. Embedded database tests passed. Hosted execution pending. |
| `test/advisor.test.mjs` | 60 | `550df070311b` | Synthetic multilingual and allocation prompts. Expand evaluation with lender-approved examples. |
| `test/db.test.mjs` | 57 | `ebb0e0cce820` | Baseline direct grants and tenant isolation. |
| `test/hosted-db.test.mjs` | 70 | `150ac2e44a13` | Transaction, owner and expired access checks in embedded Postgres. |
| `test/hosted.mjs` | 69 | `14136886122c` | Public checks against the existing release only. |
| `test/intelligence.test.mjs` | 156 | `e870bfe567c0` | Large history, two lenders, active roles, grace, escalation and cure gates. |
| `test/payments.test.mjs` | 175 | `1fa476a77e0e` | Mock signed captures and retry across a temporary store restart. No real gateway call. |
| `test/rules.test.mjs` | 182 | `380513fd2deb` | Classification, contact and 10,000-row local import coverage. |
| `test/ui.mjs` | 44 | `839fbbd926de` | Real browser workflow test blocked at launch. |
| `test/visual.mjs` | 118 | `5a8db61832df` | Playwright viewport and overflow checks prepared. Execution blocked at launch. |
| `test/worker.test.mjs` | 63 | `f21abc7408c8` | Allowed tools, constrained prompts and caller forwarding. Uses provider mocks. |
| `test/workflow.test.mjs` | 73 | `87f4c1b8e30d` | Multi-action previews, shared contact rules, expiry and receipts. |
| `tsconfig.json` | 12 | `37b625b77c28` | Strict application typing. Server JavaScript relies on tests and syntax checks. |
| `vite.config.mjs` | 9 | `4ac593974f0d` | Dual local entry points. Separate Cloudflare build required. |
| `workspace.html` | 12 | `1ab03be06715` | Hosted entry and responsive viewport. No demo identity selector. |

The Pages archive passed integrity and entry-point checks. No matches for the tested secret patterns appeared in source or the ZIP. Pattern matching cannot rule out all secrets.

Archive SHA-256  `835d6ff8eaf3989631776b3300765b7a4808977b2e0c6d350e68eccbad6bf490`
