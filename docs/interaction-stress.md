# Kaya interaction audit

Local synthetic workspace. The checks exercise one browser session per identity and viewport. No production lender records are involved.

## Findings and changes

1. Voice mode covered the composer and could hide actions on the last case. Recording now replaces the input in chat and has a dedicated place above mobile navigation elsewhere.
2. Short landscape screens clipped the chooser and long transcripts. The history now scrolls separately and the controls use the available width.
3. Microphone cleanup could run twice after stopping. Cleanup is idempotent. Dictation returns to the editable draft. Spoken approval remains manual.
4. The original chooser stayed open when users moved on. Outside clicks, focus changes and Escape now dismiss it. The waveform follows microphone levels.
5. Chat history used native browser prompts. Rename and delete use accessible dialogs. Delete explains what remains in the audit trail.
6. Reply and edit could target a hidden textarea. Switching to manual editing releases capture and focuses the input.
7. Mobile navigation left the workspace inert after resizing. The rail closes at the desktop breakpoint. Landing navigation closes on outside interaction.
8. Evidence and filter sheets ignored taps above them. All edges of the backdrop now dismiss these sheets.
9. Branch names wrapped one character per line on phones. The compact table now pairs each number with its label. Operations actions have an aligned two-column layout.
10. Picker hover could highlight two rows at once. Keyboard navigation supports Home and End for unfiltered lists. IME composition no longer selects an option with Enter.
11. Recovery trend values depended on mouse movement. Touch and keyboard users can inspect dates. The tooltip stays within the plot.
12. The password visibility state persisted across reset mode. Switching resets it. The sign-in form now uses one card boundary.
13. The CSV picker had no accessible name. Validation could land below the fold. The picker now has a label and results scroll into view. New file selection invalidates older parsing work.

## Verification guide

Run from the project root. Captures and result files stay in the ignored .local directory. Each browser script launches its own ephemeral local server. Run sequentially to avoid port conflicts.

| Test | Scope |
| --- | --- |
| KAYA_CAPTURES=.local/verified node test/stress.mjs | Chromium, four role views, ten viewport sizes. 3,175 control sequences and 5,349 screenshots. Includes pointer entry, exit, click, outside click and Escape. Repeated data rows are sampled by control type. |
| node test/case-depth.mjs | Case tabs, enabled actions, forms, disclosures and accessibility samples. 450 states per browser. |
| node test/chrome.mjs | Navigation, sign-in controls, history dialogs, chart inspection and keyboard handling at 14 widths. |
| node test/touch.mjs | Touch emulation, alerts, CSV mapping, validation and evidence sheets at eight sizes. Stops before confirming import. |
| KAYA_VOICE_MATRIX=1 node test/voice-workflows.mjs | Recording, pause, resume, minimisation, dismissal, long speech, editing and navigation at 12 widths. |
| node test/voice-workflows.mjs | Seven identities at desktop and phone sizes, including permission boundaries and microphone release. |

Use KAYA_BROWSER=webkit for the second engine. Voice workflow checks inject synthetic audio frames and stub provider responses. The separate test/voice.mjs uses a synthetic WAV in Chromium. The broad sweep preceded final targeted dictation, sign-in and CSV refinements. Browser emulation does not verify physical microphone behaviour, production authentication or live payments. Screenshots are inspected selectively alongside automated checks.

## Final local reruns

Both browser engines passed all 14 navigation and history widths, 12 voice widths and eight touch sizes. The voice matrix captured 200 states in total, including cancellation with an existing draft and voice entry from an open case. The touch suite captured 128 states. The separate role suite passed for all seven demo identities at 390 and 1440 pixels in each engine. All 75 automated unit and integration checks passed, along with the Pages build and local asset simulation.

The sweep samples repeated data rows and starts from the controls visible when each screen opens. It does not enumerate every possible combination of selected rows, access restrictions, provider errors, browser extensions or hardware. The earlier fallback crash occurred when native browser dictation started in headless Chromium. The fallback now checks installed speech availability where supported. The broad sweep disables native recognition. Native speech with a physical microphone remains unverified.
