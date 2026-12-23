# Kaya remediation plan

[Product audit](product-audit.md) · [UI audit](ui-ux-audit.md) · [Coverage](audit-coverage.md)

39 findings across eight review phases. 11 P1, 25 P2 and three P3. No confirmed P0 in tested paths. Priorities reflect the consequence of a failure, including issues flagged by code review that still need hosted confirmation.

**Release recommendation** — Keep natural-language allocation in synthetic testing until scope, intent and confirmation pass together. Preserve the existing approval and access checks. No changes were applied to the product during this audit.

## 1. Stop incorrect cohort selection

P01, P02, P03, P04, P11, P12 · Assistant and analytics

Resolve the authorised base set, predicate, exclusions, date range and ranking once. Fail closed on unrecognised conditions. Feed the same resolved scope to the answer, evidence, export and proposed actions. Never use a model-generated number as the result.

**Exit check** — Freeze the seed at 18 December 2026. Assert exact IDs alongside counts. No broken promises gives 176 loans and 25 eligible assignments. Excluding Bengaluru and Pune gives 138 and 22. Over 90 DPD gives 36 and four. No November receipts gives 30 eligible assignments. Active promise gives zero eligible assignments. Unsupported criteria must ask a question before any preview. Repeat with negation, mixed city lists, English, Hindi and Marathi.

## 2. Make the approval boundary unambiguous

P05, P06, U17, U19 · Workspace, permissions and proposal review

Drive every launch point from the same capability and visible selection. Clear a stale case on queue changes. Separate starting a thread, widening its scope, inspecting changes, requesting a server preview and confirming. Recheck permissions and loan versions before execution.

**Exit check** — An empty filtered queue cannot silently reopen a previous case. A restricted manager never sees allocation controls. A 44-loan chat stays scoped until explicitly widened. Inspection produces no write. A confirmed draft executes once and L1 must wait for an independent reviewer when required.

## 3. Reconcile lifecycle, calendars and retries

P07, P08, P19 · API and operations

Define which figures include closed loans. Apply the same lender working calendar to grace and scheduled transitions. Keep the original request receipt across uncertain retries and show the pending state.

**Exit check** — Clear arrears on KL-10493 in a fresh fixture. Verify 247 open cases and a retained payment with zero collection alerts on that loan. A Friday 18 December due date with Monday marked a holiday stays pending on Tuesday 22 December. Simulate a lost response after commit, concurrent approvals and a repeated click. Require one applied operation.

## 4. Preserve work through navigation and resizing

P09, P10, U14, U20 · Front end

Restore per-view filters, checked IDs, cursor and visible record after drill-down. Keep sensitive identifiers out of shared URLs. Transfer scroll position by visible message when the viewport crosses the desktop breakpoint. Collapse the header based on available room.

**Exit check** — Returning to Broken preserves 81 records. Searching while allocating preserves the draft. Run both directions between 1440, 1024, 390 and 320 after 8 and 15 turns. Verify the visible answer, composer, focus order, native zoom and software keyboard.

## 5. Simplify navigation and daily work

U01, U02, U03, U04, U08, U09, U10, U11, U15, U18 · Product design and front end

Use the [duplicate control map](audit-coverage.md#4-controls-sharing-an-outcome). Keep shortcuts that preserve context. Put current work before historic outcomes. Give each ledger local search. Expose one executive comparison view, one direct count and clear queue status.

**Exit check** — Complete allocation and follow-up tasks on a phone and desktop without losing selections. Every duplicate entry has a distinct scope, breakpoint or documented navigation purpose. Test with keyboard and reduced motion.

## 6. Strengthen evidence and intake

P14, P17, P18, U05, U06, U07, U12, U13 · Data and evidence

Label imported history, separate updates from duplicate creation and handle missing fields. Show the same amounts in each language. Group events by operation while retaining raw evidence. Give approvals explicit ownership and distinguish optional from required reasons.

**Exit check** — Repeat the import → assignment → visit → rejected hold → executive review. Preserve the seven events, actors, scope and original receipt references after a correction. Verify that the translated balance and arrears match.

## 7. Close administration and hosted gaps

P13, P15, P16, U16 · Identity and platform

Distinguish reusable role design from restricting one membership. Add an authorised recovery path. Align hosted navigation with available lender capabilities. Keep unsupported contact actions unavailable.

**Exit check** — Test invitation, restriction, revocation, authorised restoration and L1/L2 flows in an isolated authenticated tenant. Verify permission changes against a previously opened preview and cached conversation. Check that every visible period picker changes its report.

## 8. Repeat the full audit before release

Run all existing tests plus the failing examples above. Reconcile exact case IDs, amount units and export content. Repeat the two-engine screen sweep and transition checks. Include physical mobile, keyboard and assistive-technology checks, live authenticated Groq with synthetic inputs, test-mode payment callbacks and concurrent users. Use a controlled test tenant. Record any unresolved P1 as a release blocker and keep externally connected checks separate from local results.
