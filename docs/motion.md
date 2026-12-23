# Kaya AI motion

The Featurebase hero uses continuous background light and a sequence of small changes inside a stable product frame. Its value for Kaya is timing. Show the question first, draw the comparison, then let the viewer read the result before moving on. In the workspace, preserve the user's place and make the effect of their own action clear.

## Public showcase

`src/Showcase.jsx` owns scene state and timing. `src/tour.css` owns transitions within a frame. Keep the main preview, visit and review on independent clocks. Each advances while in view, suspends when hidden or offscreen and loops without navigating. Keep one pending timeout per active sequence. Clean up timers and observers on unmount.

| Hero sequence | Duration | Visual action |
| --- | --- | --- |
| Ask Kaya | 1.75 s + 0.9 s | Reveal the question word by word, send it and show calculator activity. |
| Compare | 2.6 s + 1.85 s | Draw the two series together. Move the reading to a different week. |
| Follow up | 2.2 s | Show the request for unassigned field cases. |
| Cases | 2.3 s + 2.8 s | Reveal rows in order, then open one case with its supporting facts. |
| Proposal | 2.8 s + 2 s | Animate proposed workload, then identify the manager reviewing it. |
| Audit | 4.2 s | Hold the named decision and its recorded effect before looping. |

The phone sequence follows a visit through a promise to the case history. The separate oversight example shows what happens on rejection. Keep each stage within a stable frame. On phones the loan detail covers the list within the frame. Avoid scrolling the visitor’s page to follow the action.

These are autoplay illustrations. Give them no focus targets, pointer handlers, playback controls or input fields. Keep the frames inert, hide transient content from assistive technology and convey the workflow in stable accessible text. Never call a production tool. Keep the light field bounded and retain a CSS fallback.

## Workspace timing

| Event | Timing | Behaviour |
| --- | --- | --- |
| Pointer or key feedback | 140 ms | Change colour or shadow immediately. Keep focus visible throughout. |
| Panel | 245 ms in, 125 ms out | Move from the originating edge. Restore focus and scroll position on close. |
| Tab | 270 ms | Move the selection within its track. Keep labels still. |
| Screen | 410 ms | Lift the heading 5 px and surfaces 10 px with an ease-out curve. Stagger up to five visible groups by 34 ms each. |
| Display title | 440 ms | Use a short capped reveal. Preserve the accessible heading and complete text. |
| Charts | About 590–790 ms | Build columns from their baseline and trace lines in time order. Keep exact values available throughout. |

Use `cubic-bezier(.16,1,.3,1)` for the quick start and gentle finish on workspace entrances. Keep coordinated styles in `src/motion.css`, viewport and scroll logic in `src/motion.ts` and measured transitions in `Choreography.tsx`. Prefer opacity and transforms. Never animate an approval amount through invented values. Never infer a successful write from an animation ending.

Enter each group once per screen. Avoid replay on polling, typing, focus or sorting. Keep wheel, touch and trackpad scrolling native. Smoothly reveal nearby destinations only. Restore deep queues directly. Skip animation on a focused group and clean up interrupted transitions.

## Interaction stability

Leave chart entrance keyframes attached after first paint. Hover, focus and pointer exit change the cursor and tooltip only. Moving between bars or leaving the plot must never rebuild the columns. Run ten complete enter and leave cycles after the chart settles and count animation starts. Require zero new column starts.

Use a 160 ms turn for disclosure chevrons and a 180 ms fade for newly revealed information. Hold the trigger still while the details expand below it. Avoid motion on unrelated siblings. With reduced motion, switch directly between settled states.

At the 1000 px breakpoint, track the first visible chat turn and its offset. Restore it in the new scroll container. Follow the latest answer only when the reader was within 48 px of the bottom. Retain the tabs as the positioning parent of their selection indicator at every header width.

## Reduced motion and checks

With reduced motion, show the settled comparison, recorded visit and rejected review. Skip looping light, typing, chart drawing, translations and smooth scrolling. Respect preference changes during a session. Keep actual loading and error states understandable without movement.

Run `npm run test:home` for the inert scenes, full loop and static frames, `npm run test:motion` for navigation and scroll restoration and `npm run test:interaction` for focus and layout. Check Chromium and WebKit. Inspect narrow phones, short landscape, tab switching and rapid navigation. The user must always be able to act on the current view without waiting for a transition.
