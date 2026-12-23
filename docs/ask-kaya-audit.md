# Ask Kaya review · 18 December 2026

The local build passed the checks below using synthetic accounts. The hosted pilot has not been updated. See the [release guide](release.md) for migration and deployment prerequisites.

## Eight phases and 20 findings

| Phase | Finding | Change and boundary |
| --- | --- | --- |
| 1 · Question handling | 1. Narrow prompt matching | Added reporting verbs, aliases and multilingual vocabulary in the local parser. |
| 1 | 2. Ambiguous tool choices | The hosted planner can request an allowlisted measure and grouping. The application validates the selection. |
| 1 | 5. Unreliable arithmetic | Application calculators produce figures. Optional model interpretation receives categorical signals. |
| 1 | 6. Unsupported requests | Missing historical balances, unsupported dimensions and unavailable contact history produce explanations. |
| 2 · Conversation | 4. Answers appeared all at once | Render the verified lead progressively, then reveal the chart. Hosted commentary streams separately. |
| 2 | 7. Limited follow-up controls | Added targeted replies, editing, retries, stop and resume. |
| 2 | 19. Losing context | Retain the selected scope and expose activity details. Ask for clarification when filters make scope ambiguous. |
| 2 | 20. Losing position | Added a jump to the latest answer and controls for starting a new question. |
| 3 · Analysis | 3. Fixed comparisons | Combine supported measures with city, agent, channel, bucket or product and supported time windows. |
| 3 | 17. Limited visual choices | Support lines, bars, tables, distributions, heatmaps and selected scatter comparisons. |
| 4 · Evidence | 8. Claims lacked references | Numbered citations attach to answer blocks. Individual sentences can share a source. |
| 4 | 9. Inspecting a source interrupted reading | Hover or focus for a preview. Open the evidence panel or mobile sheet for underlying records and calculations. |
| 4 | 10. Unclear source scope | Preserve case references and offer case navigation from evidence. Recheck access and versions before opening sources or exporting. |
| 4 | 14. Reopened reports lost detail | Save report specifications, results, version references, revisions and completed commentary. A saved report is not a full historical case snapshot. |
| 5 · Allocation | 11. Rigid assignment requests | Support named recipients, exclusions and caps. Unresolved names stop the proposal. |
| 5 | 12. Hard-to-review changes | Show before and after values, revision totals and searchable exclusions. Review batches contain up to 500 actions. |
| 5 | 13. Unclear approval boundary | Edit by reply or reject inline. Accept requests a server preview. Confirmation and any required second approval remain separate. |
| 6 · Reading | 15. Dense answer text | Use 16px lead text, increased line height and quieter metadata. |
| 6 | 16. Weak visual hierarchy | Separate user messages, narrative, evidence and figures with spacing and pale message backgrounds. |
| 7 · Export | 18. Few ways to share results | Added CSV, Markdown, Excel XML, JSON evidence, SVG, PNG, copy and browser print or PDF where applicable. |
| 8 · Verification | All | Ran deterministic, browser, accessibility, motion and packaging checks. |

## Verification

- All 49 automated tests passed. The analysis suite includes 150 combinations of reporting verb, measure and grouping plus 10 historical prompts.
- A separate browser run matched the expected measure and grouping for all 150 combinations. This checks routing. It does not independently reconcile every financial result.
- The report test inspected a weekly comparison, followed a citation into records, downloaded six formats and checked refusal of a prior-month balance request with no historical snapshot.
- Revising a draft to exclude Rahul and cap Sneha at five produced 43 proposed changes in the fixture. Seven changed from the previous draft and 36 stayed the same. Browser checks covered rejection, server preview and separate confirmation.
- Ask Kaya passed at 1440, 390 and 320 CSS pixels. Chromium and WebKit each covered 360 visual states and 29 interaction views with no reported layout errors or automated accessibility findings in the interaction checks. Sampled screenshots were reviewed manually. Standard and reduced motion were exercised.
- Both production builds passed. The Pages asset simulation and ZIP integrity check passed.

## Release limits

The primary answer and chart use progressive local rendering. Only optional hosted interpretation uses a live model stream. The planner supports defined data combinations. Historical ownership, opening balances and region or branch breakdowns require suitable source data. Promise trends group current status by due date.

Provider and authentication checks used simulations. Before rollout, verify a signed-in Groq response, simultaneous approval attempts and the deployed database migrations with synthetic accounts. Physical-device dictation, clipboard and print-to-PDF output still need manual checks.
