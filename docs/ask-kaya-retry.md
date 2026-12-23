# Ask Kaya retry audit · 21 December 2026

Local Chromium, ephemeral synthetic workspace. No deployment. [Affected questions](ask-kaya-retry.csv) · [Provider attempts](ask-kaya-retry-usage.csv) · [Previous audit](ask-kaya-stress.md)

## Failure and fix

The old planner required a tool call even when there was too little information to pick a tool. “How big is my book?” became “how” after sanitization. Replaying the old request reproduced HTTP 400 with tool_use_failed. The other historical 400 had no saved error body, so its cause remains unconfirmed.

Both sanitized requests returned 200 with automatic tool choice. The first returned unsupported. The forecast became “collections” and the second model picked priority. Kaya now handles both requests before planning. It counts visible open cases and holds for the book question and states that a verified forecast is unavailable. Generated free text cannot substitute for a validated tool call. Logs retain allowlisted error codes.

## Coverage

Two browser passes covered 336 turns each across manager, field, telecaller and executive. The first simulated exhausted quota. The second replayed recorded outputs at the browser API boundary, with simulated exhaustion for other calls. The ledger covers the 149 distinct role and question pairs flagged previously. IDs refer to turns in the expanded run. Excerpts omit calculator headings and trailing citation badges where separable.

Of 40 planner inputs, 27 used individual live planner requests, 11 used grouped read classifications and two had no safe keywords. For 133 optional follow-up suggestions, the diagnostic grouped sanitized inputs within each role. One invalid selection was excluded and retried separately. Seven questions needed neither stage. The stages overlap. Group diagnostics test label selection, not production streaming, timing or individual tool invocation.

## Token accounting

Groq reported 18,373 input and 2,764 output tokens across 40 successful calls. Three failures reported no usage. One 429 followed the legacy 400 on fallback. Another occurred early in the retry run. The runner then spaced requests at least 21 seconds apart per model, with a longer cooldown after throttling. Both models reached zero remaining daily requests. The 21,137 reported tokens bring cumulative reported usage to 55,307. Group usage belongs to the request, without arbitrary per-question splits.

## Results

All 173 recorded stage results reached their intended turns. The first answer line matched across both passes for all 336 turns. This tests stability, not independent correctness of every answer. Selected checks included Pune arrears after clarification (₹6,25,200 across 64 cases), the October to November decline (₹2,34,483), and the largest city decline (Chennai, ₹63,613). Team comparisons now ask for a metric and identify current ownership, which cannot establish personal recovery performance.

83 automated tests passed, the Pages build succeeded, and local regression, report export and responsive checks passed. The replay did not exercise hosted network latency or production quotas.
