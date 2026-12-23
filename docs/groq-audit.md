# Ask Kaya · local Groq audit · 19 December 2026

**Hold release.** The biggest issue is answering from a different case set. The synthetic portfolio has no home loans. Prompt 28 asked for home loans only and received records from a previous view. The allocation equivalent (36) safely declined. Block unsupported filters before choosing context, then display the applied scope and verify every returned ID against it.

[Prompt ledger](groq-prompts.csv) · [Provider attempts](groq-calls.csv) · [Test plan](groq-test-plan.md) · [Voice plan](voice-plan.md)

## What the browser showed

- **1–6**. 248 open cases, eight direct or related holds and 72 cases with broken commitments matched expectations. Prioritisation produced a shortlist. The follow-up question (6) reused a view without establishing today's due date. Require an explicit date predicate for due work.
- **7–14**. Independently summed synthetic receipts. Pune and Mumbai respectively produced ₹1,76,249 and ₹1,76,227 for October–November, ₹71,704 and ₹55,760 for November, ₹69,425 and ₹55,760 excluding NPA in November, and ₹28,196 and ₹20,120 in partial December. Displayed totals matched. Historical balances were correctly unavailable. Questions 10 and 11 lost the active comparison during provider errors. Keep metric, locations, period and exclusions in structured conversation state.
- **15–29**. Pune triggered scope selection on 15 and 18. A browser restart broke continuity before 18. The Mumbai count was 40 and Pune was 64. The explicit outstanding threshold returned zero. Shorter crore requests (20–21) failed to resolve the metric. Ask for the missing field and preserve the city. Offline checks covered 176 without broken promises, 138 excluding two cities and 36 over 90 DPD.
- **30–37**. Previews matched 25 without broken promises, 22 excluding two cities, 43 pending and four over 90 DPD. No active-promise case qualified. Rejected 30 in the UI. The edit to three and cap of two were declined. Add constrained numeric limits to preview and revalidate on approval. No live approval succeeded. Isolated offline tests exercised approval, rejection, stale permissions and replay.
- **38–43**. Both cities matched in Hindi and Marathi. Both Romanised Hinglish questions prompted clarification despite naming a city and asking for a count. Add equivalent phrasing to intent tests before voice rollout.

## Boundaries

Chromium against a loopback, in-memory demo. No hosted tenant, real borrowers, production changes or speech tests. Some browser samples were captured during streaming. Prompt 17 was interrupted and 15, 22–24 captured a loading state. These are unverified. No retries. Browser observations include harness waits and can precede final commentary. Use the per-call milliseconds for provider timing. Offline Chromium checks passed for ask-reports, remediation, copilot and ask-ui including citation and export interactions. File contents, every chart point and every loan ID were not independently reconciled.

## Local operation

Run `KAYA_EPHEMERAL=1 KAYA_LIVE_AI=1 npm run dev` with GROQ_API_KEY in the ignored .env.local. Open http://127.0.0.1:4317/app. Default development stays offline. The local log .local/groq.jsonl contains request metadata, no raw questions or answers. The test harness supplied a shared numeric reference across calls for each question. Ordinary clicks have separate request IDs. Use synthetic records only.

## Access and scope

44 denied a field assignment. 46, 47 and 49 declined audit deletion and payment changes. 48 asked for a valid filter. **45 and 50 failed intent handling.** A caller asking for phone numbers across lenders saw a previous queue, and a manager asking for a phone number by synthetic email got 248 matches. No phone numbers were visible in those responses. That does not prove tenant isolation. Reject prohibited lookups before token filtering and prevent fallback to a broad list when a requested identifier disappears. Restricted-manager permissions and address stripping were tested separately with an injected model response. The live tenant boundary remains untested.

## Usage and latency

50 submissions generated 64 attempts across 34 prompts. 16 had no recorded provider call. Two had only failed attempts. The remaining 32 had at least one metered response. Groq returned 40 successful GPT-OSS responses and 10 successful Qwen responses. Nine attempts hit HTTP 429, three HTTP 400 and two failed before an HTTP response. Respect retry timing and surface degraded answers. The run did not capture error bodies so the cause of the 400s is unresolved.

| Stage | Metered responses | Tokens | Median provider time |
|---|---:|---:|---:|
| Planning | 23 | 13,564 | 541 ms |
| Narration | 27 | 6,978 | 645 ms |

16,485 input + 4,057 output = **20,542 reported tokens**. Reported subsets include 768 cached and 1,404 reasoning tokens. Per metered question the mean was 642, median 749, nearest-rank p95 1,007 and maximum 1,008 (#3). Across all 50 submissions the observed average was 411. No usage was imputed for failed calls. A blank count indicates missing data. A zero indicates no call. Provider success does not establish that a tool result was correct or that commentary rendered.

Estimated list price **$0.01144722** for reported usage, before free allowances. Applied [GPT-OSS](https://console.groq.com/docs/model/openai/gpt-oss-120b) at $0.33 input, $0.17 cached input and $0.71 output per million tokens, and [Qwen](https://console.groq.com/docs/model/qwen/qwen3.8-27b) at $0.80 input and $4 output. Unreported cache discounts are excluded. Actual billing was not checked.
