import { makeAutoObservable, observableRef } from 'mobx';
import type { Vec3 } from '@/types/geometry';
import type { DragTarget, RenderMode, ViewTool, ZoomStyle } from '@/types/workspace';
import type { RootStore } from './RootStore';

interface ActiveDrag {
  target: DragTarget;
  start: Vec3;
  current: Vec3;
}

/** 3D viewport interaction: camera tool, snapping, hover preview and point dragging. */
export class ViewerStore {
  viewTool: ViewTool = 'rotate';
  snapToEdges = true;
  /** Textured (photo texture), shaded (plain grey, like a CAD model) or wireframe (grey with the mesh's edges on top). */
  renderMode: RenderMode = 'textured';
  /** Mouse zoom style. Every project opens with Web; CAD lasts until another project is opened. */
  zoomStyle: ZoomStyle = 'web';
  /** Incremented to ask the camera to frame the model. */
  fitRequest = 0;
  /** Where the next click would land, shown as a snap ring while placing points. */
  hoverPoint: Vec3 | null = null;
  drag: ActiveDrag | null = null;

  private readonly root: RootStore;

  constructor(root: RootStore) {
    this.root = root;
    makeAutoObservable<this, 'root'>(
      this,
      { root: false, hoverPoint: observableRef, drag: observableRef },
      { autoBind: true },
    );
  }

  get isDragging(): boolean {
    return this.drag !== null;
  }

  /** The normal pointer, also while placing points (the snap dot shows where a click lands). */
  get cursor(): 'grabbing' | 'default' {
    return this.isDragging ? 'grabbing' : 'default';
  }

  /** The snap ring is shown only while a click would place a point. */
  get snapPreview(): Vec3 | null {
    return this.snapToEdges && !this.isDragging && this.root.workspace.isPlacingPoint ? this.hoverPoint : null;
  }

  isDraggingMeasurement(id: string): boolean {
    const target = this.drag?.target;
    return !!target && target.kind !== 'calibration' && target.id === id;
  }

  setViewTool(tool: ViewTool) {
    this.viewTool = tool;
  }

  setRenderMode(mode: RenderMode) {
    this.renderMode = mode;
  }

  /** Whether wheel up zooms in. Web: yes. CAD: no, as in SolidWorks (wheel up zooms out, down zooms in). */
  get wheelUpZoomsIn(): boolean {
    return this.zoomStyle === 'web';
  }

  setZoomStyle(style: ZoomStyle) {
    this.zoomStyle = style;
  }

  /** Textured → shaded → wireframe → textured (the T key). */
  cycleRenderMode() {
    const order: RenderMode[] = ['textured', 'shaded', 'wireframe'];
    this.renderMode = order[(order.indexOf(this.renderMode) + 1) % order.length];
  }

  requestFit() {
    this.fitRequest++;
  }

  setHoverPoint(point: Vec3 | null) {
    // Picks run every frame the cursor moves; an unchanged point must not notify observers.
    const current = this.hoverPoint;
    if (point === current) return;
    if (point && current && point[0] === current[0] && point[1] === current[1] && point[2] === current[2]) return;
    this.hoverPoint = point;
  }

  startDrag(target: DragTarget, start: Vec3) {
    this.drag = { target, start, current: start };
  }

  dragTo(point: Vec3) {
    if (!this.drag) return;
    // The pointer moves every frame, but the point often stays put (e.g. at the nearest spot of a line it slides on).
    // Changing nothing must not re-render the scene and panels.
    const { current } = this.drag;
    if (point[0] === current[0] && point[1] === current[1] && point[2] === current[2]) return;
    this.drag = { ...this.drag, current: point };
    this.movePoint(this.drag.target, point);
  }

  /** Finishes a drag and makes it undoable. */
  endDrag() {
    const drag = this.drag;
    this.drag = null;
    if (!drag || drag.current === drag.start) return;
    // A slice keeps its own undo (it has to put back more than one point).
    if (this.isSliceTarget(drag.target)) return;
    this.root.history.push(() => this.movePoint(drag.target, drag.start));
  }

  /** Back to the defaults a freshly opened project starts with. */
  reset() {
    this.viewTool = 'rotate';
    this.snapToEdges = true;
    this.renderMode = 'textured';
    this.zoomStyle = 'web';
    this.hoverPoint = null;
    this.drag = null;
    this.root.selection.reset();
  }

  private isSliceTarget(target: DragTarget): boolean {
    if (target.kind === 'cut' || target.kind === 'plane') return true;
    return target.kind === 'measurement' && this.root.measurements.items.some((m) => m.id === target.id && m.slice !== null);
  }

  private movePoint(target: DragTarget, point: Vec3) {
    if (target.kind === 'calibration') this.root.calibration.moveDraftPoint(target.end, point);
    else if (target.kind === 'cut') this.root.measurements.moveCutEnd(target.id, target.end, point);
    else if (target.kind === 'plane') this.root.measurements.movePlane(target.id, target.part, point);
    else this.root.measurements.movePoint(target.id, target.end, point);
  }
}
