# Kaya AI interface design

Kaya helps a collections team decide what to do next on an overdue loan. Lead with the current scope, the evidence behind the decision and the consequence of taking action. A person can understand a screen without waiting for animation or opening a tooltip.

## From Featurebase to Kaya

Use the supplied Featurebase hero, inbox and agent sections in `src/sections` as visual references. The hero frames a working product in a bright blue field. The inbox shows enough surrounding UI to orient the viewer. The agent example reveals a question, the work and its result in place. Apply these patterns to collections.

| Detail | Public site | Workspace |
| --- | --- | --- |
| Blue | Bounded cobalt light across the hero and closing panel. Keep dots faint and away from text. | Concentrate blue on the next action, active navigation, data marks and small areas of emphasis. Keep reading surfaces white. |
| Hierarchy | A short headline with a softer second line, one sentence and a white pill action. | One page heading, local actions, then evidence. Existing information density, column widths and row order are part of the product. |
| Depth | Let the workspace preview cast a broad blue shadow. Keep the light clipped to its parent's radius. | Separate records with hairlines. Reserve stronger shadows for sheets, menus and the focused composer. |
| Demonstration | Show the journey from a question to a recorded decision. Each section owns one sequence. | The user drives every step. Only show a completed write after server confirmation. |

Keep the original capture styles scoped to their wrappers. Use [motion.md](motion.md) for timing, playback and reduced motion.

## Shared palette

Edit `src/theme.css` for both entry points. Prefer the semantic variable to a component-specific copy. Keep chart series local where a second colour is necessary.

| Variable | Value | Application |
| --- | --- | --- |
| --canvas / --surface | #F6F8FE / #FFFFFF | Page and rail / content and overlays |
| --ink / --muted | #101B34 / #51617B | Decisions, amounts / supporting context |
| --action / --action-hover | #1557D6 / #1046B7 | White label on primary action / pointer feedback |
| --action-text / --tint | #1248AE / #E8F0FF | Active text and icons / selected row background |
| --wash / --border | #F3F7FF / #DFE6F3 | Quiet grouping / passive dividers |
| --control / --focus | #8191AC / #1657DC | Input boundary / keyboard focus |
| --warning / --danger | #854609 / #A02733 | Needs attention / failure, with an explicit label |

Use a full tinted surface and a weight change or checkmark for selection. Never put a coloured strip beside a card, table row or conversation. Treat red, amber and green as status cues with accompanying words. Show comparisons with labelled solid blue and dashed violet lines. Give every chart a period, unit and readable values. A missing baseline cannot support a percentage change.

## Type, spacing and controls

Use Inter Variable, Noto Sans Devanagari Variable and system sans-serif. Set headings tightly, leaving enough vertical space for Marathi and Hindi. Use regular display type on the public page. In the app use 23–32 px page headings, 16 px section titles, 14 px body, 13 px controls and 12 px supporting labels. Use tabular figures for aligned values. Write ₹1,23,456 and 17 Dec 2026, 14:30 IST. Keep exact amounts on approvals. Explain missing values as unavailable.

Use the existing 4, 8, 12, 16, 24 and 32 px intervals. Keep compact controls near a 10 px radius, panels at 14–18 px and standalone primary actions rounded. Use outline icons at 16–20 px. Label unfamiliar actions in words. Give icon-only controls an accessible name. Target 44 px touch areas, 4.5:1 contrast for ordinary text and 3:1 for large text and focus indicators.

## Interaction patterns

Use the shared control rules in `src/controls.css`. Page actions share a 40 px minimum height, 10 px radius and aligned labels. Give compact actions 36 px of height and touch actions 44 px. Place a small checkbox inside its larger clickable label. Keep focus rings visible alongside selected states. Use a rounded wash on hover and a stronger tint for persistent selection.

Use native details and summary for in-place evidence. The shared summary places a directional chevron at the trailing edge. Keep event markers separate. Use a button with expanded state when content must sit outside an action row. Keep its coordinates stable and give the revealed content its own row.

Show one New conversation action for the main workspace. Keep it in the expanded desktop rail and in the chat header when the rail is hidden or compact. The case drawer owns a separate conversation. In an answer, keep Copy, Export, Reply and Activity close to the evidence. Put Edit question and Retry under More answer actions. Keep approval decisions visible. Preserve the name of every icon action for screen readers.

Group recent events by their own stable identity. Lead with the screen, action and scope. Reveal the source and filter details on demand. Require confirmation before clearing activity. Never clear the decision history as a side effect.

Show monthly totals in aligned columns. Hover previews a month. Selecting it updates the headline, comparison, selected row and receipt list together. Use the previous visible month as the baseline. State when a comparison is unavailable. Use the recorded ownership change in an allocation review, even if a later action changed the current owner.

## Preserve the workspace

- Above 1000 px keep the 244 px rail, 66 px collapsed rail, 76 px header and current content grids. Drawers keep context visible and restore focus to their trigger.
- At 1000 px and below keep the existing mobile header, independently scrolling work area and bottom navigation. The composer keeps its place in Ask Kaya. Respect device safe areas and the keyboard.
- Keep the existing narrow-screen filter sheets and labelled record rows. Let long identifiers wrap and preserve the full authorised masked value. At 320 px wrap actions before shrinking text. No essential information depends on hover.
- Pickers open by pointer or keyboard. Fit the list inside a 12 px viewport gutter, scroll internally, wrap long labels and check the selected option. Search long lists. Enter commits, Escape restores focus. A search miss preserves the previous selection.
- Phone filters stage changes until Apply. Cancel keeps the applied scope. Desktop filters update immediately. Clear stale checked rows on a scope change and distinguish selected rows from all matching cases.

## What each role needs

| View | Show first | Keep visible |
| --- | --- | --- |
| Field | Next assigned visit, masked identity and case number | Hold, date, outcome, notes and promise |
| Telecaller | Eligible calls in the assigned queue | Last contact, restrictions and next permitted action |
| Manager | Missing owners, exceptions and reviews | Proposed owners, workload, excluded cases and reason |
| Executive | Portfolio, period and change | Coverage, permitted breakdown and access boundaries |
| Ask Kaya | Current scope, answer and evidence | Clarify filtered versus all permitted cases. Separate proposals from completed changes. |
| Audit explorer | Actor, action, loan, outcome and IST time | Expand to source, reason and recorded changes. Distinguish rejection from execution. |

Omit inaccessible records throughout, including labels and exports. Explain temporary restrictions beside the affected action. A proposal is a preview. Revalidate access, holds and scope at approval. Prevent duplicate submits. Preserve drafts on recoverable errors. Distinguish an empty queue, no matching results and a failed load. Offer Clear filters or Retry where applicable.

## Public page

Use synthetic records, the shared calculator, allocation logic and chart renderer. Keep examples independent of sign-in and lender APIs. The primary action **Request a demo** opens email to aryansk1408@gmail.com. **Log in** is the workspace link. Use plain language for contact checks. Omit lender-specific limits, unverified results and internal implementation details.

Review desktop, phone and short landscape views across roles. Include keyboard navigation, text zoom, long labels, missing data, blocked actions, both motion preferences and a return from the last record in a long queue. Treat obscured actions, inaccurate amounts, data exposure and unintended writes as release blockers.

## Voice and dictation

Replace the composer while capturing. Keep a single status line, a microphone level indicator, current scope and language, and labelled controls. The meter reflects input amplitude. Respect reduced motion and avoid looping decorative waves. Dictation returns to an editable draft. Continuous mode keeps listening across screens until paused, stopped, hidden or switched to a different identity.

On small screens, reserve space for the compact player above the phone tabs. Keep menus and dialogs accessible above it. Support short landscape screens and long transcripts with a scrollable history. Test every action with both pointer and keyboard. See the [interaction stress audit](interaction-stress.md).
