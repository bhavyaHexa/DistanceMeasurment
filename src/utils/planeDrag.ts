import * as THREE from 'three';
import type { Vec3 } from '@/types/geometry';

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

/**
 * Segment points this many pixels or less farther from the pointer than the nearest one count as tied on screen
 * (e.g. the near and far side of the model seen edge-on); the one nearest the surface under the pointer wins.
 */
const SURFACE_TIE_PX = 6;

/**
 * Follows the pointer along fixed segments on the model's surface (see `planeCut`), so a handle dragged with it never
 * leaves the mesh. Screen positions are worked out once: the camera cannot move during a drag.
 *
 * For a pointer position it returns the segment point nearest the pointer on screen, however far the pointer is from
 * the line: the handle slides along the line as close to the pointer as it can, so it never freezes, and it is never
 * in empty space. Null only when no segment is on screen.
 * Where several are about as near (within SURFACE_TIE_PX), the one nearest `surfaceHit` (where the pointer meets the
 * visible surface) wins, so the handle stays on the side the user is pointing at. Nothing depends on where the handle
 * was, so it moves with the pointer instead of trailing behind it.
 */
export function surfaceFollower(segments: number[], camera: THREE.Camera, canvas: HTMLElement) {
  const rect = canvas.getBoundingClientRect();
  const count = segments.length / 3;
  const screen = new Float32Array(count * 2);
  const visible = new Uint8Array(count);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.set(segments[i * 3], segments[i * 3 + 1], segments[i * 3 + 2]).project(camera);
    screen[i * 2] = ((v.x + 1) / 2) * rect.width + rect.left;
    screen[i * 2 + 1] = ((1 - v.y) / 2) * rect.height + rect.top;
    visible[i] = v.z > -1 && v.z < 1 ? 1 : 0;
  }
  // Per segment, for the latest pointer: how far it is on screen and where along it (t) the nearest point is.
  const segmentCount = count / 2;
  const pixels = new Float32Array(segmentCount);
  const along = new Float32Array(segmentCount);

  return (clientX: number, clientY: number, surfaceHit: Vec3 | null): Vec3 | null => {
    let nearest = Infinity;
    for (let s = 0; s < segmentCount; s++) {
      const i = s * 2;
      pixels[s] = Infinity;
      if (!visible[i] || !visible[i + 1]) continue;
      const ax = screen[i * 2];
      const ay = screen[i * 2 + 1];
      const dx = screen[i * 2 + 2] - ax;
      const dy = screen[i * 2 + 3] - ay;
      const lengthSq = dx * dx + dy * dy;
      const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((clientX - ax) * dx + (clientY - ay) * dy) / lengthSq));
      const px = Math.hypot(clientX - (ax + t * dx), clientY - (ay + t * dy));
      pixels[s] = px;
      along[s] = t;
      if (px < nearest) nearest = px;
    }
    if (nearest === Infinity) return null;

    let best: Vec3 | null = null;
    let bestScore = Infinity;
    const limit = nearest + SURFACE_TIE_PX;
    for (let s = 0; s < segmentCount; s++) {
      if (pixels[s] > limit) continue;
      const p = s * 6;
      const t = along[s];
      const x = segments[p] + t * (segments[p + 3] - segments[p]);
      const y = segments[p + 1] + t * (segments[p + 4] - segments[p + 1]);
      const z = segments[p + 2] + t * (segments[p + 5] - segments[p + 2]);
      const score = surfaceHit ? Math.hypot(x - surfaceHit[0], y - surfaceHit[1], z - surfaceHit[2]) : pixels[s];
      if (score < bestScore) {
        bestScore = score;
        best = [x, y, z];
      }
    }
    return best;
  };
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
