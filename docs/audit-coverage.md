# Audit coverage · 18 December 2026

Local synthetic fixtures. [Findings](product-audit.md) · [Screenshots](ui-ux-audit.md) · [Plan](remediation-plan.md)

## 1. Screen inventory

The visual suite opened all 36 role and navigation combinations below. Each ran at ten sizes in both Chromium and WebKit. A layout pass means the suite found a heading and no measured overflow, clipped controls outside designated scrollers or bottom-tab overlap. It does not establish task success. Counts below cover the additional desktop control sweep. Separate chat and drawer tests follow.

| Screen key | Visible heading | Control samples | Layout |
|---|---|---:|---|
| manager-0 | Portfolio snapshot | 36 | Passed |
| manager-1 | Allocation | 9 | Passed |
| manager-2 | Team | 5 | Passed |
| manager-3 | Approvals | 1 | Passed |
| manager-4 | Follow-ups | 3 | Passed |
| manager-5 | Promises | 3 | Passed |
| manager-6 | Exceptions | 2 | Passed |
| manager-7 | Payments | 3 | Passed |
| manager-8 | Audit explorer | 17 | Passed |
| manager-9 | Operations overview | 20 | Passed |
| manager-10 | Cases | 12 | Passed |
| manager-chat | How can I help, Ananya? | 0 | Passed |
| field-0 | Follow-ups | 2 | Passed |
| field-1 | Promises | 2 | Passed |
| field-2 | Approvals | 0 | Passed |
| field-3 | My activity | 8 | Passed |
| field-4 | Today’s visits | 4 | Passed |
| field-5 | My queue | 9 | Passed |
| field-chat | How can I help, Rahul? | 0 | Passed |
| caller-0 | Follow-ups | 2 | Passed |
| caller-1 | Promises | 3 | Passed |
| caller-2 | Approvals | 0 | Passed |
| caller-3 | My activity | 8 | Passed |
| caller-4 | Calling desk | 13 | Passed |
| caller-5 | My queue | 10 | Passed |
| caller-chat | How can I help, Meera? | 0 | Passed |
| executive-0 | Recovery performance | 15 | Passed |
| executive-1 | Performance | 6 | Passed |
| executive-2 | Promises | 3 | Passed |
| executive-3 | Payments | 3 | Passed |
| executive-4 | Exceptions | 2 | Passed |
| executive-5 | People & roles | 9 | Passed |
| executive-6 | Audit explorer | 16 | Passed |
| executive-7 | Portfolio snapshot | 26 | Passed |
| executive-8 | Cases | 10 | Passed |
| executive-chat | How can I help, Arjun? | 0 | Passed |

The sizes were 1920×1080, 1440×900, 1280×720, 1024×768, 768×1024, 430×932, 390×844, 360×800, 320×568 and 844×390. The temporary visual runner changed the default 320×640 to 320×568. All 720 captures passed the static checks. Dynamic resizing failed separately in U14.

## 2. Interaction evidence

| Path | Result | Evidence and limits |
|---|---|---|
| Root → /home → /app | Passed | Both engines, eight widths on home, autoplay scenes, mailto targets, log in, reload, legacy case URL. Mobile menu anchors reached demo, workflow and controls. No email sent. |
| Local /workspace.html | Partial | Sign-in layout checked including 720×450. Authenticated production and recovery flows untested. |
| Sidebar, more tools, search, role switching, alerts | Mixed | Ctrl+K focused search. Acknowledgement appeared in audit. Allocation search and restricted shortcuts failed. |
| Overview and operations | Passed navigation with exceptions | Tested every month bar, period, route, metric, decision category and branch in the sweep. Restricted manager failed P06. |
| Cases and allocation | Mixed | Status, city, route, sorting, mobile apply/cancel/reset, checkbox selection, show more, balance preview, rejection, manual assignment and approval. Search drops the selection. |
| CSV | Passed | Duplicate rejected at row 3. Corrected one-row file validated and imported. 10,000-row engine test passed. Individual remapping permutations untested. |
| Loan details | Passed navigation | Opened Overview, Activity, Promises, Payments and Audit under all four roles. Opened enabled action forms on one loan per role. Empty historical evidence and missing product display noted separately. |
| Field and caller | Mixed | Visit outcomes and approved visit, note, promise, hold, follow-up and completion forms, queue selection, next case and callbacks. Caller scope failed P05. Out-of-hours call and link buttons disabled. |
| Borrower simulation | Mixed | Switched languages and all four inbound scenarios. Previewed and rejected a dispute. No borrower contacted. |
| Ledgers | Mixed | Status pickers, case links, pagination where available. Default ordering and return state need work. |
| Audit | Passed core flow | Inspected rejection, applied visit, acknowledgement, case search, filters, reset, save, export trigger. Hosted archive cursor covered in database tests. |
| Roles | Mixed | Opened seven people, Roles, edit/review/apply restrictions and switched into restricted account. L1/L2 tested in database simulation only. |
| Chat and history | Mixed | Scope prompt, recent activity, pin/unpin, rename, archive/restore/delete on disposable chat, reload, contextual lookup, dictation simulation, 15 turns. Wrong lists and drafts reproduced. |
| Reports | Mixed | City comparison, weekly follow-up, agent regrouping, hover citation and evidence opened. CSV, Markdown, Excel XML, evidence JSON, SVG and PNG downloaded. Print, clipboard and all exported cell values not verified. |
| Proposals | Mixed | Accept to inline preview, review drawer, reject, edit, callback approval, field visit approval, duplicate execution tests. See P01–P03. |
| Resilience | Mixed | Empty portfolio, long IDs, multilingual city, large amount, missing DPD/score, delayed API, failed request, retry, offline message, 200% CSS zoom stress and resize. Native browser zoom and physical keyboards untested. |
| Accessibility and motion | Partial | 29 interaction checks per engine with zero reported axe or layout findings. Chromium motion suite passed desktop/mobile in both motion preferences. Keyboard checks included picker focus, Escape and search. No assistive-technology user study. |
| Regression | Passed | npm test passed 49/49. Browser suites interaction, ui, copilot, ask, reports, motion, home and pages passed. Additional tests exposed failures outside those assertions. |

## 3. Control log

262 representative samples, grouped by screen and similar label or row pattern. The first sweep clicked 243, two were disabled and 17 became hidden after switching period, visit tab or role tab. All 17 were exercised in follow-up runs. A passed click means the control accepted interaction. It does not certify the financial result. The destination column records the visible heading, drawer, option or URL fragment, so in-place updates can have identical destinations. Repeated rows, every nested menu permutation and every combination of account state and device were not individually exercised.

| Screen | Control | Click | Observed surface |
|---|---|---|---|
| manager-0 | Plan allocation | Passed | Allocation |
| manager-0 | Export | Passed | Portfolio snapshot |
| manager-0 | All cases | Passed | Portfolio snapshot |
| manager-0 | Call | Passed | Portfolio snapshot |
| manager-0 | Field | Passed | Portfolio snapshot |
| manager-0 | Digital | Passed | Portfolio snapshot |
| manager-0 | Review | Passed | Portfolio snapshot |
| manager-0 | Open cases 248 36 classified NPA | Passed | Portfolio snapshot |
| manager-0 | Open arrears ₹22,23,650 Across open loans | Passed | Portfolio snapshot |
| manager-0 | Net collections ₹3,11,967 Nov 26 · -44.8% MoM | Passed | Portfolio snapshot |
| manager-0 | Loans blocked from contact 8 Includes linked loans | Passed | Portfolio snapshot |
| manager-0 | Review cases | Passed | Portfolio snapshot |
| manager-0 | 3M | Passed | Portfolio snapshot |
| manager-0 | Dec 2025 · ₹6,90,500 | Passed on retest | Month selected |
| manager-0 | Jan 2026 · ₹7,31,450 | Passed on retest | Month selected |
| manager-0 | Feb 2026 · ₹7,34,000 | Passed on retest | Month selected |
| manager-0 | Mar 2026 · ₹8,10,950 | Passed on retest | Month selected |
| manager-0 | Apr 2026 · ₹8,37,450 | Passed on retest | Month selected |
| manager-0 | May 2026 · ₹8,01,900 | Passed on retest | Month selected |
| manager-0 | Jun 2026 · ₹7,80,000 | Passed on retest | Month selected |
| manager-0 | Jul 2026 · ₹8,36,150 | Passed on retest | Month selected |
| manager-0 | Aug 2026 · ₹8,75,100 | Passed on retest | Month selected |
| manager-0 | Sept 2026 · ₹8,00,095 | Passed | Portfolio snapshot |
| manager-0 | Oct 2026 · ₹5,64,799 | Passed | Portfolio snapshot |
| manager-0 | Nov 2026 · ₹3,11,967 | Passed | Portfolio snapshot |
| manager-0 | Monthly totals and receipt counts | Passed | Portfolio snapshot |
| manager-0 | SMA-0 78 31.5% | Passed | Portfolio snapshot |
| manager-0 | NPA 36 14.5% | Passed | Portfolio snapshot |
| manager-0 | 8 Dispute hold Open an internal investigation ₹72,950 | Passed | Portfolio snapshot |
| manager-0 | 9 Repeat promise break Review the escalation before outreach ₹84,900 | Passed | Portfolio snapshot |
| manager-0 | 14 Follow-up due Follow up by 13:30 IST · 2026-12-17 ₹1,55,500 | Passed | Portfolio snapshot |
| manager-0 | 4 Payment check needed Verify the payment match before another reminder ₹55,150 | Passed | Portfolio snapshot |
| manager-0 | 8 Incomplete risk inputs Verify source data before assigning ₹83,500 | Passed | Portfolio snapshot |
| manager-0 | 28 Approaching NPA Check arrears and contact history ₹3,68,850 | Passed | Portfolio snapshot |
| manager-0 | 42 Missed commitment Check for a late payment ₹3,78,850 | Passed | Portfolio snapshot |
| manager-0 | 17 No assigned agent Balance workload ₹1,08,850 | Passed | Portfolio snapshot |
| manager-1 | Import CSV | Passed | Allocation / Import cases |
| manager-1 | Balance 43 eligible | Passed | Allocation / Review proposal / #proposal/635a3a23-bad9-4fc3-bc39-0daebe3fa44a |
| manager-1 | All cities | Passed | Allocation / All cities |
| manager-1 | All routes | Passed | Allocation / All routes |
| manager-1 | Sort · Priority | Passed | Allocation / Priority |
| manager-1 | checkbox | Passed | Allocation |
| manager-1 | Select KL-10695 | Passed | Allocation |
| manager-1 | KL-10695 | Passed | KL-10695 · Mumbai / #case/KL-10695 |
| manager-1 | Show more | Passed | Allocation |
| manager-2 | RP Rahul Patil Field agent 11 cases | Passed | Cases |
| manager-2 | SJ Sneha Joshi Field agent 8 cases | Passed | Cases |
| manager-2 | AS Amit Shah Field agent 12 cases | Passed | Cases |
| manager-2 | MN Meera Nair Telecaller 63 cases | Passed | Cases |
| manager-2 | VS Vikram Singh Telecaller 55 cases | Passed | Cases |
| manager-3 | Assign case · 43 actions 18 Dec 2026, 10:37 pm IST · Kaya rules Pending | Passed | Approvals / Review proposal / #proposal/635a3a23-bad9-4fc3-bc39-0daebe3fa44a |
| manager-4 | Status · All statuses | Passed | Follow-ups / All statuses |
| manager-4 | KL-10628 | Passed | KL-10628 · Mumbai / #case/KL-10628 |
| manager-4 | More records | Passed | Follow-ups |
| manager-5 | Status · All statuses | Passed | Promises / All statuses |
| manager-5 | KL-10685 | Passed | KL-10685 · Delhi / #case/KL-10685 |
| manager-5 | More records | Passed | Promises |
| manager-6 | Status · All statuses | Passed | Exceptions / All statuses |
| manager-6 | KL-10704 | Passed | KL-10704 · Delhi / #case/KL-10704 |
| manager-7 | Status · All statuses | Passed | Payments / All statuses |
| manager-7 | KL-10695 | Passed | KL-10695 · Mumbai / #case/KL-10695 |
| manager-7 | More records | Passed | Payments |
| manager-8 | Search history | Passed | Audit explorer |
| manager-8 | All actors | Passed | Audit explorer / All actors |
| manager-8 | All actions | Passed | Audit explorer / All actions |
| manager-8 | All outcomes | Passed | Audit explorer / All outcomes |
| manager-8 | All sources | Passed | Audit explorer / All sources |
| manager-8 | From | Passed | Audit explorer |
| manager-8 | Through | Passed | Audit explorer |
| manager-8 | Reset | Passed | Audit explorer |
| manager-8 | Save filters | Passed | Audit explorer |
| manager-8 | Export groups | Passed | Audit explorer |
| manager-8 | Case allocation · Proposed Ananya Rao · 18 Dec 2026, 10:37 pm IST 43 proposed · 0 changed | Passed | Audit explorer |
| manager-8 | Operation reference | Passed | Audit explorer |
| manager-8 | Inspect proposal | Passed | Audit explorer / Review proposal / #proposal/635a3a23-bad9-4fc3-bc39-0daebe3fa44a |
| manager-8 | Open case | Passed | KL-10661 · Pune / #case/KL-10661 |
| manager-8 | Inspect loan · KL-10661 | Passed | Audit explorer / KL-10661 |
| manager-8 | Case allocation · Proposed Ananya Rao · 18 Dec 2026, 10:37 pm IST | Passed | Audit explorer |
| manager-8 | Evidence fingerprint · #43 | Passed | Audit explorer |
| manager-9 | View portfolio | Passed | Portfolio snapshot |
| manager-9 | Import CSV | Passed | Operations overview / Import cases |
| manager-9 | Plan allocation | Passed | Allocation |
| manager-9 | Ready to assign 43 ₹32.62 L outstanding | Passed | Allocation |
| manager-9 | Follow-ups due 14 ₹10.05 L outstanding | Passed | Follow-ups |
| manager-9 | Near NPA 35 ₹27.65 L outstanding | Passed | Cases |
| manager-9 | Active holds 7 ₹5.35 L outstanding | Passed | Exceptions |
| manager-9 | 7 active holds · 8 loans blocked from contact, including linked loans | Passed | Cases |
| manager-9 | Manager review Missing inputs or bureau data 9 | Passed | Cases |
| manager-9 | Broken commitments Follow up on missed payments 72 | Passed | Cases |
| manager-9 | Repeat breaks Escalated for a manager decision 9 | Passed | Cases |
| manager-9 | Due today Promises awaiting confirmation 8 | Passed | Cases |
| manager-9 | Pending decisions Review proposals before expiry 1 | Passed | Approvals |
| manager-9 | Allocate | Passed | Allocation |
| manager-9 | All cases | Passed | Cases |
| manager-9 | Pune | Passed | Cases |
| manager-9 | Delhi | Passed | Cases |
| manager-9 | Chennai | Passed | Cases |
| manager-9 | Mumbai | Passed | Cases |
| manager-9 | Bengaluru | Passed | Cases |
| manager-10 | Import CSV | Passed | Cases / Import cases |
| manager-10 | All 248 | Passed | Cases |
| manager-10 | Promises due 8 | Passed | Cases |
| manager-10 | Ready to assign 43 | Passed | Cases |
| manager-10 | On hold 8 | Passed | Cases |
| manager-10 | Near NPA 35 | Passed | Cases |
| manager-10 | Broken promises 72 | Passed | Cases |
| manager-10 | All cities | Passed | Cases / All cities |
| manager-10 | All routes | Passed | Cases / All routes |
| manager-10 | Sort · Priority | Passed | Cases / Priority |
| manager-10 | KL-10695 | Passed | KL-10695 · Mumbai / #case/KL-10695 |
| manager-10 | Show more | Passed | Cases |
| field-0 | Status · All statuses | Passed | Follow-ups / All statuses |
| field-0 | KL-10673 | Passed | KL-10673 · Bengaluru / #case/KL-10673 |
| field-1 | Status · All statuses | Passed | Promises / All statuses |
| field-1 | KL-10555 | Passed | KL-10555 · Bengaluru / #case/KL-10555 |
| field-3 | Search history | Passed | My activity |
| field-3 | All actions | Passed | My activity / All actions |
| field-3 | All outcomes | Passed | My activity / All outcomes |
| field-3 | All sources | Passed | My activity / All sources |
| field-3 | From | Passed | My activity |
| field-3 | Through | Passed | My activity |
| field-3 | Reset | Passed | My activity |
| field-3 | Save filters | Passed | My activity |
| field-4 | To visit | Passed | Today’s visits |
| field-4 | Completed | Passed | Today’s visits |
| field-4 | On hold | Passed | Today’s visits |
| field-4 | Open visit | Passed on retest | Visit case |
| field-5 | All 11 | Passed | My queue |
| field-5 | Promises due 0 | Passed | My queue |
| field-5 | On hold 0 | Passed | My queue |
| field-5 | Near NPA 2 | Passed | My queue |
| field-5 | Broken promises 7 | Passed | My queue |
| field-5 | All cities | Passed | My queue / All cities |
| field-5 | All routes | Passed | My queue / All routes |
| field-5 | Sort · Priority | Passed | My queue / Priority |
| field-5 | KL-10548 | Passed | KL-10548 · Chennai / #case/KL-10548 |
| caller-0 | Status · All statuses | Passed | Follow-ups / All statuses |
| caller-0 | KL-10636 | Passed | KL-10636 · Pune / #case/KL-10636 |
| caller-1 | Status · All statuses | Passed | Promises / All statuses |
| caller-1 | KL-10710 | Passed | KL-10710 · Mumbai / #case/KL-10710 |
| caller-1 | More records | Passed | Promises |
| caller-3 | Search history | Passed | My activity |
| caller-3 | All actions | Passed | My activity / All actions |
| caller-3 | All outcomes | Passed | My activity / All outcomes |
| caller-3 | All sources | Passed | My activity / All sources |
| caller-3 | From | Passed | My activity |
| caller-3 | Through | Passed | My activity |
| caller-3 | Reset | Passed | My activity |
| caller-3 | Save filters | Passed | My activity |
| caller-4 | Calling queue · All | Passed | Calling desk / All |
| caller-4 | KL-10636 · Pune Blocked · 17 Dec 2026 · 15:30 · 52 DPD | Passed | Calling desk |
| caller-4 | KL-10572 · Pune Blocked · 17 Dec 2026 · 14:30 · 49 DPD | Passed | Calling desk |
| caller-4 | Full case | Passed | KL-10572 · Pune / #case/KL-10572 |
| caller-4 | Next case | Passed | Calling desk |
| caller-4 | Log call | Blocked by policy | — |
| caller-4 | Record promise | Passed | Calling desk |
| caller-4 | Simulate payment link | Blocked by policy | — |
| caller-4 | Add note | Passed | Calling desk |
| caller-4 | Apply hold | Passed | Calling desk |
| caller-4 | Schedule follow-up | Passed | Calling desk |
| caller-4 | Complete task | Passed | Calling desk |
| caller-4 | Why are some actions unavailable? | Passed | Calling desk |
| caller-5 | All 63 | Passed | My queue |
| caller-5 | Promises due 3 | Passed | My queue |
| caller-5 | On hold 3 | Passed | My queue |
| caller-5 | Near NPA 4 | Passed | My queue |
| caller-5 | Broken promises 21 | Passed | My queue |
| caller-5 | All cities | Passed | My queue / All cities |
| caller-5 | All routes | Passed | My queue / All routes |
| caller-5 | Sort · Priority | Passed | My queue / Priority |
| caller-5 | KL-10710 | Passed | KL-10710 · Mumbai / #case/KL-10710 |
| caller-5 | Show more | Passed | My queue |
| executive-0 | Recovery period · Last 14 days | Passed | Recovery performance / Last 7 days |
| executive-0 | Total outstanding ₹1.74 Cr Across 248 active cases | Passed | Cases |
| executive-0 | Recovered · 5 Dec 2026 – 18 Dec 2026 ₹88,353 7% vs prior period | Passed | Payments |
| executive-0 | Active promises 53 ₹2.32 L promised | Passed | Promises |
| executive-0 | At risk of NPA 35 76–90 days overdue | Passed | Cases |
| executive-0 | Digital 46 | Passed | Cases |
| executive-0 | Call 149 | Passed | Cases |
| executive-0 | Field 44 | Passed | Cases |
| executive-0 | Review 9 | Passed | Cases |
| executive-0 | Group exposure by · city | Passed | Recovery performance / city |
| executive-0 | Pune 64 cases · 17 with breaks ₹42.96 L | Passed | Cases |
| executive-0 | Delhi 56 cases · 11 with breaks ₹37.80 L | Passed | Cases |
| executive-0 | Chennai 42 cases · 12 with breaks ₹32.13 L | Passed | Cases |
| executive-0 | Bengaluru 46 cases · 13 with breaks ₹31.30 L | Passed | Cases |
| executive-0 | Mumbai 40 cases · 19 with breaks ₹29.88 L | Passed | Cases |
| executive-1 | Group exposure by · city | Passed | Performance / city |
| executive-1 | Pune 64 cases · 17 with breaks ₹42.96 L | Passed | Cases |
| executive-1 | Delhi 56 cases · 11 with breaks ₹37.80 L | Passed | Cases |
| executive-1 | Chennai 42 cases · 12 with breaks ₹32.13 L | Passed | Cases |
| executive-1 | Bengaluru 46 cases · 13 with breaks ₹31.30 L | Passed | Cases |
| executive-1 | Mumbai 40 cases · 19 with breaks ₹29.88 L | Passed | Cases |
| executive-2 | Status · All statuses | Passed | Promises / All statuses |
| executive-2 | KL-10685 | Passed | KL-10685 · Delhi / #case/KL-10685 |
| executive-2 | More records | Passed | Promises |
| executive-3 | Status · All statuses | Passed | Payments / All statuses |
| executive-3 | KL-10695 | Passed | KL-10695 · Mumbai / #case/KL-10695 |
| executive-3 | More records | Passed | Payments |
| executive-4 | Status · All statuses | Passed | Exceptions / All statuses |
| executive-4 | KL-10704 | Passed | KL-10704 · Delhi / #case/KL-10704 |
| executive-5 | People | Passed | People & roles |
| executive-5 | Roles | Passed | People & roles |
| executive-5 | AR Ananya Rao Manager · 0 assignments | Passed on retest | Permission review |
| executive-5 | RP Rahul Patil Field agent · 11 assignments | Passed on retest | Permission review |
| executive-5 | SJ Sneha Joshi Field agent · 8 assignments | Passed on retest | Permission review |
| executive-5 | AS Amit Shah Field agent · 12 assignments | Passed on retest | Permission review |
| executive-5 | MN Meera Nair Telecaller · 63 assignments | Passed on retest | Permission review |
| executive-5 | VS Vikram Singh Telecaller · 55 assignments | Passed on retest | Permission review |
| executive-5 | AM Arjun Mehta Executive · 0 assignments | Passed on retest | Permission review |
| executive-6 | Search history | Passed | Audit explorer |
| executive-6 | All actors | Passed | Audit explorer / All actors |
| executive-6 | All actions | Passed | Audit explorer / All actions |
| executive-6 | All outcomes | Passed | Audit explorer / All outcomes |
| executive-6 | All sources | Passed | Audit explorer / All sources |
| executive-6 | From | Passed | Audit explorer |
| executive-6 | Through | Passed | Audit explorer |
| executive-6 | Reset | Passed | Audit explorer |
| executive-6 | Save filters | Passed | Audit explorer |
| executive-6 | Export groups | Passed | Audit explorer |
| executive-6 | Case allocation · Proposed Ananya Rao · 18 Dec 2026, 10:37 pm IST 43 proposed · 0 changed | Passed | Audit explorer |
| executive-6 | Operation reference | Passed | Audit explorer |
| executive-6 | Open case | Passed | KL-10661 · Pune / #case/KL-10661 |
| executive-6 | Inspect loan · KL-10661 | Passed | Audit explorer / KL-10661 |
| executive-6 | Case allocation · Proposed Ananya Rao · 18 Dec 2026, 10:37 pm IST | Passed | Audit explorer |
| executive-6 | Evidence fingerprint · #43 | Passed | Audit explorer |
| executive-7 | Export | Passed | Portfolio snapshot |
| executive-7 | All cases | Passed | Portfolio snapshot |
| executive-7 | Call | Passed | Portfolio snapshot |
| executive-7 | Field | Passed | Portfolio snapshot |
| executive-7 | Digital | Passed | Portfolio snapshot |
| executive-7 | Review | Passed | Portfolio snapshot |
| executive-7 | Open cases 248 36 classified NPA | Passed | Portfolio snapshot |
| executive-7 | Open arrears ₹22,23,650 Across open loans | Passed | Portfolio snapshot |
| executive-7 | Net collections ₹3,11,967 Nov 26 · -44.8% MoM | Passed | Portfolio snapshot |
| executive-7 | Loans blocked from contact 8 Includes linked loans | Passed | Portfolio snapshot |
| executive-7 | Review cases | Passed | Portfolio snapshot |
| executive-7 | 3M | Passed | Portfolio snapshot |
| executive-7 | Sept 2026 · ₹8,00,095 | Passed | Portfolio snapshot |
| executive-7 | Oct 2026 · ₹5,64,799 | Passed | Portfolio snapshot |
| executive-7 | Nov 2026 · ₹3,11,967 | Passed | Portfolio snapshot |
| executive-7 | Monthly totals and receipt counts | Passed | Portfolio snapshot |
| executive-7 | SMA-0 78 31.5% | Passed | Portfolio snapshot |
| executive-7 | NPA 36 14.5% | Passed | Portfolio snapshot |
| executive-7 | 8 Dispute hold Open an internal investigation ₹72,950 | Passed | Portfolio snapshot |
| executive-7 | 9 Repeat promise break Review the escalation before outreach ₹84,900 | Passed | Portfolio snapshot |
| executive-7 | 14 Follow-up due Follow up by 13:30 IST · 2026-12-17 ₹1,55,500 | Passed | Portfolio snapshot |
| executive-7 | 4 Payment check needed Verify the payment match before another reminder ₹55,150 | Passed | Portfolio snapshot |
| executive-7 | 8 Incomplete risk inputs Verify source data before assigning ₹83,500 | Passed | Portfolio snapshot |
| executive-7 | 28 Approaching NPA Check arrears and contact history ₹3,68,850 | Passed | Portfolio snapshot |
| executive-7 | 42 Missed commitment Check for a late payment ₹3,78,850 | Passed | Portfolio snapshot |
| executive-7 | 17 No assigned agent Balance workload ₹1,08,850 | Passed | Portfolio snapshot |
| executive-8 | All 248 | Passed | Cases |
| executive-8 | Promises due 8 | Passed | Cases |
| executive-8 | On hold 8 | Passed | Cases |
| executive-8 | Near NPA 35 | Passed | Cases |
| executive-8 | Broken promises 72 | Passed | Cases |
| executive-8 | All cities | Passed | Cases / All cities |
| executive-8 | All routes | Passed | Cases / All routes |
| executive-8 | Sort · Priority | Passed | Cases / Priority |
| executive-8 | KL-10695 | Passed | KL-10695 · Mumbai / #case/KL-10695 |
| executive-8 | Show more | Passed | Cases |

## 4. Controls sharing an outcome

| Entry points | Destination or transaction | Decision |
|---|---|---|
| Operations → Plan allocation, Team workload → Allocate, sidebar Allocation | Same unfiltered Allocation via app.tsx and desks.tsx | Remove the second in-page link or pass a selected workload. Keep the sidebar. |
| Ready to assign versus Plan allocation | Allocation with eligible-only scope versus all cases | Keep separate. Gate both by permission. |
| View portfolio and manager Overview | Same Portfolio snapshot | Align names and retain a contextual shortcut only where it aids discovery. |
| Operations → All cases and Cases | Same list | Keep the contextual escape from branch queues. A city row passes a filter. |
| Active holds and linked-loan hold text | Seven exception records versus eight contact-blocked loans | Keep separate and name each population. |
| Sidebar New conversation and New chat | Both clear turns. New chat retains the pin, sidebar clears it when already in chat. | Consolidate the reset and expose scope separately. |
| Proposal Accept and Review | Same preview API. Inline versus drawer. | Use one preview entry and keep inspection read-only. |
| Portfolio exposure and Performance | Same Insights component with identical grouping choices | Keep one detailed version. |
| People and Roles | Same person editor with a different list arrangement | Rename the grouping or implement reusable role editing. |
| Desktop case speech bubble and phone Ask about this case | Same drawer, alternate breakpoints in controls.css | Keep both. They serve different widths. |
| Home request buttons and footer email | Same mailto link | Keep persistent and closing entries. Remove simultaneous mobile duplication. |
| Activity and Audit | Same renderer with a status filter on Activity | Keep the distinction and explain the filters. |

## 5. Evidence boundaries

The temporary test runs used new in-memory databases. They did not modify the running demo portfolio. The reports retain synthetic screenshots, click results, measured outcomes and reproduction paths. Existing tests are under [test](../test/). The exploratory runners and intermediate captures remain in the ignored local directory .local/full. This was a sampled control audit across every base-role destination, not an exhaustive enumeration of every reachable application state. A fresh browser starting at mobile width behaved differently from resizing a long desktop thread.

The status sweep independently selected all available statuses across Promises, Payments, Exceptions and Follow-ups. Promises returned 31 open, four pending confirmation, 18 partly kept, 81 broken and 47 kept, summing to 181 records. The 72 cases with broken promises count distinct loans, so these two figures can both be correct.
