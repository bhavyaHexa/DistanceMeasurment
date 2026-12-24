import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { useThree } from '@react-three/fiber';
import { useStores } from '@/hooks/useStores';
import type { Vec3 } from '@/types/geometry';
import type { DragTarget } from '@/types/workspace';
import { nearestOnLine, nearestOnOutline, pointerOnCirclePlane, pointerRay, rayOnPlane } from '@/utils/planeDrag';
import { pickModelPoint } from '@/utils/picking';

/**
 * Returns a pointer-down handler that drags `target`: points slide across the model surface; the ends of a slice's
 * measured part slide along its cut outline; a slice's plane follows the pointer along its axis (position) or across
 * itself (size).
 */
export function usePointDrag(target: DragTarget, position: Vec3) {
  const { model, viewer, measurements } = useStores();
  const { camera, gl } = useThree();
  /** Ends this marker's drag; set while a drag is in progress. */
  const stopDrag = useRef<(() => void) | null>(null);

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
        const circle = measurements.circleOf(measurement);
        if (!circle) return null;
        // Only the edge point is draggable. It keeps to the circle's plane and locks onto the clicked circle when near.
        const snapTo = viewer.snapToEdges ? circle : null;
        return pointerOnCirclePlane(
          move.clientX,
          move.clientY,
          camera,
          gl.domElement,
          circle.center,
          circle.normal,
          snapTo,
        );
      }
    }
    if (!model.scene) return null;
    const snap = viewer.snapToEdges;
    return pickModelPoint(move.clientX, move.clientY, camera, gl.domElement, model.scene, snap);
  };

  return (event: ReactPointerEvent) => {
    event.stopPropagation();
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
