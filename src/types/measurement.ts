import type { Axis, Vec3 } from './geometry';

export type Unit = 'mm' | 'cm' | 'm' | 'in' | 'ft';

/** Which length of a measurement is reported: the straight line, or one axis component. */
export type MeasureMode = 'euclidean' | Axis;

export type MeasurementKind = 'line' | 'slice' | 'circle';

/** The points clicked to find a circle; three once it is known. */
export interface CircleFit {
  points: Vec3[];
  /** Report the radius instead of the diameter (the default). */
  radius?: boolean;
}

/**
 * How a cut turned out. `ok`: a closed outline, so both the arc and the loop are measured. `open`: the outline
 * is not closed (a hole in the scan), so only the arc is. The rest mean there is nothing to measure.
 */
export type SliceStatus = 'ok' | 'open' | 'degenerate' | 'no-cut' | 'not-same-cut';

/** The outline where the cutting plane meets the model. Lengths are in scene units. */
export interface SliceResult {
  status: SliceStatus;
  /** Unit normal of the cutting plane. */
  normal: Vec3;
  /** Where the measured part begins and ends, snapped onto the outline (and cut off where the plane's size ends it). */
  start: Vec3;
  end: Vec3;
  /** Where S and E sit on the whole cut, before the plane's size cuts them off. These are what the slice remembers. */
  anchorStart: Vec3;
  anchorEnd: Vec3;
  /** Which way round a closed outline S to E runs (counter-clockwise about `normal`); null while undecided. */
  ccw: boolean | null;
  /** The whole outline the measured part is taken from (drawn faintly around it). */
  outline: Vec3[];
  /** The measured part of the outline: from start to end. */
  arc: Vec3[];
  arcLength: number;
  /** The whole closed outline (first point repeated at the end); empty when there is none. */
  loop: Vec3[];
  loopLength: number | null;
  /** The cut had a gap (a crack or hole in the scan) that was bridged with a straight line. */
  bridged: boolean;
}

/** Size of the cutting rectangle in its own plane. Only the cut inside it counts. */
export interface PlaneSize {
  /** Along the line A-B. */
  width: number;
  /** Across it, in the plane. */
  height: number;
}

/**
 * A slice measurement's settings. A and B (the measurement's points) set the plane: it runs through them and
 * contains the viewing direction. `start` and `end` then choose which part of the cut outline is measured.
 */
export interface SliceCut {
  /** Direction the camera looked in when the plane was set. */
  viewDir: Vec3;
  /** Turn of the plane around the line A-B, in degrees. */
  tilt: number;
  /** How far the plane has been moved along its normal from where A and B put it, in scene units. */
  offset: number;
  /** The cutting rectangle's size; null means no limit (the whole model is cut). */
  size: PlaneSize | null;
  /** Where S and E sit on the whole cut. They follow the cut when the plane moves, and are not changed by its size. */
  start: Vec3;
  end: Vec3;
  /**
   * Which way round a closed outline S to E runs, counter-clockwise about the plane's normal. Fixed when the slice is
   * first cut (the shorter way) and changed only by "Flip side", so dragging S or E can never switch sides.
   * Null until the first cut.
   */
  ccw: boolean | null;
  /** Only read for slices saved before `ccw` existed (they took the longer way round with this set). */
  flipped: boolean;
  /** Measure the whole loop instead of the part between start and end. */
  loop: boolean;
  /** The latest cut; null until A and B are both placed. */
  result: SliceResult | null;
}

/** Which way the camera looks; a slice's cutting plane is taken from this when it is placed. */
export interface ViewInfo {
  direction: Vec3;
}

export interface Measurement {
  id: string;
  name: string;
  kind: MeasurementKind;
  /** Set for a slice; null for other kinds. */
  slice: SliceCut | null;
  /** Set for a circle; null for other kinds. */
  circle: CircleFit | null;
  /** Start point in scene units; for a circle, its center (null until the 3 points are placed). */
  a: Vec3 | null;
  /** End point in scene units; for a circle, the edge point (null until placed). */
  b: Vec3 | null;
  colorIndex: number;
  visible: boolean;
  selectedAxis: MeasureMode;
  createdAt: number;
}

export interface CalibrationPoints {
  a: Vec3 | null;
  b: Vec3 | null;
}
