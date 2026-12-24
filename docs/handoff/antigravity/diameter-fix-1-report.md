# Diameter Fix 1 Report

Updated the Diameter tool to finish immediately on the 3rd valid click, remove the live preview and radius display, draw the full diameter line across the circle, and revert the extra CSV columns. No shell or terminal commands were run.

## Files Changed

- `src/stores/MeasurementStore.ts`
  - Updated `placePoint` for circles so the 3rd valid click sets `circle`, `a` (`circle.center`), and `b` (the 3rd clicked point) in a single `update` call and calls `finishPlacing`. Removed the 4th-click branch and the now-unneeded `this.root.viewer.setHoverPoint(null)` call. Invalid 3rd points are still left out.
  - Removed `formatRadius` and folded `formatDiameter` into `formatValue` (nothing else read `formatDiameter` after `CircleValues` was removed).
  - Updated the `startNewCircle` doc comment to remove "then click to set the radius".
- `src/features/scene/hooks/useModelPointer.ts`
  - Restored `pick` to only call `pickModelPoint`.
  - Removed the unused `pointerOnCirclePlane` import and removed `measurements` from the `useEffect` dependency array (`measurements` is still used in `onPointerMissed`).
- `src/features/scene/objects/CircleObject.tsx`
  - Removed the live preview branch (center set, edge not set); while `!m.a || !m.b`, only the clicked points are rendered.
  - Replaced the center-to-edge `SegmentLine` with a full diameter line from `m.b` through `m.a` to `opposite` (`2a - b`), keeping the same `SegmentLine` styling and circle outline.
  - Kept `ValueLabel` at `midpoint(m.a, m.b)` (a quarter of the full diameter line) so it does not cover the center handle.
  - Kept draggable center and edge handles when selected; when not selected, rendered plain `PointMarker`s at `m.b` and `opposite` and none at the center.
  - Removed the unused `distance` import, imported `Vec3`, and updated the doc comment.
- `src/features/measurements/CircleValues.tsx`
  - Emptied the file (could not delete it because only file read/write/edit tools were permitted).
- `src/features/measurements/MeasurementRow.tsx`
  - Removed the `CircleValues` import and render nothing extra below a selected circle.
  - Removed the `"Click to set the radius…"` prompt branch from `placingPrompt`.
- `src/stores/WorkspaceStore.ts`
  - Removed the `"Move to set the radius…"` placing hint; kept the `"N of 3 placed"` hint and the selected-circle hint.
- `src/utils/csv.ts`
  - Removed the `radius` and `diameter` columns so the header ends in `type` again.
  - Kept a circle's `value` as its diameter and changed its `type` from `'circle'` to `'diameter'`.

## Unchanged Files Checked

- `src/features/scene/hooks/usePointDrag.ts`: left unchanged (`pointerOnCirclePlane` is still used here).
- `src/features/measurements/MeasurementPanel.tsx`, `src/features/measurements/NewMeasurementMenu.tsx`, `src/features/scene/objects/MeasurementObject.tsx`, `src/types/measurement.ts`: checked for references to `CircleValues`, `formatRadius`, `formatDiameter`, and user-visible `"radius"` text; none found.

## Notes / Things Not Done

- **Deletion of `CircleValues.tsx`**: Only file read/write/edit tools were allowed (no shell commands), so `src/features/measurements/CircleValues.tsx` was emptied instead of deleted. `tsconfig.app.json` has `"moduleDetection": "force"`, so an empty `.tsx` file is still treated as a module.
- **Verification not run**: `tsc -b`, linting, build, and a repo-wide grep for `"radius"` / `formatDiameter` / `formatRadius` / `CircleValues` could not be run without shell/terminal access. Please run `tsc -b` (and delete `src/features/measurements/CircleValues.tsx` if desired).
- **Nothing committed**, as requested.
