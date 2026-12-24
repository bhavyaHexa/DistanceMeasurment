import type * as THREE from 'three';
import type { Vec3 } from '@/types/geometry';
import type { CircleFit } from '@/types/measurement';
import { circleThrough, type Circle } from './circle';
import { pickModelHit } from './picking';
import { surfaceFollower } from './planeDrag';
import { planeCut } from './slice';

/**
 * How far a surface point may be from a circle's plane and still count as in it, as a share of the circle's radius.
 * A scanned flat face (a table top) is never exactly flat: its scan noise and the slight tilt from three clicked
 * points put it a little above and below the plane. Within this band the face counts as in the plane, so handles
 * slide freely over it instead of being held to the scattered line where the exact plane cuts the noise.
 */
export const IN_PLANE_TOLERANCE = 0.02;

/**
 * How closely a face must face the same way as the circle's plane to count as lying in it: the cosine of the largest
 * angle between them (60°). Allows for the rough triangles of a scanned flat face, but not the side of a rim, where
 * the surface crosses the plane steeply and moving the hit onto the plane would take it off the surface.
 */
export const IN_PLANE_FACING = 0.5;

/**
 * The surface point `hit` (with the normal of its face) if that surface lies in the circle's plane: within
 * `tolerance` scene units of it and facing the same way. It is then moved onto the plane exactly (a move within the
 * scan's noise). Otherwise null.
 */
export function onCirclePlane(hit: { point: Vec3; normal: Vec3 | null } | null, circle: Circle, tolerance: number): Vec3 | null {
  if (!hit?.normal) return null;
  const [nx, ny, nz] = circle.normal;
  const facing = Math.abs(hit.normal[0] * nx + hit.normal[1] * ny + hit.normal[2] * nz);
  if (facing < IN_PLANE_FACING) return null;
  const p = hit.point;
  const off = (p[0] - circle.center[0]) * nx + (p[1] - circle.center[1]) * ny + (p[2] - circle.center[2]) * nz;
  if (Math.abs(off) > tolerance) return null;
  return [p[0] - off * nx, p[1] - off * ny, p[2] - off * nz];
}

/**
 * Where a circle's handle (its centre or its edge point) goes for a pointer at (x, y), over the whole of one drag.
 * Both conditions always hold: the point is in the circle's plane, and on the model.
 * - Pointer over a face of the model that lies in the plane (a flat face such as a table top): the point under the
 *   pointer, so the handle moves freely over that face.
 * - Anywhere else (in the air, or over a part of the model that leaves the plane): the nearest point where the plane
 *   cuts the model, so the handle keeps following the pointer along the model's edge and never goes into empty space.
 * The plane is the one the circle has when the drag starts (a centre drag only slides the circle within it), and
 * `edge` and `centre` give its size, which sets how far from the plane a face may be and still count as in it.
 * Gives null if there is nowhere to go (no circle, or the plane misses the model).
 */
export function circleHandleDragger(
  root: THREE.Object3D,
  fit: CircleFit,
  edge: Vec3,
  centre: Vec3,
  camera: THREE.Camera,
  canvas: HTMLElement,
) {
  const circle = circleThrough(fit.points);
  const tolerance = IN_PLANE_TOLERANCE * Math.hypot(edge[0] - centre[0], edge[1] - centre[1], edge[2] - centre[2]);
  let follow: ReturnType<typeof surfaceFollower> | null | undefined;
  return (x: number, y: number): Vec3 | null => {
    if (!circle) return null;
    const hit = pickModelHit(x, y, camera, canvas, root);
    const free = onCirclePlane(hit, circle, tolerance);
    if (free) return free;
    // Built only when first needed; the cut itself was usually found when the circle was selected.
    if (follow === undefined) {
      const cut = circleEdgeCut(root, fit);
      follow = cut && cut.length > 0 ? surfaceFollower(cut, camera, canvas) : null;
    }
    return follow ? follow(x, y, hit?.point ?? null) : null;
  };
}

const cuts = new WeakMap<CircleFit, { root: THREE.Object3D; segments: number[] }>();

/**
 * Where a circle's plane cuts the model: a line on both the circle's plane and the mesh, which a handle follows when
 * the pointer is not over a face lying in the plane. Null when the fit gives no circle.
 *
 * Cutting walks every triangle (tens of milliseconds on a scan), so the result is kept per fit: the plane only
 * changes when the three fit points do, and those are replaced, not changed in place.
 */
export function circleEdgeCut(root: THREE.Object3D, fit: CircleFit): number[] | null {
  const cached = cuts.get(fit);
  if (cached && cached.root === root) return cached.segments;
  const circle = circleThrough(fit.points);
  if (!circle) return null;
  const segments = planeCut(root, circle.normal, circle.center);
  cuts.set(fit, { root, segments });
  return segments;
}
