# Ask Kaya remediation and verification

19 December 2026 · local synthetic portfolio · no deployment

## Six phases

| Phase | Findings | Change and verification |
|---|---|---|
| Scope and counts | 1, 2, 3, 6 | Shared case predicates distinguish scheduled, overdue, upcoming, due through today and negative queries. Tests compare case IDs, including field routes, holds and broken promises. Exact counts resolve before the general broken-promise filter. Unsupported combinations ask for clarification. |
| Financial and history safeguards | 4, 5 | The Worker validates complete provider output against a closed set of allowed next questions. Model prose cannot assert a financial outcome. Synthetic false settlement claims in English and Hindi were rejected. History excludes recognised contact lookups, including when a later answer is saved. Browser storage was checked. Existing remote records were not erased. |
| Vocabulary and languages | 7, 8, 9, 10 | Products come from the visible portfolio. Digit and word caps share parsing. Nonpositive and fractional assignment counts produce a quantity error. Typed Hindi and Marathi cues take precedence over microphone settings. These are supported patterns, not universal language detection. |
| Reliability and metering | 11, 12, 18 | Optional commentary has a 2.5-second deadline per model with one fallback. Simulated independent clients shared a model limit. Tests verified cooldown, fallback, token metadata and anonymous correlation. Cloudflare binding and production telemetry still need rollout. See [release instructions](release.md#ask-kaya-shared-provider-limits). |
| History and rendering | 13, 14, 16, 17 | Reuse unchanged turn metadata, packed selections and immutable snapshot maps. Coalesce superseded queued saves. Store the calculator difference with the report. Question normalisation, language selection and case filters are separate from the UI handler. The database still accepts a full packed conversation per completed sync. |
| Export integrity | 15 | Browser downloads were checked against synthetic payments. CSV, Excel XML, Markdown and JSON daily series matched. Excel and JSON source rows matched dates, references, versions, amounts and case IDs. SVG date range and PNG dimensions were checked. No pixel-by-pixel validation. |

## Reproduced results

| Request | Outcome |
|---|---|
| No follow-ups today | 236 cases without a scheduled task today, excluding held cases |
| Overdue follow-ups | 10 cases before today, excluding holds |
| Exactly seven broken promises | 0 cases |
| Exactly two broken promises | 9 cases |
| Personal loans only | 62 cases |
| Assign up to two pending cases | Two actions proposed |
| Assign up to 2.5 pending cases | Invalid quantity explained |

## Evidence

- 67 automated tests passed. The Vite and Pages production builds passed.
- Chromium passed remediation, copilot, report exports, Ask Kaya UI and Pages simulation. Ask Kaya ran at 1440, 390 and 320 pixels. The Pages simulation reported no automated accessibility findings at 1440 and 390 pixels.
- Two live GPT-OSS 120B checks tested the narration function. An English comparison used 111 input and 53 output tokens. A Marathi list used 115 input and 35 output tokens. Both returned approved questions. These are two provider calls, not a repeat of the earlier 50-prompt evaluation.
- The development key was absent from the scanned build, application source, tests and documentation.

Production membership, live Cloudflare coordination, real lender load, real microphone audio and old persisted private text were outside this verification. The 25-turn, 10,000-case test verifies packing and restoration, not a production concurrency benchmark.
