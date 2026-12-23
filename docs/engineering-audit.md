# Kaya AI · Engineering audit, 18 December 2026

The six phases cover the 20 approved findings. All results below use synthetic data. The hosted changes were tested using the local Pages package and embedded PostgreSQL.

| Phase | Findings | Implemented changes |
| --- | --- | --- |
| 1. Financial records | 1, 3, 4, 6 | The latest verified balance drives the case and portfolio total. Older statements cannot replace it. Local and database scoring use the same rounding, including the 34.5 boundary. Intake establishes an open case. A separate protected feed accepts balances, receipts, reversals and explicit coverage. Local settlement closes the case when arrears clear. A partial payment removes any unsupported component split. |
| 2. Ask Kaya | 2, 11, 12, 15, 16 | Scope applies before arithmetic. Named months and quarters resolve to explicit dates. Missing or ambiguous periods prompt clarification. Excluding NPA preserves the named cities. Saved balance answers retain their timestamp and have a separate recalculation action. Reopened reports identify current evidence. Demo coverage ends at the snapshot date. |
| 3. Evidence and reconciliation | 5, 9, 13, 14, 18, 20 | A scheduled job tracks successful and missed promise checks. Hosted promise status and grace dates come from PostgreSQL. The audit includes promise amounts and callback times. Counts and exports use matching events, with full operation details available separately. Hosted views display the last recorded interaction and flag unavailable counts. Queue and case views use the same receipt labels. |
| 4. Large selections | 7, 8, 17 | Reviews show up to 500 actions and disclose remaining work. Recheck eligibility after approval. Saved threads share repeated selections using the existing case version dictionary. Hosted files of up to 10,000 loans use 1,000-row batches inside a single transaction. |
| 5. Workspace refresh | 10, 19 | The server checks current grants on every request. It returns a revision, permitted case versions, summary and evidence changes. Changed cases load in pages of 250 with a final revision check. Changes to permissions, calendars or related holds invalidate cached data. Case history is indexed once per refresh. |
| 6. Verification | All | Regression tests, embedded database migrations, browser checks and both production builds. |

## Evidence

- 44 automated tests passed. The hosted database test validated, saved and replayed 10,000 loans, rejected duplicate identifiers, rolled back a late batch failure and checked the resulting portfolio total. Two approval attempts produced one success in embedded PostgreSQL. This does not establish multi-connection performance.
- The allocation test processed 20 review batches of 500. A 25-turn conversation over 10,000 UUIDs fit within the hosted storage limit. Many distinct selections or long messages can still reach that limit.
- The browser tests checked filtered amounts against the source portfolio, Pune and Mumbai with NPA excluded, saved answers, scope confirmation, approvals, role switching and evidence. A simulated hosted account loaded 251 cases in two pages and fetched no case pages on an unchanged poll.
- Chromium and WebKit each completed 360 role and viewport checks at ten sizes from 320 to 1920 pixels wide. Layout assertions found no overflow, clipping or bottom navigation overlap. Interaction and automated accessibility checks passed across 29 views per engine. The first WebKit run was interrupted by a reload and the full rerun passed. Selected desktop and phone captures were also inspected manually.
- Motion checks covered reduced and standard motion at 1440 and 390 pixels. The landing page ran at eight widths per engine. The packaged Pages simulation covered routes, sign-in, refresh and accessibility at desktop and mobile sizes.

## Release boundary

See the [release guide](release.md) for migration order and scheduler setup. No live database, Pages deployment, lender account, external payment or inference service was changed or tested. Initial workspace load still retrieves all permitted cases in bounded pages for local analysis. Measure first-load latency, database timeouts and concurrent writes on the target infrastructure before a pilot.
