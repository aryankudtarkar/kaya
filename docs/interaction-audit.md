# Interaction audit · 19 December 2026

Scope covers the local synthetic workspace, four roles and the seven supplied examples. The [design standard](design.md) and [motion standard](motion.md) describe the controls. Findings are grouped by repair phase. The numbers refer to the approved interaction audit.

| Phase | Findings | Changes and checks |
|---|---|---|
| 1. Shared controls | 03, 12, 14, 19 | Unified header action height and geometry, padded small targets and separated hover, selection and keyboard focus. Removed conflicting global brightness, rail colour and tab-position rules. |
| 2. Disclosures | 02, 04, 07, 18 | A shared native summary treatment covers evidence, history, context and calculation sections. Activity opens beneath the toolbar. The former 41 px trigger jump measured zero on desktop and for direct taps on a visible trigger. |
| 3. Motion | 01 | Removed the rule that cancelled entrance keyframes while the chart tooltip was visible. Ten hover cycles produced zero new column starts in each tested motion configuration. |
| 4. Ask Kaya | 05, 08, 09, 11 | One primary conversation action by breakpoint. Reply, Activity and More share the toolbar. Edit and Retry are secondary. A reader on the fourth turn stayed on that turn across desktop, 390, 320 and back. |
| 5. Navigation | 06, 10, 13 | Activity uses stable event keys, summaries and a confirmed clear action. An expanded event stayed attached after navigation in both engines. Operations rows have padded, rounded hover surfaces. |
| 6. Operations | 15, 16 | Timelines separate markers and expanders. Allocation previews show recorded ownership changes inline. Other actions retain inspectable changes. Rechecked review and export workflows, role navigation and case selection. |
| 7. Reporting | 17 | Selected month drives the heading, prior visible month comparison, receipt list and row state. First displayed month has no visible baseline. Both engines opened receipts without horizontal overflow on a 390 px touch viewport. |
| 8. Regression checks | 20 | Added animation counter, selected month, stable activity keys and toolbar position checks. The original static sweep remains a separate layout check. |

## Verification

- 54 Node tests passed. Both builds and the Pages archive integrity check passed.
- Chromium and WebKit each passed 360 automated layouts and 29 interaction states with zero reported layout or axe findings. Inspected selected screenshots separately.
- Both engines passed normal and reduced motion at 1440 and 390 px. Rechecked header bounds at 1280, 1440 and 1920 with 100%, 125%, 150% and 200% CSS zoom.
- Touch simulation covered 320, 360, 390, 430, 768 and 844 px. In short landscape WebKit scrolled an obscured control into view before an automated tap. With the control already visible a direct tap moved it zero pixels. The sticky composer still limits visible space on short screens.
- UI, remediation, Ask Kaya, reports, copilot and packaged Pages checks passed. Earlier runs exposed an ambiguous Close action, sidebar contrast and tab positioning. Changed the receipt label and header styles and repeated the affected checks.
- Run `npm test`, `npm run test:remediation`, `npm run test:motion`, `npm run test:interaction` and `npm run test:visual`. Set `KAYA_BROWSER=webkit` for the second engine on the last three commands.

## Limits

Browser simulation cannot establish physical keyboard, safe-area or screen reader behaviour. The sweep checks layout and samples individual interactions. It cannot guarantee every combination of data and transient UI state. No live tenant changes or deployment.
