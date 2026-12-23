# Kaya interface review · 18 December 2026

**The biggest usability problem is losing the user's place or scope.** A manager can see two equivalent allocation shortcuts, two almost identical chat resets with different outcomes, and two proposal actions that both create a preview. The corrections below preserve the existing workspace layout.

[Product findings](product-audit.md) · [Screen inventory](audit-coverage.md) · [Priorities](remediation-plan.md)

## 1. Enter through the landing page · Mostly healthy

![Mobile landing page and autoplay comparison](media/audit/01.png)

The demo request is visible and the sample is labelled. Header, hero and closing links all open the same email draft. Keep the closing link and a persistent entry point for long pages.

**U01 · P3.** At 390px the identical header and hero buttons occupy the first screen together. The four autoplay scene names also look selectable. Use a compact header action once the hero scrolls away and show a labelled progress indicator for the non-interactive showcase. Keep reduced-motion access to the example.

## 2. Review operations and allocate · Redundant navigation

![Operations shortcuts and workload](media/audit/02.png)
![Overview and allocation coverage](media/audit/03.png)

**U02 · P2.** Operations → Plan allocation and Team workload → Allocate both invoke the unfiltered Allocation route. The sidebar launches it too. Keep the persistent navigation and one prominent action. Replace the workload link with an agent-specific drill-down only if it carries the selection. Preserve Ready to assign, which narrows the list to 43 eligible loans.

**U03 · P2.** View portfolio opens Overview. The executive’s Portfolio opens Recovery performance. Managers also have Operations overview, so “overview” does not identify the destination. Use consistent labels such as Portfolio snapshot, Operations and Recovery trends. Align titles, menu labels, shortcuts and activity history.

![Team assignment list](media/audit/24.png)
![Allocation at minimum phone width](media/audit/04.png)

**U04 · P2.** The same five workloads occupy Operations, Allocation and Team. Only Team visibly drills into agents. At 320×568 the user must scroll past the team before reaching the balancing action. Put eligible count, selection and preview first on phones. Make agent names consistent links and use the team page for actionable detail.

![Restricted manager Operations](media/audit/05.png)
![Unassigned chip over a full portfolio chat](media/audit/06.png)

The restricted manager’s ghost shortcut is P06. The white space in the destination is secondary to the misleading chip. Remove the shortcut at the same point the menu item disappears.

## 3. Import and inspect a loan · Functional with weak context

![CSV intake drawer](media/audit/07.png)
![Cases with scores and next actions](media/audit/25.png)
![Executive case audit after assignment, visit and rejected hold](media/audit/08.png)

**U05 · P3.** The import drawer opens with a native file control and instructions about ratios. The required identifiers and optional fields appear after choosing a file. Show the minimum columns, supported units and limit alongside the template. Keep the keyboard-accessible file input.

**U06 · P2.** The newly imported case renders a leading separator before 78 DPD because product is empty. Its audit lists seven similarly weighted events with the same minute stamp. Join only populated fields. Group proposed and final outcomes under the same operation, and provide a direct link to its evidence and reason.

**U07 · P2.** The case timeline and Activity share the same history renderer. A rejected decision vanishes from Activity while other entries can look identical. Use “Applied actions” and “All decisions” with explicit counts. Retain rejected evidence in the audit. Show the historical coverage window.

## 4. Work the agent desks · Scope needs attention

![Field agent visits](media/audit/09.png)
![Telecaller queue](media/audit/10.png)
![Empty eligible queue with a previously selected case in the assistant](media/audit/11.png)

**U08 · P2.** “No visits due” and “To visit” appear immediately above future appointments. Keep today’s count, then label the future group “Upcoming visits” and lead each row with its date. Put overdue, today and unscheduled work in distinct groups.

**U09 · P2.** The caller sees repeated Blocked rows after hours. The shared reason appears below the selected loan. Opening Ask Kaya also truncates the queue picker. Put the shared hours notice above the queue, distinguish individual holds and show the selected queue name in full. Fix P05 before changing the layout.

## 5. Process outstanding work · Poor default ordering

![Follow-ups by due date](media/audit/12.png)
![Promises with old kept promises first](media/audit/13.png)
![Payments ledger](media/audit/14.png)
![Exceptions ledger](media/audit/26.png)

**U10 · P2.** Follow-ups presents yesterday's scheduled tasks in the same green treatment as future ones. Promises opens with August’s kept records ahead of December’s pending decisions. Default to the work due now, preserve complete history and add text for overdue status. A colour change alone would be insufficient.

**U11 · P2.** Payments has 2,203 records with only a status picker and incremental loading. Exceptions repeats the same reason and owner across seven rows. Searching the header exits the ledger. Add local case and date filtering, a receipt reference on payments and a direct way to view ageing. Preserve them on return per P09.

## 6. Investigate alerts and approvals · Good evidence, weak prioritisation

![Alerts and acknowledge actions](media/audit/28.png)
![Empty approvals](media/audit/27.png)
![Audit explorer after acknowledgement](media/audit/15.png)

**U12 · P2.** The alert drawer repeats Acknowledge today on each card with no queue-level triage. The audit then says “Reason not recorded” for an action that did not ask for one. Group by urgency and show which alerts an acknowledgement covers. Distinguish optional reasons from missing required evidence.

**U13 · P3.** An empty Approvals page says action previews will appear here. It does not tell a manager whether this is outgoing work, their own pending decisions or requests for independent review. Name the queue and show the path to history.

## 7. Compare executive views and roles · Overlap

![Recovery performance with city exposure](media/audit/16.png)
![Performance repeats city exposure](media/audit/17.png)
![Role-based grouping of individual accounts](media/audit/18.png)

**U15 · P2.** Executive Portfolio includes the same exposure component, grouping options and destinations as Performance. Performance alone shows a current balance breakdown with no comparison or period. Keep the detailed exposure view in one place and link to it with the chosen grouping. The shared component is Insights in src/queues.tsx.

**U16 · P2.** People and Roles both open individual permission editing. Roles groups the same names under headings. Until reusable roles exist, label it “Group by role” and keep the selected person visible when switching views. The underlying administration gap is P13.

## 8. Ask Kaya and resize · High-risk ambiguity

![Correct text-first comparison with two series](media/audit/19.png)
![Unfiltered answer despite a threshold](media/audit/20.png)
![Wrong cohort offered in an allocation proposal](media/audit/21.png)

**U17 · P1.** “Accept 18 changes” and “Review” both submit a server preview. Only Review opens a drawer. The primary verb sounds final while the qualifying text sits underneath. Agent totals appear before the actual affected loans. Use one “Check proposal” action and a separate “Inspect changes” disclosure. Show the interpreted criteria, exclusions and affected count before confirmation. Retain independent approval.

![Phone answer with repeated count](media/audit/22.png)

**U18 · P2.** A simple count appears in the lead, heading and first card. On a phone it pushes evidence and follow-up controls down. Give the count once with the included holds, keep the citation adjacent and show breakdowns on demand. Keep the solid and dashed chart lines, which distinguish series without relying solely on colour.

**U19 · P1.** In a Field-filtered chat, New chat kept 44 cases. New conversation cleared to 248. Both are reasonable actions with indistinguishable labels. Offer one new-chat action with a visible scope and an explicit “Switch to all 248” option. Require a new choice before widening a draft.

![200 percent CSS zoom stress with header collisions](media/audit/23.png)

**U14 · P1.** After eight desktop turns, resize 1440→390→320. The previous document scroll position stayed at 2,921px. The composer moved to −2,210px then −2,486px and the viewport showed only background. A separate 15-turn run reproduced this. Fresh mobile chat worked. Restore the visible turn when switching scroll containers. The [blank failure capture](media/audit/blank-resize.png) is diagnostic evidence only.

**U20 · P2.** At 200% CSS zoom, header tabs overlapped search and Alerts. Normal narrow viewports passed. Use available container width to collapse secondary controls sooner. Recheck native browser zoom, keyboard focus visibility and screen readers before declaring accessibility conformance.

## Evidence limits

Screenshots come from synthetic data and include only reviewed examples. The static screen sweep and automated accessibility checks do not cover every transient state. The blank resize was corroborated by scroll and element coordinates. The zoom test used CSS magnification, which differs from native page zoom. No motion preference or device setting was changed for the user.
