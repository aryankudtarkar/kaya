# Ask Kaya conversational audit

The local Chromium run used ephemeral synthetic data and the live Groq configuration. The prompt ledger contains 284 turns across 133 threads. It records first observed and replayed answer excerpts, omitting chart bodies, source badges where separable, and additional commentary. The first 143 turns ran before fixes. Later challenges were introduced in stages. Replays include targeted retries. One browser reload interrupted a run after 85 completed turns. The affected thread was replayed from the start.

| Role | Standalone prompts | Conversation lengths | Completed turns including retries | Reported input | Reported output |
| --- | ---: | --- | ---: | ---: | ---: |
| Manager | 40 | 19, 15, 25 | 317 | 14,457 | 1,536 |
| Field | 28 | 17, 16 | 160 | 2,289 | 251 |
| Caller | 28 | 17, 15 | 190 | 4,101 | 334 |
| Executive | 28 | 19, 17 | 202 | 3,281 | 385 |

The 869 completed submissions include 266 distinct wordings. The additional tests and repeated questions are excluded from the 284-turn comparison where they do not belong to the same thread. See [turns](ask-kaya-stress.csv) and [provider attempts](ask-kaya-usage.csv). Attempts and turns are separate because one turn can involve multiple calls, or none. Concurrent runs share a provider log.

## Findings and regression checks

- Rows 1–5, 39–40 and 143–153 cover city replacement, explicit intersections and ranking inside a filtered cohort. The two largest outstanding balances in Delhi over 60 DPD total ₹2,27,000. An intermediate fix still ranked the entire portfolio and returned ₹2,73,000. The regression checks both loan IDs and their total.
- Rows 13–17, 46, 62, 156–160 and 282 cover role boundaries, metric clarification, dates and current ownership. These are portfolio results. They cannot establish who caused a repayment.
- Rows 56–58 and 192–194 cover callback corrections and approval boundaries. A chat reply cannot authorise a proposal.
- Rows 93, 104, 135, 195, 221, 252 and 259 cover rank direction, unavailable CIBIL values, assignment eligibility, negative filters and contact restrictions. A restriction check is advisory. Contact must still pass the case workflow.
- All 78 automated tests passed. The browser checks covered proposals, source previews, six exports and layouts at 1440, 390 and 320 CSS pixels. The full long conversations ran at desktop width. Sixteen selected values and preview details were independently checked against synthetic records and expected corrections. There is no aggregate accuracy score for the open-ended responses.

## Provider accounting

Groq reported 24,128 input and 2,506 output tokens in this extension. Planning consumed 18,032 and narration consumed 8,602. Including the earlier 7,536 tokens, reported usage is 34,170 of 100,000. The extension had 126 successful provider attempts, 82 HTTP 429 responses and two HTTP 400 responses. Failed requests had no usage figures. No provider success is inferred from a local answer. The final Delhi rerun used fallback behaviour after rate limiting.

## Remaining limits

Some questions still need clarification, including month-to-month differences and nonstandard performance metrics. Unsupported personal attribution and historical classifications are explicitly limited. The tests did not exercise a hosted lender, physical phones or live speech. The two provider 400 responses lack a recorded error body, so the underlying cause is unconfirmed.
