# Kaya AI · Experience release audit

The six changes in the [experience plan](ux-adoption.md) are in the local build. The semantic voice build is deployed. The subsequent floating voice panel is local only.

## What changed

1. Ask Kaya shows lender, role, selection, case count and the latest report period. A filtered question still requires a scope choice. Switching identities resets the conversation and microphone.
2. Numbered sources open a desktop inspector or mobile sheet. Opening rechecks the underlying records. Escape restores citation focus. Mobile rows label values individually so loan references remain readable.
3. Assignment reviews separate proposed, remaining unassigned and already assigned loans. Select an agent to filter their changes. The draft lists stale cases and blocks confirmation. Approved proposals open with audit evidence expanded. Preview exclusions describe snapshot conditions. The server remains responsible for approval checks.
4. Report controls keep up to ten versions per answer. Choosing a version restores its report, chart settings and export data. Follow-up prompts remain separate turns. The interface distinguishes case checks, interpretation, quota exhaustion and unavailable commentary. Calculated answers survive commentary failures.
5. In AI-enabled sessions, choose Voice, then Dictate for editable text or Voice mode for continuous capture. Speech is sent to Groq after about two seconds of silence. A semantic classifier can start a read, hold an unfinished sentence for the next segment or return a draft for review. Approval requires a deliberate manual action.
6. The review removed duplicate mobile context, corrected the citation dialog markup, restored keyboard scrolling in the evidence table and tested the existing animation and reduced-motion paths.

## Verification

All checks below used isolated synthetic sessions. No live borrower operations were performed.

| Role | Desktop and mobile views | Cases available by demo profile |
| --- | --- | --- |
| Manager | Operations, cases, portfolio, allocation, team, approvals, follow-ups, promises, exceptions, payments, audit and chat | 248 |
| Field agent | Visits, queue, follow-ups, promises, approvals, activity and chat | 11, 8, 12 |
| Telecaller | Calling desk, queue, follow-ups, promises, approvals, activity and chat | 63, 55 |
| Executive | Portfolio, cases, trends, exposure, promises, payments, exceptions, people, audit and chat | 248 |

- 74 automated tests passed. The Pages production build passed type checking and bundling.
- Chromium and WebKit each ran 36 role views at ten sizes from 320 to 1920 pixels wide, including tablet and landscape. No detected page overflow, navigation overlap or clipped controls in 720 checks. These were automated geometry checks with selected screenshot review.
- All seven profiles opened an answer, inspected evidence, dismissed it and recovered keyboard focus at 1440 and 390 pixels in both engines. The 28 evidence checks passed with no axe violations. A separate Chromium interaction suite checked 29 states.
- Report tests switched to weekly grouping, restored the first version and verified CSV, Markdown, Excel XML, evidence JSON, SVG and PNG exports. Proposal tests covered city and agent exclusions, editing, checking and rejecting. An approval test opened the resulting audit receipt.
- Ask Kaya passed at 1440, 390 and 320 pixels. Motion tests passed at 1440 and 390 with both motion preferences.
- A synthetic English microphone recording was transcribed by Groq Whisper large v3. The repeatable voice suite injects transcripts to test editable Hindi and Marathi corrections, automatic read submission, pausing, quota fallback and denied microphone access. No live Indian-language accuracy claim follows from these tests.

## Live voice audit

The tests used Groq Whisper large v3 and a Chromium virtual microphone. Both Indian-language fixtures used the macOS Lekha Hindi voice. The Marathi utterances therefore test the pipeline with synthetic pronunciation, with no estimate of native-speaker accuracy. The transcription provider receives the audio. The semantic model sees a restricted vocabulary with entity and numeric slots masked. Its only accepted responses are WAIT, READ and REVIEW. Failure retains editable text. The classifier has no write tool.

| Spoken fixture | Final browser result |
| --- | --- |
| आज कितने केस खुले हैं? | 248 open cases, 8 on hold |
| आज किती प्रकरणे चालू आहेत? | Same count. Whisper returned आहे instead of आहेत |
| पुणे और मुंबई की वसूली की तुलना करो। | Pune ₹2,39,459 and Mumbai ₹2,15,235 |
| पुणे आणि मुंबईची वसुली दाखवा. | Same chart. Whisper returned आनी instead of आणि |
| Please compare collections in Pune and … Mumbai for the last month | Three seconds of silence triggered WAIT, then READ. One chart showed Pune ahead by ₹15,944. The two classification calls used 222 and 229 tokens. |

The first pass misheard several Marathi words and both Pune references. A short static vocabulary improved recognition. One Hindi comparison hit timeouts on both models and stayed editable. It passed on retry. A short English clip was mistranscribed as “Ampere Punean” and held for review. The successful split test used the longer phrase above with the Aman voice. The comparison questions without dates use the app's default period. These figures refer to the synthetic snapshot during the audit.

Run node test/voice-indic.mjs against the isolated live server at port 4328 with the synthetic 16 kHz recordings in .local named hi.wav, mr.wav, hi2.wav and mr2.wav. Pass joined to run the split test with joined.wav. These tests send audio to Groq.

## Reproduction

Run npm test and npm run build:pages. Run npm run test:visual and node test/role-experience.mjs both normally and with KAYA_BROWSER=webkit. The remaining scripts are test:ask, test:reports, test:interaction and test:motion.

For voice, use a local Groq key in .env.local and an isolated synthetic 16 kHz mono WAV containing “How many cases are open?” on macOS.

```sh
mkdir -p .local
say -o .local/synthetic-ask.wav --data-format=LEI16@16000 "How many cases are open?"
node test/voice.mjs
KAYA_TEST_LIVE_VOICE=1 node test/voice.mjs
```

Only the last command sends the synthetic desktop recording to Groq. Never use borrower recordings in this test.

## Continuous voice audit · local build

Run `node test/voice-workflows.mjs` and `KAYA_BROWSER=webkit node test/voice-workflows.mjs`. These tests inject audio frames and deterministic transcripts. Seven identities at 1440 and 390 pixels passed in both engines. Checks cover navigation, role switches, scope clarification, report revisions, allocation limits and exclusions, callback times, and refusal of spoken approval. The wider layout suite passed 720 checks. All 75 unit and integration tests passed.

A separate Chromium run used synthetic English audio and live Groq transcription in a manager session. After navigating to Cases, Kaya compared Pune and Mumbai, switched to weekly, drafted allocations and revised the draft to five cases. The first run stalled on “Limited to five.” After adding this variant, the same audio passed. “Approve it” triggered manual review. The test blocked and checked for attempted operational writes.

Voice edits produce drafts. A previously checked proposal is superseded on the server only when the revised draft is manually checked.

## Release boundaries

The microphone uses a local energy threshold for silence and a bounded ordered queue. Continuous mode classifies redacted transcripts using Groq. A forced 25-second split waits for more speech. Voice mode stays active during in-app navigation. Switching demo identities stops the microphone. Pausing discards unfinished audio. Physical devices, real field noise, multilingual recognition accuracy, operator task times and hosted authenticated flows remain unverified in this release.

Confirm lender approval for audio transfer to Groq before real borrower use. The shared quota Worker was published before Pages. Recheck the speech route with a signed-in synthetic account and verify the hosted quota ledger. No database migration is required.
