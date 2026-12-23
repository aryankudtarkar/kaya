# Kaya AI

A collections workspace for Indian banks and NBFCs. One case per overdue loan, with role-scoped access, reviewable AI proposals and a case history.

**Synthetic data only.** The [hosted pilot](https://kayaai.pages.dev/) and local build may differ. See the [hosted rollout and audit](docs/release.md) for current pilot capabilities and verification.

## Documentation

| Need | Read |
| --- | --- |
| Voice roadmap and live model verification | [Voice plan](docs/voice-plan.md) · [Groq audit and local setup](docs/groq-audit.md) · [Rerun comparison](docs/groq-rerun.md) · [Final AI audit](docs/ask-kaya-final-audit.md) |
| Lender pitch, slide outline and sample figures | [Designer brief](docs/Kaya-AI-designer-brief.md) |
| Roles, scoring, contact rules and approval requirements | [Product specification](docs/product.md) |
| Layout, copy, components and motion | [Design standard](docs/design.md) · [Motion](docs/motion.md) |
| Setup, database state, tests, deployment and rollback | [Release guide](docs/release.md) |
| Six phases, 20 fixes and verification | [Engineering audit](docs/engineering-audit.md) |
| Ask Kaya changes, test coverage and release limits | [Ask Kaya audit](docs/ask-kaya-audit.md) |
| Browser results and outstanding checks | [UI audit](docs/ui-audit.md) |
| Interaction fixes and final browser checks | [Interaction audit](docs/interaction-audit.md) |
| Voice, touch, keyboard and responsive checks | [Interaction stress audit](docs/interaction-stress.md) |
| December remediation, 39 findings and release limits | [Remediation review](docs/remediation-audit.md) |
| Prior engineering findings and file fingerprints | [Historical evidence](docs/history.md) |

[Watch the earlier walkthrough](docs/media/motion.mp4) · [Compare the earlier desktop and phone layouts](docs/media/ui-review.html)

## Start locally

Use Node 24 and run `npm ci`, `npm test`, then `npm run dev`. Open [the landing page](http://127.0.0.1:4317/home) or [the demo](http://127.0.0.1:4317/app). Restart the server after API changes. The demo allows role switching and stores its data in .local/portfolio-v4.db. Keep it on loopback.

Use [local sign-in](http://127.0.0.1:4317/workspace.html) for the authenticated workspace. See the [release guide](docs/release.md) before running migrations or publishing.

## Where the demo numbers come from

[demo-loans.csv](api/demo-loans.csv) contains the opening snapshot of 248 synthetic loans. A new local database validates it through the same [CSV intake](api/intake.mjs) as an uploaded loan file. [The demo initializer](api/data.mjs) creates related receipts, promises, arrears, assignments, holds and tasks once, keyed by loan ID and the IST start date. The CSV balance already reflects those receipts. Never subtract them a second time.

Once initialized, SQLite owns the records. Editing the CSV does not rewrite a running portfolio. The previous database remains at `.local/demo.db`. Use `KAYA_EPHEMERAL=1 npm run dev` for a fresh in-memory run. Imported loans receive no fabricated ledger or history. The public showcase uses a separate dated export of the same synthetic source. Refresh it with `node test/tour-data.mjs` and check it with `npm test`.

Overview groups historical receipts by the loan’s current route and uses complete calendar months. Recovery performance uses rolling days through today. Compare the same dates, cities and case scope in Ask Kaya. An empty group or incomplete receipt coverage gives an unavailable total. A covered period with no receipts gives zero.

## Ask Kaya

Managers and executives start in a conversation. Select New conversation in the sidebar to begin again. Field and calling teams start on their desks. On a filtered list, ask a question and choose a scope before Kaya retrieves the answer. Ask “Which customers should I follow up myself?”, then “only Pune”, “why the first one?” and “show the cases”. Open an individual case and return to the conversation. In a new chat, ask “How has collection developed?” and select a month. Ask “How many cases are open?” and open each subset.

Try “Compare Pune and Mumbai from 1 October 2026 to 30 November 2026”, followed by “Show this weekly instead”. Use a period covered by your data. The demo seeds the previous twelve complete months. Use Recent activity to inspect or clear the latest 25 steps.

Switch to Meera, open Ask Kaya and select the priority prompt. Enter “For those cases, exclude Pune and prepare tomorrow’s callbacks”. Give a time such as 14:30, review the references, then edit or discard the draft. Review submits a versioned preview. Approval schedules internal work only.

## Try each role

1. As a manager, inspect team workload, filter cases and preview an allocation. Remove an item or revise the proposal. Approve the remaining changes or record a rejection reason.
2. Open the audit explorer. Filter by actor, event, source, date or decision. Expand a grouped operation and open a case to see the individual changes. Historical records without a stored difference remain labelled as legacy. The JSON export omits notes, raw searches and decision reasons. Treat exported references as confidential.
3. As a field agent on a phone, select an assigned visit and enter the outcome, date and notes. Add a promise and follow-up to the same review. Check the commitment in the promise ledger.
4. As a caller, check eligibility and the previous outcome before recording a simulated call. Flag hardship and verify that further contact is blocked. Return as manager to investigate the hold.
5. As an executive, compare portfolio exposure and inspect access. The demo can narrow role permissions. Full custom L1/L2 delegation remains open.

## Interface code

Shared components live in `src/components/ui`. The Featurebase captures inform the shared palette and motion. The Corbel reference by Code and Chill informed the dashboard controls. Start with `src/theme.css` for tokens, `src/studio.css` for workspace layout, `src/controls.css` for pickers and filters, and `src/motion.ts` and `src/motion.css` for animation. Overview starts at 12 complete months and Ask Kaya at six.
