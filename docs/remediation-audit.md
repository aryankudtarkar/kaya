# Kaya remediation review · 19 December 2026

[Original product findings](product-audit.md) · [UI findings](ui-ux-audit.md) · [Eight-phase plan](remediation-plan.md)

**Local synthetic review complete. Keep the hosted release on hold.** All 39 findings have changes. P13 and P18 have narrower implementations than the full lifecycle described in the plan. Phase 8 has outstanding environment checks. The results below apply to the demo, local Worker simulation and isolated PostgreSQL fixtures.

## 1. Loan selection · P01–P04, P11, P12

Ask Kaya resolves supported conditions before computing results or drafting assignments. It asks for missing ranking criteria and rejects unsupported allocation conditions. The regression suite compares individual IDs against independent filters on the 18 December fixture.

| Condition | Matching loans | Eligible for allocation |
|---|---:|---:|
| No broken promises | 176 | 25 |
| Exclude Bengaluru and Pune | 138 | 22 |
| Over 90 days past due | 36 | 4 |
| Active promise | — | 0 |

The tests also cover missing payment coverage, November receipts, rupee thresholds, numeric and written agent limits and selected city questions in English, Hindi and Marathi. Natural-language coverage is bounded. Pilot operators should check the actual proposal rows before approving.

## 2. Approval and scope · P05, P06, U17, U19

The caller desk and Ask Kaya use the same queue. Empty queues disable the shortcut. A manager who loses allocation rights reaches read-only Cases through Ready to assign. Both conversation entry points preserve the pinned scope. Inspection is local, Check proposal requests a preview and confirmation is separate. PostgreSQL tests cover stale versions, reviewer levels and replay.

## 3. Lifecycle and retries · P07, P08, P19

Clearing arrears on KL-10493 left 247 open loans, preserved the receipt and removed collection alerts. With Monday marked a holiday, Friday's promise remained within grace on Tuesday. A browser test discarded a successful invitation response after commit and verified that the next attempt reused the receipt key. This protection covers an immediate identical retry in the same workspace. After a reload or different write, check the audit history before repeating an uncertain operation.

## 4. Navigation and resizing · P09, P10, U14, U20

Ledger filters survive case drill-down. Allocation search retains selected IDs and blocks preview while checked rows are hidden. Chat switches scroll containers at the responsive breakpoint. The composer stayed visible through a 15-turn resize from 1440 to 1024, 390, 320 and back to 1440. The chat returns to the latest turn, so reading position in an older response can change. At 200% CSS zoom the Cases header controls had separate bounds in both engines.

## 5. Navigation and daily work · U01–U04, U08–U11, U15, U18

Removed duplicate mobile and allocation actions, distinguished snapshot, comparison and exposure views, separated future visits, surfaced the queue-wide call restriction and prioritised overdue work. Ledgers now have local text and date filters. Simple answers give the count once.

## 6. Evidence and intake · P14, P17, P18, U05–U07, U12, U13

The import UI distinguishes missing values and historical coverage. Audit groups retain individual events. Alerts group related work and approvals explain reviewer responsibility. The browser walkthrough imported AUDIT-123, assigned it, logged a visit, rejected a hold and checked the executive view. Seven events became eight after correcting Pune to Hyderabad. The rejection remained visible. English, Hindi and Marathi assistance showed ₹42,000.

**P18 is partial.** The versioned correction supports city only. Financial updates require the trusted reconciliation path. Broader corrections to product and loan details remain outside the form.

## 7. Administration and hosted capabilities · P13, P15, P16, U16

The UI separates membership changes from grouping by role. Named restrictions can be reused on another member of the same base role. Applying restrictions cannot restore a removed privilege. Invitations and restorations create audited requests for a lender administrator. Revocation invalidates membership. Unsupported hosted reports and actions are hidden or disabled.

**P13 is partial.** Reusable restrictions depend on existing members. There is no independent versioned role catalogue. An authorised administrator still handles identity verification, invitation delivery and access restoration. The tests checked request creation, denial and revocation locally and in PGlite.

## 8. Verification and release decision

- 54 Node tests passed. Both builds passed and the Pages ZIP passed its integrity check.
- The layout sweep covered 36 role and navigation combinations at ten sizes per engine, including 320 × 568. Chromium and WebKit each recorded 360 passes. These are automated layout checks with selected visual inspections.
- The interaction suite exercised 29 states per engine with zero reported layout errors or axe findings. The home page passed eight widths per engine. Both normal and reduced motion passed at desktop and phone widths.
- UI, Ask Kaya, reports and exports, copilot, remediation and packaged Pages simulation passed. Initial overlapping runs had timeouts and a missing Worker during rebuild. Separate reruns passed. The final compact header adjustment received a targeted zoom and interaction recheck.
- [Regression tests](../test/remediation.mjs) · [Exact selection and lifecycle](../test/cohort.test.mjs) · [Administration](../test/admin.test.mjs) · [Release steps](release.md)

**Before lender use**, apply and verify the migrations in an isolated authenticated tenant. Exercise real multi-user concurrency, stale sessions after revocation, invitation fulfilment and restoration, live Groq with synthetic inputs and Razorpay test callbacks. Repeat on physical phones with software keyboards, native browser zoom and screen readers. The local review does not establish production readiness.
