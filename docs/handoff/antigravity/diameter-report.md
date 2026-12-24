# Diameter measurement — Implementation report

## Files changed

### New files
- `src/utils/circle.ts`: Pure 3D circle math (`Circle` interface, `circleThrough` circumcircle solver with scale-independent collinearity/coincidence check at threshold `1e-3`, and `circleOutline` closed polyline starting at `edge` with `segments = 96`).
- `src/features/scene/objects/CircleObject.tsx`: 3D renderer for circle measurements across fitting (0–2 clicked points), live preview (3 clicked points, center, circle outline, radius line, live `Ø` diameter label), and finished states (circle outline with `SliceObject`-matching widths/`renderOrder`/selected white core, radius line, `ValueLabel`, draggable center/edge handles when selected, plain markers otherwise, no axis guides).
- `src/features/measurements/CircleValues.tsx`: Read-only `<dl>` displaying **Radius** and **Diameter** tiles side by side, matching the unselected tiles of `AxisSwitch`.

### Modified files
- `src/types/measurement.ts`: Added `'circle'` to `MeasurementKind`, exported `CircleFit { points: Vec3[] }`, added `circle: CircleFit | null` to `Measurement`, and updated comments on `slice`, `a`, and `b`.
- `src/types/projectFile.ts`: Added optional `circle?: CircleFit | null` to `SavedMeasurement` (`SAVE_VERSION` unchanged at `2`).
- `src/utils/planeDrag.ts`: Added `pointerOnCirclePlane` using `pointerRay` and `rayOnPlane`, with 14 px screen-space snapping onto `snapTo` along the radial direction from `snapTo.center` (no snap when the plane point coincides with `snapTo.center` or is behind the camera).
- `src/utils/projectFile.ts`: Added `parseCircle` and wired `parseMeasurement` so `kind: 'circle'` is kept only when `circle.points` has exactly 3 valid `Vec3` points defining a valid circle (otherwise loaded as a plain line).
- `src/stores/MeasurementStore.ts`:
  - Added `startNewCircle()`, `circleOf(m)`, `formatRadius(m)`, `formatDiameter(m)`, and shared `finishPlacing(id)` helper used by line, slice, and circle placement.
  - Updated `begin()` to name circles `Diameter N` (counting `kind === 'circle'`) and initialize `circle: { points: [] }`.
  - Updated `placePoint()` for 3-point circle fitting (rejecting invalid 3rd points without appending, setting `a` to center and clearing `viewer.hoverPoint` on valid fit) and 4th-click edge placement (ignoring clicks coinciding with `a`).
  - Updated `formatValue()` to return `Ø <diameter>` (or `—`) for circles.
  - Updated `remapPoints()`, `toJSON()`, and `load()` for `circle`.
- `src/features/scene/hooks/useModelPointer.ts`: Updated `pick()` to use `pointerOnCirclePlane` for a placing circle whose center is set (snapping to the fitted circle when `viewer.snapToEdges` is enabled) and added `measurements` to the `useEffect` dependency array.
- `src/features/scene/hooks/usePointDrag.ts`: Resolved drags for circle measurements via `pointerOnCirclePlane` around the 3-point circle; enabled snapping for end `'b'` only when `viewer.snapToEdges` is on and `a` is within `1e-6 * radius` of the fitted center; disabled snapping for end `'a'`.
- `src/features/scene/objects/MeasurementObject.tsx`: Dispatched `kind === 'circle'` to `CircleObject`.
- `src/features/measurements/NewMeasurementMenu.tsx`: Added `onDiameter` prop and **Diameter** menu item (lucide `Diameter` icon) after **Straight**, and updated the doc comment.
- `src/features/measurements/MeasurementPanel.tsx`: Wired `onDiameter` to `measurements.startNewCircle` and updated the empty-state copy.
- `src/features/measurements/MeasurementRow.tsx`: Added circle placing prompts (`Click point N of 3 on the circle…`, then `Click to set the radius…`) and rendered `CircleValues` (instead of `AxisSwitch`) for selected circles.
- `src/stores/WorkspaceStore.ts`: Added circle placing hints and selected-circle drag hint.
- `src/utils/csv.ts`: Appended `radius,diameter` columns to the CSV header; populated `type` (`circle`), `value` (diameter), `radius`, and `diameter` for circles (empty when uncalibrated or for other measurement types).

## Verification & open items
- Shell/terminal commands were disallowed for this task, so `tsc -b`, `oxlint`, and `vite build` were **not** run. Please run them to confirm compilation and lint status.
- Visual/runtime checks in the browser (3-point fitting, plane projection over holes/empty space, 14 px circle snapping, dragging center and edge handles, undo/redo, save/load round-trip, and CSV export) were not performed.
- No files outside the brief were modified (`package.json`, `package-lock.json`, `public/`, and `ViewerStore.ts` were left untouched).
- In `src/features/scene/objects/CircleObject.tsx`, during live preview the `SegmentLine` is guarded by `outline.length >= 2` so hovering directly on the center avoids passing a zero-length segment to `Line2`; in the finished state `b` is always distinct from `a` on placement (and `outline.length >= 2` guards the circle `<Line>`).
- In `src/features/scene/hooks/usePointDrag.ts`, dragging `'a'` or `'b'` resolves on the plane of the original 3-point circle (same plane since both points are constrained to it).
