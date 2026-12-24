import type { PointEnd } from './geometry';

export type Step = 'upload' | 'calibrate' | 'measure';

export type ViewTool = 'rotate' | 'pan';

/** How the model is drawn: its photo texture, plain grey shading, or grey shading with its mesh edges drawn over it. */
export type RenderMode = 'textured' | 'shaded' | 'wireframe';

/**
 * How the mouse wheel zooms. `web`: toward the centre of the view, gliding smoothly, wheel up zooms in.
 * `cad`: toward the pointer, stopping at once, wheel up zooms out (as in SolidWorks).
 */
export type ZoomStyle = 'web' | 'cad';

export type UploadPhase = 'idle' | 'preparing' | 'uploading' | 'converting';

/**
 * What a drag is moving: a calibration point, one end of a measurement, one end of the measured part of a
 * slice's outline, or part of a slice's cutting plane (its position, or one of its two sizes).
 */
export type DragTarget =
  | { kind: 'calibration'; end: PointEnd }
  | { kind: 'measurement'; id: string; end: PointEnd }
  | { kind: 'cut'; id: string; end: 'start' | 'end' }
  | { kind: 'plane'; id: string; part: 'offset' | 'width' | 'height' };

export type HintTone = 'neutral' | 'active' | 'calibration' | 'success';

export interface Hint {
  text: string;
  tone: HintTone;
}
