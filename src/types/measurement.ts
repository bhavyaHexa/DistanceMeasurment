import type { Axis, Vec3 } from './geometry';

export type Unit = 'mm' | 'cm' | 'm' | 'in' | 'ft';

/** Which length of a measurement is reported: the straight line, or one axis component. */
export type MeasureMode = 'euclidean' | Axis;

export type MeasurementKind = 'line' | 'slice';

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
  /** The outline from A to B. */
  arc: Vec3[];
  arcLength: number;
  /** The whole closed outline (first point repeated at the end); empty when there is none. */
  loop: Vec3[];
  loopLength: number | null;
  /** The cut had a gap (a crack or hole in the scan) that was bridged with a straight line. */
  bridged: boolean;
}

/** A slice measurement's settings: the plane through A and B that contains the viewing direction, and what to measure. */
export interface SliceCut {
  /** Direction the camera looked in when the plane was set. */
  viewDir: Vec3;
  /** Where the camera was then; of the two arcs between A and B, the one facing it is the default. */
  eye: Vec3;
  /** Turn of the plane around the line A-B, in degrees. */
  tilt: number;
  /** Take the other arc between A and B. */
  flipped: boolean;
  /** Measure the whole loop instead of the arc. */
  loop: boolean;
  /** The latest cut; null until A and B are both placed. */
  result: SliceResult | null;
}

/** Where the camera is and which way it looks; a slice's cutting plane is taken from this when it is placed. */
export interface ViewInfo {
  direction: Vec3;
  position: Vec3;
}

export interface Measurement {
  id: string;
  name: string;
  kind: MeasurementKind;
  /** Set for a slice; null for a straight line. */
  slice: SliceCut | null;
  /** Start point in scene units; null until placed. */
  a: Vec3 | null;
  /** End point in scene units; null until placed. */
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
