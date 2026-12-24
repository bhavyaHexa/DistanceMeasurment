# Task: Diameter measurement

React 19 + TypeScript + MobX + react-three-fiber app. Read the files you change first and match their style
(doc comments, `observer`, `Vec3` tuples, Tailwind classes, `cn`).

## Goal

A third measurement type next to Straight and Curve, called **Diameter**:

1. New > Diameter. The user clicks 3 points on the model. These define a circle (center, radius, plane).
2. A radius line now runs from the center to the pointer, with a live circle through the pointer. The pointer is
   projected onto the plane of the 3 points. When it is near the 3-point circle on screen it locks onto that circle.
3. A 4th click fixes the edge point. The measurement is finished and selected; the sidebar shows Radius and Diameter.
4. Afterwards the center and the edge point can be dragged, always within the circle's plane.

The collapsed sidebar row and the 3D label show the diameter as `Ø <value>`.

## Data model

`src/types/measurement.ts`
- `MeasurementKind = 'line' | 'slice' | 'circle'`.
- `export interface CircleFit { points: Vec3[] }`: the points clicked to find the circle, three once it is known.
- `Measurement.circle: CircleFit | null` (null for other kinds). For a circle, `a` is the center and `b` the edge point.
  `a` stays null until the 3 points are placed. Radius is always `distance(a, b)`. Do not store radius, normal or
  diameter; derive them. Update the comments on `a` and `b`.

`src/types/projectFile.ts`: `SavedMeasurement.circle?: CircleFit | null`. Do not change `SAVE_VERSION`.

## New file `src/utils/circle.ts` (pure math, no three.js needed)

- `interface Circle { center: Vec3; radius: number; normal: Vec3 }`
- `circleThrough(points: Vec3[]): Circle | null`: circumcircle of exactly 3 points in 3D, unit normal. Null if there
  are not 3 points or they are (nearly) in one line or coincide. The test must be scale-independent: compare
  |cross(u, v)| with |u||v| and with the longest side squared, threshold 1e-3.
- `circleOutline(center: Vec3, edge: Vec3, normal: Vec3, segments = 96): Vec3[]`: closed polyline (first point
  repeated at the end) starting at `edge`. Empty when center and edge coincide.

## Pointer: `src/utils/planeDrag.ts`

Add `pointerOnCirclePlane(clientX, clientY, camera, canvas, center, normal, snapTo: Circle | null): Vec3 | null`.
Uses `pointerRay` and `rayOnPlane`. If `snapTo` is given, take the point of that circle in the same direction from
`snapTo.center` as the plane point; if it is within 14 px of the pointer on screen, return it instead. Handle the
plane point being at the center (no direction): no snap.

## Store: `src/stores/MeasurementStore.ts`

- `startNewCircle()` calls `begin('circle')`. In `begin`: name `Diameter N` (counted like Curve), and
  `circle: kind === 'circle' ? { points: [] } : null`.
- `circleOf(m: Measurement): Circle | null`: `m.circle ? circleThrough(m.circle.points) : null`.
- `placePoint` for a placing circle:
  - center not set: append the point. With 3 points and a valid circle, set `a` to the center and call
    `this.root.viewer.setHoverPoint(null)` (the old hover point is not on the circle's plane). With 3 points and no
    valid circle, do not add the third point (the user clicks another one).
  - center set: ignore a point that coincides with the center; otherwise set `b` and finish exactly like a line
    (placingId, selectedId, history). Share that code, do not copy it.
- `formatValue`: a circle returns `Ø ` + formatted diameter, or `—` as now when there is no value.
- `formatRadius(m)` and `formatDiameter(m)` (no `Ø`): display unit, `—` when unavailable.
- `remapPoints`: also remap `circle.points`. `toJSON`: include `kind` and `circle` for circles, as done for slices.
  `load`: `circle: m.circle ?? null`.
- Cancel, delete, undo, rename, hide and clear must work as for a line. A cancelled circle disappears completely.

## Save parsing: `src/utils/projectFile.ts`

Parse `kind: 'circle'` when `circle.points` is a list of exactly 3 valid Vec3 giving a valid circle. Otherwise it
opens as a plain line, as broken slices do.

## Pointer hooks

- `src/features/scene/hooks/useModelPointer.ts`: in `pick`, when workspace step is 'measure' and the measurement being
  placed is a circle whose center is set, return `pointerOnCirclePlane(...)` for its circle instead of picking the
  model, so it also works over holes and empty space. `snapTo` is the circle when `viewer.snapToEdges`, else null.
  Hover and click both use `pick`, so they stay the same. Add `measurements` to the effect's dependencies.
- `src/features/scene/hooks/usePointDrag.ts`: for target kind 'measurement' on a circle, resolve with
  `pointerOnCirclePlane` around the 3-point circle. For end 'b' use snapping (when `snapToEdges`) only while `a` is
  still at the fitted center (tolerance 1e-6 x radius); for end 'a' never snap.
  Undo already works through `ViewerStore`; do not change it.

## 3D: new `src/features/scene/objects/CircleObject.tsx`

`MeasurementObject` returns it for `kind === 'circle'`, next to the slice case. Null when not visible.
- Center not set: a `PointMarker` for each clicked point.
- Center set, edge not set (live preview): the edge is `viewer.hoverPoint ?? circle.points[2]`. Draw the 3 clicked
  points, the center marker, the circle, the radius line and a label with `Ø` and the live diameter
  (`formatSceneLength`).
- Finished: circle outline (`Line`, same widths, renderOrder and white selected core as the path in `SliceObject`),
  radius line center to edge (`SegmentLine`), `ValueLabel` with `formatValue` at the midpoint of the radius line.
  Selected: `DraggablePointMarker` for ends 'a' (title "Center: drag to move") and 'b' (title "Edge: drag to resize").
  Not selected: `PointMarker`s. The 3 clicked points are not shown.
- Do not draw axis guides.

## Sidebar

- `NewMeasurementMenu.tsx`: `onDiameter` prop and a third item **Diameter** (lucide `Diameter` icon) after Straight.
  Update the doc comment. Wire it in `MeasurementPanel.tsx` to `measurements.startNewCircle`.
- Empty state text: "Click New, then choose Straight to measure between two points, Curve to measure along a curved
  surface, or Diameter to measure a circle."
- New `src/features/measurements/CircleValues.tsx`: two read-only tiles side by side, **Radius** and **Diameter**,
  looking like the unselected tiles of `AxisSwitch` (label above value). Use a `dl`, not radio buttons.
  `MeasurementRow` shows it for a selected circle; circles must not get `AxisSwitch`.
- `MeasurementRow` placing text for circles: "Click point 1 of 3 on the circle…", "Click point 2 of 3 on the circle…",
  "Click point 3 of 3 on the circle…", then "Click to set the radius…".

## Hints: `src/stores/WorkspaceStore.ts`

For a circle being placed: "Click 3 points on the edge of the circle · N of 3 placed", then
"Move to set the radius, it locks onto the 3-point circle · click to finish".
For a selected circle: "Drag the center or the edge point to adjust the circle".

## CSV: `src/utils/csv.ts`

Append two columns at the END of the header, `radius,diameter`, so existing column positions do not change. For a circle:
`type` is `circle`, `value` is the diameter, both new columns filled. Other types leave them empty. Without a
calibration leave all three empty.

## Constraints

- Line and slice behaviour must not change.
- No new dependencies. Do not touch `package.json`, `package-lock.json`, `public/`, or files not named here.
- No `any`, no unused code. The project builds with strict `tsc -b`.

When finished, write docs/handoff/antigravity/diameter-report.md: files changed, what you did, anything you could not
do or are unsure about. Do not commit.
