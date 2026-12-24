import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { useThree } from '@react-three/fiber';
import { useStores } from '@/hooks/useStores';
import type { Vec3 } from '@/types/geometry';
import type { DragTarget } from '@/types/workspace';
import { nearestOnLine, nearestOnOutline, pointerRay, rayOnPlane } from '@/utils/planeDrag';
import { pickModelPoint } from '@/utils/picking';
import { circleHandleDragger } from '@/utils/circleEdge';

/**
 * Returns a pointer-down handler that drags `target`: points slide across the model surface; the ends of a slice's
 * measured part slide along its cut outline; a slice's plane follows the pointer along its axis (position) or across
 * itself (size); a circle's centre and edge point stay in the circle's plane and on the model (circleHandleDragger).
 */
export function usePointDrag(target: DragTarget, position: Vec3) {
  const { model, viewer, measurements } = useStores();
  const { camera, gl } = useThree();
  /** Ends this marker's drag; set while a drag is in progress. */
  const stopDrag = useRef<(() => void) | null>(null);
  /** For a circle's handles: where they go for each pointer position. Built once per drag, from the circle at its start. */
  const circleDrag = useRef<ReturnType<typeof circleHandleDragger> | null>(null);

  // A marker can unmount mid-drag (e.g. its measurement is deleted); end its drag cleanly.
  useEffect(() => () => stopDrag.current?.(), []);

  /** Where the pointer is for this drag, or null if it is nowhere useful (e.g. off the model). */
  const resolve = (move: PointerEvent): Vec3 | null => {
    if (target.kind === 'plane') {
      const measurement = measurements.items.find((m) => m.id === target.id);
      const plane = measurement && measurements.slicePlane(measurement);
      if (!plane) return null;
      const ray = pointerRay(move.clientX, move.clientY, camera, gl.domElement);
      return target.part === 'offset'
        ? nearestOnLine(ray, plane.middle, plane.frame.normal)
        : rayOnPlane(ray, plane.frame.center, plane.frame.normal);
    }
    if (target.kind === 'cut') {
      // The ends of a slice's measured part slide along its outline, wherever the pointer is nearest to it on screen.
      const slice = measurements.items.find((m) => m.id === target.id)?.slice;
      const outline = slice?.result?.outline;
      if (!slice || !outline || outline.length < 2) return null;
      return nearestOnOutline(outline, slice[target.end], move.clientX, move.clientY, camera, gl.domElement);
    }
    if (target.kind === 'measurement') {
      const measurement = measurements.items.find((m) => m.id === target.id);
      if (measurement?.kind === 'circle') {
        if (!measurement.circle || !model.scene || !measurement.a || !measurement.b) return null;
        // Both handles (the centre moves the circle, the edge point resizes it) stay in the circle's plane and on the
        // model: free over a flat face in the plane, else along where the plane cuts the model. Set up once per drag.
        circleDrag.current ??= circleHandleDragger(
          model.scene,
          measurement.circle,
          measurement.b,
          measurement.a,
          camera,
          gl.domElement,
        );
        return circleDrag.current(move.clientX, move.clientY);
      }
    }
    if (!model.scene) return null;
    const snap = viewer.snapToEdges;
    return pickModelPoint(move.clientX, move.clientY, camera, gl.domElement, model.scene, snap);
  };

  return (event: ReactPointerEvent) => {
    event.stopPropagation();
    circleDrag.current = null;
    viewer.startDrag(target, position);

    let pendingMove: PointerEvent | null = null;
    let frame = 0;
    const applyPending = () => {
      const latest = pendingMove;
      pendingMove = null;
      if (!latest) return;
      const point = resolve(latest);
      if (point) viewer.dragTo(point);
    };
    // Pointer events can outpace the screen; resolve only the latest position once per frame.
    const onMove = (move: PointerEvent) => {
      pendingMove = move;
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        applyPending();
      });
    };
    const onEnd = () => {
      cancelAnimationFrame(frame);
      applyPending(); // keep the final position if the release beat the next frame
      stopDrag.current = null;
      circleDrag.current = null;
      viewer.endDrag();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };

    stopDrag.current = onEnd;
    // On the window, so the drag keeps following the pointer while it is over a handle (they are overlays).
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    // A cancelled pointer (interrupted touch, browser gesture) never fires pointerup —
    // without this the drag stays active and the camera controls stay disabled.
    window.addEventListener('pointercancel', onEnd);
  };
}
