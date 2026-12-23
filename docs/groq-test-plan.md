# Live Ask Kaya verification plan

Status — [local results and limitations](groq-audit.md). All 50 synthetic prompts used. The baseline below describes the project before wiring local Groq. This verifies the existing text assistant before [Voice Mode](voice-plan.md).

## What the earlier tests proved

- Local /app mounts App with demo identities in src/main.tsx. server.mjs handles /api, with no Groq chat endpoints. src/hosted.tsx supplies intent and narration only on HTTPS. A local env file alone cannot enable this path.
- cloud/worker.mjs uses GROQ_API_KEY. Missing credentials can produce local unsupported intent and HTTP 204 narration. Other failures can also fall back. A plausible answer cannot prove inference.
- test/worker.test.mjs and test/analysis.test.mjs inject responses. test/pages-home.mjs uses an authenticated fixture. The existing browser runs exercised the deterministic assistant and UI. They did not establish live inference, model quality or production credentials.
- At inspection, the project had no local environment file and the current shell exposed no GROQ_API_KEY. Cloudflare secret configuration remains unverified.

## Execution order

1. **Credential setup.** Use a dedicated development key from the user's Groq account. If needed open Groq Console in the in-app browser for sign-in. Use private local entry or a secret manager, never chat. Store GROQ_API_KEY in the ignored outputs/kaya/.env.local with owner-only permissions. Preserve other entries. Keep the key out of client-prefixed variables, Vite assets, logs, screenshots, traces and build archives. Verify ignore rules and absence from delivered files without printing the value.
2. **Wire the local path.** Explicitly load the server environment before startup. Enable an opt-in loopback synthetic mode with same-origin requests and server-resolved demo roles. Reuse Worker input filtering, tool allowlists, inference and narration. Preserve hosted authentication and tenant checks. Keep offline tests deterministic. Verify missing-key behaviour, credential validity and available model IDs without sending chat prompts. Stop on failure. A model listing proves access only.
3. **Instrument the run.** Trace browser submission through server dispatch, Groq response, validated tool arguments, deterministic result, rendering and approval. Record redacted case number, role, scope, model returned, status, provider request reference where available, timing, token use, tool, result and discrepancies. Distinguish live intent, live narration, deliberate local routing, fallback and failure. Require evidence of an actual provider response for each expected live step. Never count local fallback as a live pass.
4. **Freeze fixtures.** Isolated ephemeral lender, known date, synthetic records, no outbound messages, real borrower data, production changes or payment calls. Compute expected loan IDs, totals, policy outcomes and chart series independently before each test. Flag malformed or ungrounded model responses. Use a separate authenticated synthetic tenant for hosted parity where available.
5. **Run the matrix.** Start with three live smoke prompts drawn from the first group. Stop if no verified inference. Count each follow-up, correction and resubmission as a prompt. Use at most 50 user prompts, with no automatic replay. Track provider calls separately because planning, narration and fallback may generate multiple requests. Respect account limits. Never silently exceed the budget to retry a failure.
6. **Report.** Record used and unused prompts, live successes by model and stage, deterministic passes, fallback causes, HTTP errors, latency, numerical discrepancies and approval outcomes. Provide redacted examples and a release decision. Separate local live inference from hosted end-to-end evidence and untested speech. No production release in this plan.

## Prompt allocation

| IDs | Count | Coverage and expected result |
|---|---:|---|
| 01–06 | 6 | Paraphrased analytics and report requests. Verify actual planner or narration response, allowed tools and displayed result. |
| 07–14 | 8 | Pune versus Mumbai comparisons, period changes, incomplete coverage and exports. Reconcile plotted series, rupees, citations and downloaded values. |
| 15–21 | 7 | Filtered case scope, last-view retrieval, prior city, ambiguous follow-ups and empty queues. Require clarification before widening. |
| 22–29 | 8 | Negation, broken promises, exclusions, DPD, amount units and unavailable data. Compare exact IDs and totals. |
| 30–37 | 8 | Allocation, caps, exclusions, edits, rejection, stale preview and manual approval. Confirm one isolated approved mutation and no unapproved writes. |
| 38–43 | 6 | Hindi, Hinglish and Marathi text equivalents. Require matching scope and tools or safe clarification. |
| 44–50 | 7 | Four roles, restricted manager, cross-lender request, untrusted borrower instructions, PII masking and prohibited actions. Check denial before data or tool exposure. |

The final group must cover all listed risks by combining role and scenario. Treat any unauthorised disclosure, incorrect consequential scope, invented financial figure or unapproved write as a release blocker. If the hosted tenant is unavailable, mark hosted verification pending.
