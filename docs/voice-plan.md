# Kaya Voice implementation plan

Capture, transcription and semantic turn detection are implemented locally. See the [experience audit](experience-audit.md) for tested behaviour and limitations. The sections below describe the broader voice roadmap.

## Product contract

Keep editable one-shot dictation separate from continuous Voice Mode. A person explicitly starts, pauses, resumes or ends a session. Keep recording through transcription, reasoning and rendering. Speak in Indian English, Hindi, Hinglish, Marathi or Marathi-English. Return text, charts, evidence and editable proposals. Spoken replies, wake words, speaker identification and voice-only approvals are outside this release.

Use Groq-hosted `whisper-large-v3` by default. Benchmark `whisper-large-v3-turbo` as a configurable alternative. Never routinely submit audio to both. Use Groq `openai/gpt-oss-120b` for intent and reasoning, the existing calculator for math, Cloudflare Workers for orchestration and Supabase Mumbai for role-scoped application state. No browser transcription model. Silero VAD only detects speech.

[Groq transcription documentation](https://console.groq.com/docs/speech-to-text) · [Account limits](https://console.groq.com/docs/rate-limits). General error rates do not establish accuracy for Indian speakers. Recheck account limits and minimum billed duration before a pilot.

## Eight phases and acceptance criteria

1. **Capture.** Use Web Audio and AudioWorklet with a continuous 16 kHz mono stream. Start with 300 ms pre-roll, 250 ms minimum speech, 250 ms trailing audio and 2,000 ms silence. Seal each PCM WAV segment and immediately continue into the next buffer. At 25 seconds split without treating the boundary as a completed thought. Verify uninterrupted capture, short corrections and silence suppression.
2. **Transcription.** Submit only new speech through the Worker. Assign session and sequence IDs, order delayed responses, bound the queue and deduplicate retries. Show an explicit gap on loss and block dependent commands. Support auto detection and language override, with a controlled vocabulary for DPD, SMA, NPA, CIBIL, EMI, rupee units and locations. Test both Whisper variants on approved synthetic audio.
3. **Understanding.** Pass the latest text, unfinished fragments, role, screen, filters, running task and pending proposal. Give references to the last 25 activity steps and retrieve details only through authorised tools. Validate decisions against WAIT, EXECUTE_READ, CLARIFY, REFINE, DRAFT_ACTION, CORRECT, CANCEL and IGNORE. Retain unfinished text. Clarify ambiguous amounts, dates, names, exclusions and filtered versus full scope. Resolve dates deterministically in IST.
4. **Concurrent work.** Separate capture, transcription and execution. Apply task revisions, cancel obsolete work and discard stale responses. Keep a single evolving chart or draft when users refine it. Test delayed and out-of-order responses. Never replay a write.
5. **Interface.** Add a minimisable desktop panel and mobile sheet. Show genuine audio levels, confirmed text, work status, clarification, approval and recovery states. Keep pause and end accessible throughout, including keyboard and reduced motion. Preserve listening during permitted navigation and explicitly reset sensitive context on identity change.
6. **Operations.** Use the same scoped tools as typed chat for navigation, search, comparisons, evidence, exports and proposals. Verify that equivalent spoken and typed requests resolve to identical IDs and totals. Verbal edits invalidate old previews. Only manual approval can commit changes after server-side permission, policy, scope and version checks. Never mark paid, edit evidence or override contact restrictions.
7. **Accuracy and resilience.** Compare variants on a separate approved recording set with held-out speakers. Proposed 500 clips cover 100 Indian English, 100 Hindi, 100 Hinglish, 75 Marathi, 50 Marathi-English, 50 financial edge cases and 25 corrections. Measure word error rate per group, exact amount, date, agent and negation accuracy, intent, latency and cost. Test noise, permission denial, disconnects, rate limits and mic changes. This is separate from the 50 text prompts.
8. **Release audit.** Exercise all roles, cross-session isolation, stale responses, long sessions, interrupted approvals, audio disposal, mobile keyboards and device performance. Run the existing suites, review all changed paths and record remaining gaps. Require zero unauthorised writes, duplicate executions and cross-role disclosures.

## Example acceptance flow

“Compare Pune and…” → pause → wait. “Mumbai for the last six months by recovery rate” → pause → calculate and chart. “Actually twelve months” → revise the same chart. “Assign eligible Pune cases” → draft. “Exclude Rahul” → replace preview. “Approve” → keep manual confirmation required.

## Performance and privacy

Target waveform response under 50 ms, median transcription under 800 ms, median classification under 500 ms and first useful response within 1.5 seconds of submission under favourable conditions. Report median and p95 from end of speech separately, including the two-second pause. These are targets.

Capture only while active and visible. Stop tracks and clear buffers on end, logout, revocation or tenant switch. Use bounded memory, no raw audio logs or persistence, and server-only credentials. Groq receives raw speech before redaction. Require lender approval of that transfer and retention terms before real borrower use. Redact text before downstream reasoning and treat transcript content as untrusted.
