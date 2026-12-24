import * as THREE from 'three';
import type { Vec3 } from '@/types/geometry';
import type { Circle } from './circle';

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

/** The ray from the camera through screen position (clientX, clientY). */
export function pointerRay(clientX: number, clientY: number, camera: THREE.Camera, canvas: HTMLElement): THREE.Ray {
  const rect = canvas.getBoundingClientRect();
  ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.ray.clone();
}

/**
 * The point on the line through `origin` along `direction` that is nearest to `ray`: where the pointer is, as far
 * as that line can follow it. Null when the ray runs parallel to the line.
 */
export function nearestOnLine(ray: THREE.Ray, origin: Vec3, direction: Vec3): Vec3 | null {
  const d2 = new THREE.Vector3(...direction);
  const w = ray.origin.clone().sub(new THREE.Vector3(...origin));
  const a = ray.direction.dot(ray.direction);
  const b = ray.direction.dot(d2);
  const c = d2.dot(d2);
  const d = ray.direction.dot(w);
  const e = d2.dot(w);
  const denominator = a * c - b * b;
  if (Math.abs(denominator) < 1e-9) return null;
  const t = (a * e - b * d) / denominator;
  return [origin[0] + t * direction[0], origin[1] + t * direction[1], origin[2] + t * direction[2]];
}

/** Where `ray` meets the plane through `center` with the given `normal`; null if it never does. */
export function rayOnPlane(ray: THREE.Ray, center: Vec3, normal: Vec3): Vec3 | null {
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(...normal), new THREE.Vector3(...center));
  return ray.intersectPlane(plane, new THREE.Vector3())?.toArray() ?? null;
}

/** A pointer closer than this many pixels to the fitted circle snaps onto it. */
const CIRCLE_SNAP_PX = 14;

/**
 * Projects screen position (clientX, clientY) onto the plane through `center` with the given `normal`.
 * When `snapTo` is given, snaps to the point on that circle in the same direction from `snapTo.center`
 * if it is within CIRCLE_SNAP_PX pixels of the pointer on screen.
 */
export function pointerOnCirclePlane(
  clientX: number,
  clientY: number,
  camera: THREE.Camera,
  canvas: HTMLElement,
  center: Vec3,
  normal: Vec3,
  snapTo: Circle | null,
): Vec3 | null {
  const ray = pointerRay(clientX, clientY, camera, canvas);
  const point = rayOnPlane(ray, center, normal);
  if (!point || !snapTo) return point;

  const dx = point[0] - snapTo.center[0];
  const dy = point[1] - snapTo.center[1];
  const dz = point[2] - snapTo.center[2];
  const dist = Math.hypot(dx, dy, dz);
  if (dist === 0) return point;

  const scale = snapTo.radius / dist;
  const candidate: Vec3 = [
    snapTo.center[0] + dx * scale,
    snapTo.center[1] + dy * scale,
    snapTo.center[2] + dz * scale,
  ];
  const projected = new THREE.Vector3(...candidate).project(camera);
  if (projected.z <= -1 || projected.z >= 1) return point;
  const rect = canvas.getBoundingClientRect();
  const sx = ((projected.x + 1) / 2) * rect.width + rect.left;
  const sy = ((1 - projected.y) / 2) * rect.height + rect.top;
  return Math.hypot(clientX - sx, clientY - sy) <= CIRCLE_SNAP_PX ? candidate : point;
}

/** Outline points nearer than this many pixels to the best one on screen count as tied, so nearness in 3D decides. */
const OUTLINE_TIE_PX = 8;

/**
 * The point on a polyline (a cut outline) that is nearest the pointer on screen. Where a loop seen from the side
 * overlaps itself, several points are about equally near the pointer: the one nearest `near` in 3D wins, so a handle
 * being dragged follows the part of the outline it is on instead of jumping to the far side of the model.
 */
export function nearestOnOutline(
  points: Vec3[],
  near: Vec3,
  clientX: number,
  clientY: number,
  camera: THREE.Camera,
  canvas: HTMLElement,
): Vec3 | null {
  const rect = canvas.getBoundingClientRect();
  const screen = points.map((p) => {
    const projected = new THREE.Vector3(...p).project(camera);
    return { x: ((projected.x + 1) / 2) * rect.width + rect.left, y: ((1 - projected.y) / 2) * rect.height + rect.top, visible: projected.z > -1 && projected.z < 1 };
  });
  const candidates: { px: number; point: Vec3 }[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = screen[i];
    const b = screen[i + 1];
    if (!a.visible || !b.visible) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((clientX - a.x) * dx + (clientY - a.y) * dy) / lengthSq));
    const px = Math.hypot(clientX - (a.x + t * dx), clientY - (a.y + t * dy));
    const p = points[i];
    const q = points[i + 1];
    candidates.push({ px, point: [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]), p[2] + t * (q[2] - p[2])] });
  }
  if (candidates.length === 0) return null;
  const closest = Math.min(...candidates.map((c) => c.px));
  let best: Vec3 | null = null;
  let bestDistance = Infinity;
  for (const { px, point } of candidates) {
    if (px > closest + OUTLINE_TIE_PX) continue;
    const distance = Math.hypot(point[0] - near[0], point[1] - near[1], point[2] - near[2]);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = point;
    }
  }
  return best;
}
