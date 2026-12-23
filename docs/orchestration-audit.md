# Ask Kaya rollout audit

The regression is a single conversation. Ask “compare both telecallers based on performance”, then “all three”, “collections”, “last month” and “collections”. Check that the comparison keeps both telecallers, resolves the three offered metrics, narrows to collections and retains the previous calendar month. Verify values against the scoped ledger. A successful HTTP response alone cannot establish this.

## Request path

The hosted client sends masked recent context to the intent Worker for tool selection. The server validates the arguments and restricts available tools by role. Staff cannot request team breakdowns. The report route reads data with the caller's session and runs the deterministic calculator. Proposals still require human review. The client retains local parsing and correction rules. The model selects one tool per turn and its context is bounded to ten exchanges. Freeform explanations and multi-step tool execution remain out of scope for this build.

The legacy narration route returned 204 when a key was absent, a request kind was unsupported or provider attempts yielded no valid label, including throttling. This collapsed several failure modes into one empty response. The new client skips that call. Check intent status, failure reason and quota cooldown separately. Historical 204s cannot be individually attributed from status alone.

## Evidence

- 91 automated tests passed. Local Pages checks included revoked membership and accessibility at 1440 and 390 pixels. Report and proposal checks passed on retry.
- The compiled client and Worker completed 28 scripted turns across four role categories at two widths with simulated provider and database responses. Earlier role and voice checks covered seven identities on Chromium and WebKit.
- [Provider calls](orchestration-usage.csv) recorded 21 successes, seven HTTP 400s and one 429. The last 11 retries returned 200. Tool failures included omitted plot fields and invalid tool names. A staff request also chose a team breakdown before schema narrowing. The retest chose a list for broken promises.
- Metered input was 15,239 tokens and output was 1,572, totaling 16,811. Failed calls had no reported token counts. These figures cover this provider evaluation only.

## Signed-in production replay, 22 December 2026

Kaya Synthetic Demo on deployment `c85f6091`. Chromium alternated between 1440 × 900 and 390 × 844 within the same conversation. The audit checked completed answers after the report response. A pending turn can briefly leave the preceding answer visible. The regression in `test/copilot.mjs` now checks both owner names, two expandable metric reports and stable dates and values after the last repeated question.

Executive and Manager each passed the five-turn sequence above. Both started with all three measures. The last three turns displayed net collections for 1–30 November 2026. Both owners remained in the chart throughout.

| Current owner | Net receipts | Per case | Promises kept |
| --- | ---: | ---: | ---: |
| Meera Nair | ₹91,344 | ₹1,449.90 | 6 |
| Vikram Singh | ₹80,232 | ₹1,458.76 | 4 |

These are synthetic values observed in the calculator reports. Current ownership does not establish who collected a payment. The audit compared the UI across turns and roles without independently reconstructing the receipts ledger.

The Manager's first “collections” follow-up hit a provider token limit. Qwen completed the request with the same date range and both owners. The primary provider handled the next turn. The usage CSV includes unsuccessful provider attempts with blank token counts.

All seven profiles completed the scripted checks with no page-level horizontal overflow. Staff received their own open-case count on desktop and November collections by city on mobile. The first field agent and first telecaller also requested the team comparison and received a restriction without peer totals. The two telecaller city tables independently summed to ₹91,344 and ₹80,232. Dividing by 63 and 55 open cases reproduced both displayed averages.

| Profile in picker order | Turns | Metered tokens |
| --- | ---: | ---: |
| Executive | 5 | 4,316 |
| Manager | 5 | 4,822 |
| Field agent 1 | 3 | 2,924 |
| Field agent 2 | 2 | 1,707 |
| Field agent 3 | 2 | 1,703 |
| Telecaller 1 | 3 | 3,902 |
| Telecaller 2 | 2 | 1,701 |

All 22 intent traces matched the hosted ledger. There were 25 provider attempts, 23 HTTP 200 and two HTTP 429. Three turns used Qwen, including the first telecaller’s team request after a primary 200. The ledger does not establish why that primary response was discarded. Hosted usage was 19,354 input plus 1,721 output, or 21,075 reported tokens. Combined with the earlier provider evaluation the total is 37,886. No token counts were reported on 429s.

This was a read-only Ask Kaya audit apart from creating test conversations and switching demo profiles. It did not exercise voice, approval execution, real borrower data, every prompt at both widths or the larger conversational benchmark. The runner restored the Executive view.

## Stale client incident and production trace · 22 December 2026

The original tab loaded workspace-C_z8ZXbj.js while the release served workspace-BzN2pVbG.js. The original thread's 07:12 UTC records show two unsupported results without provider calls, then a 582-token intent call and a 151-token legacy narration call. Historical raw messages and function arguments were never persisted. This evidence supports an old planning path but cannot reconstruct its exact model input.

The hosted intent route now requires context version 2. New clients also send the workspace entry path. A mismatch stops planning before inference and asks for a reload. HTML uses no-store. Existing code already loaded into an old tab cannot acquire the new warning until reloaded. The Worker masks prior exchanges with subject, metric, grouping and clarification state, and sends the current question as a separate message. The usage ledger records validated tool categories and report dimensions without logging raw messages.

Deployment 81d75b1c, workspace-0WIRqmMk.js, signed-in Executive, original browser tab, new synthetic conversation. The deployed Worker reported the following decisions and the rendered answers matched them.

| Turn | Tool | Input | Output |
| --- | --- | ---: | ---: |
| hey | respond | 786 | 51 |
| compare telecallers, whos better | calculate caller performance by agent, last month | 802 | 85 |
| all | calculate caller performance by agent, last month | 829 | 116 |
| collections | calculate caller collections by agent, last month | 856 | 110 |

The last table retained both owners and the full November dates. Four successful GPT-OSS calls used 3,635 tokens with no fallback. The three synthetic development runs used 2,618, 3,488 and 4,233 reported tokens. During the final development replay two primary calls timed out and Qwen completed them. Unknown timeout usage is excluded. Total new usage was 13,974 tokens. [Attempt ledger](request-trace-usage.csv).

92 tests passed. The deployed shell and 23 assets matched. All 13 anonymous route checks passed. This live replay covered the original Executive scenario. The four-role browser matrix used simulated provider and database responses before the final Worker prompt adjustment.
