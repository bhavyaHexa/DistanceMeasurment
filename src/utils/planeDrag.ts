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
