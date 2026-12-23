# Kaya AI · Product experience plan

The [implementation and audit report](experience-audit.md) covers the six local changes, tests and remaining pilot work.

A collections manager needs to know which loans will change hands and why others will stay put. An executive needs to trace a regional comparison back to the receipts. Both lose context if checking the answer takes them away from the question. Keep the conversation in place and let the evidence open beside it. Use the same space for proposed changes, with an explicit decision and a receipt after approval. Preserve the existing blue and white layouts and build on the current scope chooser, citations, charts, exports and proposal history.

## What informed the plan

I explored the Claude, ChatGPT and Perplexity interfaces in a browser. Fintech observations come from public demos and help flows. These are design hypotheses, without lender interviews or measured usage frequency.

| Reference | Observed pattern | Application to Kaya |
| --- | --- | --- |
| [Claude](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them) | A separate work surface with versions | Keep the report visible through follow-ups. Compare revisions without losing the original. |
| [ChatGPT](https://help.openai.com/en/articles/10500283-deep-research-in-chatgpt) | Research progress and source links | Show the actual running step and let the user stop or refine it. |
| [Perplexity](https://www.perplexity.ai/help-center/en/articles/10352903-what-is-pro-search) | Compact composer and answers linked to evidence | Put numbered references beside claims and open the contributing records directly. |
| [Mercury](https://support.mercury.com/hc/en-us/articles/28776049990548-Navigating-approvals) and [Ramp](https://ramp.com/intelligence) | Approval rules and policy-aware review | Explain exceptions before the manager commits. Identify who can resolve each one. |
| [Razorpay India](https://razorpay.com/docs/payments/disputes/) | Evidence submission and review have distinct states | Distinguish a draft, a submitted decision and a confirmed change. |

## Two workflows to prototype first

**Executive · Check a comparison.** Ask “Compare Pune and Mumbai collections from 1 October through 30 November 2026.” With filters active, offer the filtered count and all permitted cases before running. Show the chosen scope, metric and IST dates. Lead with the calculator result, then overlay the two series with direct labels. For the audited demo snapshot, Pune collected ₹1,76,999 against Mumbai’s ₹1,76,227, a ₹772 lead. Use computed values at runtime. A reference beside the lead opens the calculation, receipt counts and filtered rows. Back restores focus and scroll. “Make it weekly” changes the grouping while preserving cities and dates. Export the displayed revision with its filters.

**Manager · Assign pending cases.** In the audited snapshot, 99 of 248 cases were unassigned and 43 eligible. Show the 43 proposed changes and explain the other 56 unassigned cases using server reasons. Keep already assigned cases separate. Group by assignee, show current and proposed workload, and expand to individual loans. “Leave Pune untouched” creates a revised preview with the differences highlighted. Recheck permissions and eligibility on approval. If anything changed, show the affected rows and require fresh review. Only show success after confirmation, with a link to the audit event. A retry must never duplicate an assignment.

## Adoption order

Recurrence describes when a problem can occur. Confidence reflects evidence for the proposed solution. Establish baselines before setting performance targets.

| Priority and timing | Problem and recurrence | Change | Acceptance check |
| --- | --- | --- | --- |
| 1 · This week · Critical · High | Wrong scope on a filtered question or profile change | Keep role, workspace, filters and period visible in a compact line. Clear the prior context on switch. | No stale answer, export or draft crosses profiles. Ambiguous scope always prompts. |
| 2 · This week · High · Medium | Checking a figure interrupts analysis | Prototype the evidence panel above, with a mobile sheet and tap or keyboard access. | Reach contributing rows in two actions or fewer and return to the same claim. |
| 3 · Next sprint · Critical · High | Bulk decisions hide exclusions or stale inputs | Prototype the allocation review above. Keep approval, edit and reject distinct. | Every row reconciles. Test changed assignment, revoked access and double submission. |
| 4 · Next sprint · High · Medium | Follow-ups and failures obscure which result is current | Keep a stable report revision. Stream verified text before the chart. Show real progress, cancelled, quota-limited and calculator-only states. | Retry preserves the question and scope. Planned changes never look completed. |
| 5 · This quarter · High · Medium | Callers and field agents need fast capture between cases | Separate editable dictation from continuous voice, as seen in the three AI composers. Show listening, transcript and pending action. Keep manual typing available. | A pause can start a read. Speech alone never approves a write. Test corrections to amounts and dates in English, Hindi and Marathi. |
| 6 · This quarter · Medium · Medium | Repeated navigation and motion distract during daily work | Reuse the existing picker, disclosure and focus styles. Use quiet fills, no accent strips. Keep touch actions visible. | No hover replay, clipped menus or focus loss at 360, 390, 768 and 1440 px. Verify zoom, reduced motion, contrast and keyboard use. |

## Pilot decision

Compare the existing experience with the two prototypes using the same synthetic snapshot. Ask executives to prove a total, managers to explain exclusions, callers to correct a promise and field agents to resume after a network drop. Record task time, wrong-scope attempts, evidence opens, corrections and duplicate submissions without collecting borrower text or audio. Require zero unauthorized disclosures and zero unintended writes. Keep the current flow if people complete it more reliably.

Before expanding scope, observe field staff on low bandwidth, test whether managers need partial approvals, and confirm which evidence lenders require in exported reports. Keep partial execution out of the first release.
