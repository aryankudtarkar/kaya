# Kaya interface audit · 17 December 2026

**Local build verified.** The audit used an isolated synthetic workspace and the signed-out lender page. No borrower contact, real payment or production deployment was performed. [View the before-and-after gallery](media/ui-review.html) or read the [design standard](design.md).

## Findings and corrections

| Finding | Change and verification |
| --- | --- |
| The original page-width check missed content behind the fixed phone bar. | The mobile shell now reserves a grid row for navigation and scrolls the work area separately. The new overlap assertion caught 143 failures during development. Explicit section height and zero grid margins cleared them. The final test also hit-tests Show more after scrolling. |
| The platform used 18 select definitions across nine files. Profile and period controls hid a native select over a second design. | One picker now owns the trigger, search, keyboard, scrolling and positioning. Native values still submit with the form. The smallest measured open-menu clearance in the interaction captures was 12 px in each engine. |
| The first narrow layout left partially visible status chips. | Status, city and route now live in the phone filter sheet with staged Apply, Clear and Cancel. A summary keeps active constraints visible. The audit date sheet rejects reversed dates. |
| In WebKit, Tab from a portalled list dropped focus on the document. | Resolve the next or previous tab stop from the trigger in the current dialog or document. Verified forward Tab, Escape restoration and arrow selection in both engines. |
| Decorative stars, repeated lender metadata and provider names competed with the answer. | Ask uses a text tab, a phone conversation icon and a named case action. Responses show scope and time. Approval shows the action count, exact loaded exposure and stale-case warning. Borrower contact restrictions remain explicit. |
| Empty audit stats consumed much of the first phone viewport. Actor and outcome formatting varied between views. | Suppress the counters for empty history. Use a shared event heading, explicit IST time and a separate operation reference. Distinguish a filter miss from an empty history. |
| The contrast and accessible-name scan flagged the keyboard shortcut, staff colour, profile, month and selected values. | Adjusted colours and accessible names. Removed redundant focus guards and verified the tab path. No violations reported in the final targeted scans. |

## Verification record

| Check | Result |
| --- | --- |
| TypeScript, Vite, Pages assembly and ZIP integrity | Passed. The baseline workspace chunk was 543.42 kB before compression and 175.98 kB gzip. The motion follow-up below resolves the size warning. |
| Automated logic and database tests | 33 passed, including role isolation, stale permissions, holds, duplicate intake, approval replay and mocked payment checks. |
| Four-role layout sweep | 400 captures per engine across Chromium and WebKit, 800 total. No failed assertions. Includes repeated Ask entry paths. |
| Targeted interaction suite | 24 captured states in each engine. No recorded page errors, overlap, out-of-bounds menus or unexpected horizontal overflow in these checks. |
| Accessibility | 13 targeted axe scans per engine with WCAG 2 A/AA and 2.1 A/AA tags. Zero reported violations. This is a sample and does not establish conformance. |
| Workflow and Ask suites | Passed in both engines. Includes filtered cases, export, proposal rejection, a field visit with approval and history, contextual questions, review, caller actions, charts and simulated dictation. |

Viewport sizes were 320 × 640, 360 × 800, 390 × 844, 430 × 932, 768 × 1024, 844 × 390, 1024 × 768, 1280 × 720, 1440 × 900 and 1920 × 1080. Interaction checks also exercised 700/701 and 1000/1001 px transitions and 720 × 450 reflow. Edge fixtures included no records, one long loan ID, a long Devanagari location, a large rupee amount, missing score and DPD, invalid dates, a failed load with retry and a search with no matches.

The automated sweep checks titles, page and section widths, control bounds outside intentional scroll containers and bottom navigation overlap. Representative screenshots received visual review. The remaining captures were checked programmatically. A passing geometry check cannot detect every text collision or usability problem.

## Reproduce

Run `npm run build`, `npm run build:pages` and `npm test`. Run `npm run test:ui`, `npm run test:ask`, `npm run test:interaction` and `KAYA_CAPTURES=.local/review npm run test:visual`. Repeat browser commands with `KAYA_BROWSER=webkit`. Local results are in `.local/review/<engine>/results.json` and `.local/interaction/<engine>/checks.json`.

## Outstanding checks

- Test a physical Android phone and iPhone with the software keyboard open, including touch dismissal and safe-area behaviour. Check real browser zoom at 200% and a screen reader. The smaller CSS viewport is a reflow check only.
- Use authorised hosted test accounts for multi-lender switching, live session expiry, role revocation during a draft and the provider path. Local tests cover simulated roles and embedded database rules. No live signed-in lender data was used.


## Motion follow-up · 17 December

The native Web Animations and CSS implementation reduces the production workspace JavaScript chunk to 421.96 kB before compression and 135.73 kB gzip. The Pages build and ZIP integrity checks passed without the earlier size warning. Frame rate was not measured.

The dedicated motion suite passed eight combinations of Chromium and WebKit, 1440 and 390 px widths, and normal and reduced motion. Each scenario checks the overview drill-down, case sorting and pagination, a deep worklist return, drawer dismissal, Ask Kaya response and typing without replaying animations. The 390 px scenarios also dismiss the mobile filter sheet. The scenarios restored 3,009 px on desktop and 7,162 px on the phone layout after returning from row 49. They check for lingering animations after settling, and for instant scroll behaviour with reduced motion.

Both engines also passed the 24-state interaction suite, including the targeted accessibility scans. All 33 logic and database tests passed. The full 800-capture matrix above belongs to the baseline review. The follow-up uses focused tests. Physical-device frame pacing, a real software keyboard and the signed-in provider waiting state remain unverified.

## Corbel motion revision

[Revised recording](media/motion.mp4) · [Motion specification](design.md#motion-and-scrolling)

Compared the supplied component’s title masks, active tab, numeric reels, gauge, column cursor and segmented donut with the first motion pass. The revised browser tests check the pill width during travel, rapid direction changes, the first and last tooltip bounds and the gauge readout after scrolling into view. Long tables stay stationary after an initial WebKit worklist restoration failure. All eight browser, viewport and motion combinations passed on retest. The updated Pages workspace chunk is 426.57 kB, 137.39 kB gzip. The ZIP passed integrity verification. The synthetic walkthrough shows the desktop experience. No production release was made.
