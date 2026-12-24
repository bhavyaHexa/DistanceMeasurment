# Task: Diameter tool, finish on the 3rd click and show only the diameter

Follow-up to `diameter-brief.md` (already implemented, uncommitted). The owner wants: after the 3 points are clicked
the measurement is finished at once. No radius line following the pointer, no 4th click, and no radius shown anywhere.
Read each file before changing it and match its style.

## Changes

1. `src/stores/MeasurementStore.ts`
   - `placePoint`, circle: on the 3rd point, if `circleThrough` gives a circle, set `circle`, `a` = center and
     `b` = the 3rd clicked point in one update, then `finishPlacing`. Remove the 4th-click branch. An invalid 3rd
     point is still left out.
   - Clear `viewer.hoverPoint` only if still needed; otherwise remove that call.
   - Remove `formatRadius`. Keep `formatDiameter` only if it is still used outside `formatValue`; otherwise fold it into
     `formatValue`. Fix comments ("then click to set the radius").
2. `src/features/scene/hooks/useModelPointer.ts`: restore `pick` to what it was before the Diameter tool (only
   `pickModelPoint`), and remove the unused import and the `measurements` effect dependency added for it.
3. `src/features/scene/hooks/usePointDrag.ts`: no change. `pointerOnCirclePlane` stays, it is used here.
4. `src/features/scene/objects/CircleObject.tsx`
   - Remove the live preview branch (center set, edge not set). While placing, show only the clicked points.
   - Finished: replace the center-to-edge line with one full diameter line, from `b` through the center `a` to the
     opposite point (2a - b). Same `SegmentLine` styling. Keep the outline.
   - Put the value label at a quarter of the line (midpoint of `a` and `b`), so it does not cover the center handle.
   - Keep the draggable center and edge handles. When not selected, show plain markers at both ends of the diameter
     line and none at the center.
   - Update the doc comment.
5. `src/features/measurements/CircleValues.tsx`: the row already shows the diameter, so this is not needed. Empty the
   file if you cannot delete it and say so in the report. In `MeasurementRow.tsx` show nothing extra below a selected
   circle, and remove the "Click to set the radius…" text.
6. `src/stores/WorkspaceStore.ts`: remove the "Move to set the radius…" hint. Keep the "N of 3 placed" hint and the
   selected-circle hint.
7. `src/utils/csv.ts`: remove both added columns `radius,diameter`. The header goes back to ending in `type`. A
   circle's `value` stays its diameter and its type becomes `diameter`.
8. The word "radius" must not appear in any user-visible text. Internal math may keep it.

## Constraints

Line and slice behaviour must not change. No new dependencies. Touch only the files named here. No unused code or
imports (strict `tsc -b`).

When finished, write docs/handoff/antigravity/diameter-fix-1-report.md: files changed, what you did, anything you could
not do or are unsure about. Do not commit.
