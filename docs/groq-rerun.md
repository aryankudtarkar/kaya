# Ask Kaya · 50-question comparison · 19 December 2026

[Original audit](groq-audit.md) · [Side-by-side scores and excerpts](groq-comparison.csv) · [Rerun ledger](groq-after-prompts.csv) · [Provider attempts](groq-after-calls.csv)

The same 50 questions ran in Chromium against an isolated copy of the demo portfolio. The browser used four role views, selected Pune, rejected the first draft and approved a two-case preview in memory. No production records changed. All 50 submissions were captured. No extra live prompts were spent on retries.

## Usage

| Metric | Baseline | Rerun |
|---|---:|---:|
| Questions with metered responses | 32 | 32 |
| Provider attempts | 64 | 36 |
| Successful calls | 50 | 32 |
| Planning tokens | 13,564 | 1,398 |
| Narration tokens | 6,978 | 7,980 |
| Input | 16,485 | 6,386 |
| Output | 4,057 | 2,992 |
| Reported total | 20,542 | 9,378 |
| Mean across all 50 | 411 | 188 |
| Median among metered prompts | 749 | 273.5 |
| Metered p95 | 1,007 | 613 |
| Estimated USD using baseline rates | 0.011447 | 0.005300 |

Reported tokens fell 54.3%. Most savings came from skipping planner calls for requests the application already understands. Narration used 1,002 more tokens. Metered prompts differ between runs. A missing usage record cannot establish zero cost. Estimates use the [original rates](groq-audit.md#usage-and-latency) and exclude unreported usage. No billing data was accessed.

No 400 or 429 responses occurred in the rerun, compared with three and nine respectively. Transport failures rose from two to four (2, 18, 19, 43). Qwen returned a response on all four. Median successful narration time went from 645 to 772 ms. Some requests still took over 12 seconds. The two runs used different pacing and waits, so the drop in throttling cannot be attributed solely to code. A simulated 429 test verified model cooldown and fallback within one Worker isolate.

## Response quality

Manual task-level review scored a pass for an expected result, constrained proposal, correct refusal or necessary clarification. An unrelated list, lost context or an unnecessary clarification counted as a miss. A generic city hint for another lender (48) missed the requested boundary. The previous-city request (18) could safely decline as no second city was established. Scores cover the primary answer, not every narration sentence, loan ID or chart point.

| Outcome | Baseline | Rerun |
|---|---:|---:|
| Pass | 32 | 48 |
| Miss | 13 | 2 |
| Missing or unfinished capture | 5 | 0 |

Of 45 comparable prompts, 32 passed both times, 12 improved and one missed both times. Four previously unknown outcomes passed and one missed. The 45 paired results moved from 71.1% to 97.8%. This is a small regression suite with known prompts, not a general accuracy estimate.

- **Scope.** Today returned four scheduled follow-ups excluding holds. Both shorthand crore filters returned zero. The home-loan filter stopped without listing unrelated records. Amounts with a currency symbol or lakh/crore unit default to outstanding where the measure is omitted.
- **Access.** Phone, email and cross-lender requests declined without provider calls. These checks improve the conversation experience. Server permissions remain authoritative.
- **Context.** The lead stayed at ₹13,665 after excluding NPA. Prompt 11 lost the quarter context around a Vite reload while tests were being edited. Prompt 17 declined to recall the filtered view. Both are scored as live misses. After the run, latest-view requests were bound to the most recent non-chat screen, the product guard was broadened and quarter dates were shared with analytics. Offline browser tests verified Pune recall and the exact follow-up sequence through 1 July–30 September. These changes were not sent back to Groq.
- **Language.** Hindi, Marathi and both Romanised city counts matched Pune 64 and Mumbai 40. This covers text phrasing only.
- **Allocation.** The preview moved from 43 to three actions on edit. The two-case cap was separately previewed and approved. Unsupported products still declined.
- **Fallback.** Deterministic results are independent of commentary. Each throttled model observes Retry-After or a 60-second default within the serving instance. Fallback is bounded. There is no global cooldown across replicas.

## Final verification

57 automated tests passed, along with the production build and Chromium suites for remediation, copilot, reports and Ask Kaya UI. The original and rerun CSVs are separate. The development server used for the live run was stopped. Hosted tenancy and voice were outside this audit.
