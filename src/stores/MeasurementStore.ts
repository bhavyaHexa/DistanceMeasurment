import { makeAutoObservable, observableShallow } from 'mobx';
import type { PointEnd, Vec3 } from '@/types/geometry';
import type { MeasureMode, Measurement, MeasurementKind, PlaneSize, SliceCut, ViewInfo } from '@/types/measurement';
import type { SavedMeasurement } from '@/types/projectFile';
import { buildMeasurementsCsv } from '@/utils/csv';
import { distance, segmentLength } from '@/utils/geometry';
import { makeId } from '@/utils/ids';
import { MEASURE_COLORS } from '@/utils/measureColors';
import { planeFrame, sliceLength, sliceModel, type PlaneFrame } from '@/utils/slice';
import { formatLength, sceneToUnit } from '@/utils/units';
import type { RootStore } from './RootStore';

/** Default reported length for new measurements: the vertical component. */
const DEFAULT_MODE: MeasureMode = 'y';

/** The cutting plane is drawn this many times the model's radius across until it is resized. */
const DEFAULT_PLANE_FACTOR = 2.4;
/** The plane cannot be made smaller than this fraction of the model's radius, or moved farther than OFFSET_FACTOR times it. */
const MIN_PLANE_FACTOR = 0.05;
const OFFSET_FACTOR = 1.5;
/** The plane's grab handle floats this fraction of the model's radius in front of it, so it does not hide the cut. */
const KNOB_FACTOR = 0.12;

/**
 * The measurement list. Items are replaced (never mutated) on change, so the shallow
 * observable array is enough to re-render rows and scene objects.
 */
export class MeasurementStore {
  items: Measurement[] = [];
  /** Measurement waiting for its points to be clicked on the model. */
  placingId: string | null = null;
  selectedId: string | null = null;
  /** Row whose name is being edited inline. */
  renamingId: string | null = null;
  /** The slice whose plane is being adjusted (shown, with handles) rather than its measured length. */
  planeEditId: string | null = null;
  private nextColorIndex = 0;

  private readonly root: RootStore;

  constructor(root: RootStore) {
    this.root = root;
    makeAutoObservable<this, 'root'>(this, { root: false, items: observableShallow }, { autoBind: true });
  }

  get placing(): Measurement | null {
    return this.items.find((m) => m.id === this.placingId) ?? null;
  }

  get isPlacing(): boolean {
    return this.placingId !== null;
  }

  get selected(): Measurement | null {
    return this.items.find((m) => m.id === this.selectedId) ?? null;
  }

  isSelected(id: string): boolean {
    return this.selectedId === id;
  }

  /**
   * Length of `m` in the display unit. For a line that is the given mode (defaulting to the row's chosen
   * mode); a slice reports the length of its cut outline, per its Arc/Loop setting.
   */
  formatValue(m: Measurement, mode: MeasureMode = m.selectedAxis): string {
    const scale = this.root.calibration.metersPerSceneUnit;
    if (!m.a || !m.b || scale === null) return '—';
    const sceneLength = m.slice ? sliceLength(m.slice) : segmentLength(m.a, m.b, mode);
    return sceneLength === null ? '—' : this.formatScene(sceneLength);
  }

  /** True while `id` is the selected slice and its plane is being adjusted. */
  isAdjustingPlane(id: string): boolean {
    return this.planeEditId === id && this.selectedId === id;
  }

  toggleAdjustingPlane(id: string) {
    this.planeEditId = this.planeEditId === id ? null : id;
  }

  /** Any scene length in the display unit. */
  formatSceneLength(sceneLength: number): string {
    return this.root.calibration.metersPerSceneUnit === null ? '—' : this.formatScene(sceneLength);
  }

  /** A slice's measured part or loop perimeter in the display unit, or '—' if it has none. */
  formatSliceLength(m: Measurement, which: 'arc' | 'loop'): string {
    const result = m.slice?.result;
    if (!result || this.root.calibration.metersPerSceneUnit === null) return '—';
    const measured = result.status === 'ok' || result.status === 'open';
    const length = which === 'arc' ? (measured ? result.arcLength : null) : result.loopLength;
    return length === null ? '—' : this.formatScene(length);
  }

  /** Straight-line distance between a measurement's two points, in the display unit. */
  formatStraight(m: Measurement): string {
    return m.a && m.b && this.root.calibration.metersPerSceneUnit !== null ? this.formatScene(distance(m.a, m.b)) : '—';
  }

  get csv(): string {
    const { calibration, workspace } = this.root;
    return buildMeasurementsCsv({
      measurements: this.items,
      metersPerSceneUnit: calibration.metersPerSceneUnit,
      unit: workspace.displayUnit,
      calibration: calibration.length === null ? null : { length: calibration.length, unit: calibration.unit },
    });
  }

  /** Adds a measurement and waits for its two points to be clicked. */
  startNew() {
    this.begin('line');
  }

  /** Adds a slice: click two points, and the plane through them along the view cuts the model there. */
  startNewSlice() {
    this.begin('slice');
  }

  /** Stops placing; a measurement that never got both points is discarded. */
  cancelPlacing() {
    const placing = this.placing;
    this.placingId = null;
    if (placing && !placing.b) this.items = this.items.filter((m) => m.id !== placing.id);
  }

  /** `view` is where the camera was at the click; a slice's cutting plane is taken from it. */
  placePoint(point: Vec3, view?: ViewInfo) {
    const placing = this.placing;
    if (!placing) return;
    if (!placing.a) {
      this.update(placing.id, { a: point });
      return;
    }
    const slice: SliceCut | null =
      placing.kind === 'slice' && view
        ? {
            viewDir: view.direction,
            tilt: 0,
            offset: 0,
            size: null,
            // The measured part starts out as the stretch between the two clicks.
            start: placing.a,
            end: point,
            flipped: false,
            loop: false,
            result: null,
          }
        : null;
    this.update(placing.id, slice ? { b: point, slice } : { b: point });
    this.placingId = null;
    this.selectedId = placing.id;
    this.root.history.push(() => this.removeWithoutHistory(placing.id));
  }

  movePoint(id: string, end: PointEnd, point: Vec3) {
    this.update(id, { [end]: point });
  }

  select(id: string | null) {
    this.selectedId = id;
  }

  toggleSelected(id: string) {
    this.selectedId = this.selectedId === id ? null : id;
  }

  get hasCompleted(): boolean {
    return this.items.some((m) => m.a && m.b);
  }

  startRename(id: string) {
    this.renamingId = id;
  }

  /** Saves the inline edit; an empty name keeps the old one. */
  finishRename(name: string) {
    const id = this.renamingId;
    this.renamingId = null;
    const trimmed = name.trim();
    if (id && trimmed) this.update(id, { name: trimmed });
  }

  cancelRename() {
    this.renamingId = null;
  }

  setMode(id: string, mode: MeasureMode) {
    this.update(id, { selectedAxis: mode });
  }

  /** Changes a slice's settings (plane tilt, offset and size, which way round, part or loop) and cuts again. */
  setSlice(id: string, patch: Partial<Pick<SliceCut, 'tilt' | 'offset' | 'size' | 'flipped' | 'loop'>>) {
    const slice = this.items.find((m) => m.id === id)?.slice;
    if (slice) this.update(id, { slice: { ...slice, ...patch } });
  }

  /** Moves one end of a slice's measured part; it snaps onto the nearest point of the cut outline. */
  moveCutEnd(id: string, end: 'start' | 'end', point: Vec3) {
    const slice = this.items.find((m) => m.id === id)?.slice;
    if (slice) this.update(id, { slice: { ...slice, [end]: point } });
  }

  /** The cutting plane of a slice, and the middle of A-B that it is offset from. */
  slicePlane(m: Measurement): { frame: PlaneFrame; middle: Vec3 } | null {
    if (!m.slice || !m.a || !m.b) return null;
    const frame = planeFrame(m.a, m.b, m.slice.viewDir, m.slice.tilt, m.slice.offset);
    const middle = planeFrame(m.a, m.b, m.slice.viewDir, m.slice.tilt, 0)?.center;
    return frame && middle ? { frame, middle } : null;
  }

  /** The size the cutting plane is drawn at: the one set by the user, or a default that spans the model. */
  planeSize(m: Measurement): PlaneSize {
    const side = this.root.model.boundingRadius * DEFAULT_PLANE_FACTOR;
    return m.slice?.size ?? { width: side, height: side };
  }

  /** How far the plane's grab handle floats in front of it, and the farthest the plane can be moved either way. */
  get knobDistance(): number {
    return this.root.model.boundingRadius * KNOB_FACTOR;
  }

  get maxOffset(): number {
    return this.root.model.boundingRadius * OFFSET_FACTOR;
  }

  get minPlaneSize(): number {
    return this.root.model.boundingRadius * MIN_PLANE_FACTOR;
  }

  get maxPlaneSize(): number {
    return this.root.model.boundingRadius * DEFAULT_PLANE_FACTOR * 2;
  }

  /** Drags part of a slice's plane: `point` is where the pointer is on the plane's axis (offset) or on the plane (sizes). */
  movePlane(id: string, part: 'offset' | 'width' | 'height', point: Vec3) {
    const m = this.items.find((item) => item.id === id);
    const plane = m && this.slicePlane(m);
    if (!m?.slice || !plane) return;
    const { frame, middle } = plane;
    const along = (axis: Vec3, from: Vec3) =>
      (point[0] - from[0]) * axis[0] + (point[1] - from[1]) * axis[1] + (point[2] - from[2]) * axis[2];

    if (part === 'offset') {
      const offset = along(frame.normal, middle) - this.knobDistance;
      this.setSlice(id, { offset: Math.max(-this.maxOffset, Math.min(this.maxOffset, offset)) });
      return;
    }
    const size = this.planeSize(m);
    const extent = Math.max(this.minPlaneSize, Math.min(this.maxPlaneSize, 2 * Math.abs(along(part === 'width' ? frame.u : frame.v, frame.center))));
    this.setSlice(id, { size: { ...size, [part]: extent } });
  }

  /** Back to the plane A and B first made: no tilt, no offset, no size limit. */
  resetPlane(id: string) {
    this.setSlice(id, { tilt: 0, offset: 0, size: null });
  }

  /** Cuts again every slice that has no outline yet, e.g. ones loaded from a save, once the model is there. */
  recomputeSlices() {
    this.items = this.items.map((m) => (m.slice && m.a && m.b && !m.slice.result ? this.withOutline(m) : m));
  }

  toggleVisible(id: string) {
    const m = this.items.find((item) => item.id === id);
    if (m) this.update(id, { visible: !m.visible });
  }

  remove(id: string) {
    const index = this.items.findIndex((m) => m.id === id);
    if (index < 0) return;
    const removed = this.items[index];
    this.removeWithoutHistory(id);
    if (removed.b) {
      this.root.history.push(() => {
        this.items.splice(index, 0, removed);
      });
    }
  }

  /** Moves every point with `remap`, e.g. when a save made before the orientation fix is opened. */
  remapPoints(remap: (point: Vec3) => Vec3) {
    this.items = this.items.map((m) => ({ ...m, a: m.a && remap(m.a), b: m.b && remap(m.b) }));
  }

  clearAll() {
    const previous = this.items;
    this.reset();
    this.root.history.push(() => {
      this.items = previous;
    });
  }

  reset() {
    this.items = [];
    this.placingId = null;
    this.selectedId = null;
    this.renamingId = null;
  }

  toJSON(): { measurements: SavedMeasurement[]; nextColorIndex: number } {
    return {
      measurements: this.items
        .filter((m) => m.a && m.b)
        .map(({ id, name, kind, slice, colorIndex, visible, a, b, selectedAxis, createdAt }) => ({
          id,
          name,
          colorIndex,
          visible,
          a,
          b,
          selectedAxis,
          createdAt,
          ...(kind === 'slice' ? { kind, slice } : {}),
        })),
      nextColorIndex: this.nextColorIndex,
    };
  }

  load(saved: SavedMeasurement[], nextColorIndex: number) {
    this.reset();
    this.items = saved.map((m) => ({
      ...m,
      kind: m.kind ?? 'line',
      slice: m.slice ?? null,
      // Saves made before the mode was stored reported the straight-line length.
      selectedAxis: m.selectedAxis ?? 'euclidean',
      createdAt: m.createdAt ?? Date.now(),
    }));
    this.nextColorIndex = nextColorIndex;
  }

  private begin(kind: MeasurementKind) {
    this.cancelPlacing();
    const measurement: Measurement = {
      id: makeId(),
      name:
        kind === 'slice'
          ? `Slice ${this.items.filter((m) => m.kind === 'slice').length + 1}`
          : `Measurement ${this.items.length + 1}`,
      kind,
      slice: null,
      a: null,
      b: null,
      colorIndex: this.nextColorIndex,
      visible: true,
      selectedAxis: DEFAULT_MODE,
      createdAt: Date.now(),
    };
    this.nextColorIndex = (this.nextColorIndex + 1) % MEASURE_COLORS.length;
    this.items.push(measurement);
    this.placingId = measurement.id;
    this.selectedId = null;
  }

  private formatScene(sceneLength: number): string {
    const unit = this.root.workspace.displayUnit;
    return formatLength(sceneToUnit(sceneLength, this.root.calibration.metersPerSceneUnit!, unit), unit);
  }

  /** `m` with its slice cut again from its current points and settings. */
  private withOutline(m: Measurement): Measurement {
    const scene = this.root.model.scene;
    if (!m.slice || !m.a || !m.b || !scene) return m;
    const { viewDir, tilt, offset, size, start, end, flipped } = m.slice;
    const result = sliceModel(scene, { a: m.a, b: m.b, viewDir, tilt, offset, size, start, end, flipped });
    // The measured part's ends are kept where the cut put them: on the outline.
    return { ...m, slice: { ...m.slice, start: result.start, end: result.end, result } };
  }

  private update(id: string, patch: Partial<Measurement>) {
    const index = this.items.findIndex((m) => m.id === id);
    if (index < 0) return;
    let next: Measurement = { ...this.items[index], ...patch };
    // A slice's outline follows its points and settings.
    if (next.slice && next.a && next.b && ('a' in patch || 'b' in patch || 'slice' in patch)) next = this.withOutline(next);
    this.items[index] = next;
  }

  private removeWithoutHistory(id: string) {
    this.items = this.items.filter((m) => m.id !== id);
    if (this.selectedId === id) this.selectedId = null;
    if (this.placingId === id) this.placingId = null;
  }
}
