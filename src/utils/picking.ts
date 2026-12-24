import * as THREE from 'three';
import type { Vec3 } from '@/types/geometry';
import type { SceneEntity, SelectionFilter } from '@/types/selection';
import { findEdge, findFace, findSnap } from './snap';

const raycaster = new THREE.Raycaster();
raycaster.firstHitOnly = true;
const ndc = new THREE.Vector2();

/**
 * The model point under screen position (clientX, clientY): snapped to a nearby vertex or
 * edge when `snap` is on, otherwise the nearest surface hit. Null when the model isn't hit.
 */
export function pickModelPoint(
  clientX: number,
  clientY: number,
  camera: THREE.Camera,
  canvas: HTMLElement,
  model: THREE.Object3D,
  snap: boolean,
): Vec3 | null {
  if (snap) return findSnap(clientX, clientY, camera, canvas, model)?.point.toArray() ?? null;

  const rect = canvas.getBoundingClientRect();
  ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObject(model, true)[0]?.point.toArray() ?? null;
}

const _normalMatrix = new THREE.Matrix3();
const _normal = new THREE.Vector3();

/** The model's surface under screen position (clientX, clientY): the point and the unit normal of the face hit. */
export function pickModelHit(
  clientX: number,
  clientY: number,
  camera: THREE.Camera,
  canvas: HTMLElement,
  model: THREE.Object3D,
): { point: Vec3; normal: Vec3 | null } | null {
  const rect = canvas.getBoundingClientRect();
  ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObject(model, true)[0];
  if (!hit) return null;
  let normal: Vec3 | null = null;
  if (hit.face) {
    _normalMatrix.getNormalMatrix(hit.object.matrixWorld);
    normal = _normal.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize().toArray();
  }
  return { point: hit.point.toArray(), normal };
}

/** The point, edge or face (per `filter`) under screen position (clientX, clientY), or null. */
export function pickEntity(
  filter: SelectionFilter,
  clientX: number,
  clientY: number,
  camera: THREE.Camera,
  canvas: HTMLElement,
  model: THREE.Object3D,
  snap: boolean,
): SceneEntity | null {
  switch (filter) {
    case 'point': {
      const point = pickModelPoint(clientX, clientY, camera, canvas, model, snap);
      return point ? { kind: 'point', point } : null;
    }
    case 'edge': {
      const points = findEdge(clientX, clientY, camera, canvas, model);
      return points ? { kind: 'edge', points } : null;
    }
    case 'face': {
      const corners = findFace(clientX, clientY, camera, canvas, model);
      return corners ? { kind: 'face', corners } : null;
    }
  }
}
