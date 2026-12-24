import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { Vec3 } from '@/types/geometry';

/** A stand-in for the canvas element: only its on-screen box is used. */
export function fakeCanvas(width = 800, height = 800): HTMLElement {
  return { getBoundingClientRect: () => ({ left: 0, top: 0, width, height }) } as unknown as HTMLElement;
}

export function cameraAt(position: Vec3, target: Vec3 = [0, 0, 0], aspect = 1): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(50, aspect, 0.01, 1000);
  camera.position.set(...position);
  camera.lookAt(...target);
  camera.updateMatrixWorld(true);
  return camera;
}

/** Where `point` appears on a fakeCanvas of the given size, in pixels. */
export function toScreen(point: Vec3, camera: THREE.Camera, width = 800, height = 800): [number, number] {
  const v = new THREE.Vector3(...point).project(camera);
  return [((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height];
}

/**
 * A horizontal ring (like a basket or seat rim) of centre-line radius `radius` and tube radius `tube`, lying in the
 * plane y = 0 around the origin. Its middle is empty, as a real rim's is.
 */
export function ringScene(radius = 1, tube = 0.05): THREE.Group {
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 24, 512).rotateX(Math.PI / 2)));
  root.updateMatrixWorld(true);
  return root;
}

/** Distance from `point` to the ring's tube surface (0 when exactly on it). */
export function distanceFromRing(point: Vec3, radius = 1, tube = 0.05): number {
  const fromAxis = Math.hypot(point[0], point[2]) - radius;
  return Math.abs(Math.hypot(fromAxis, point[1]) - tube);
}

/** The point at `angle` (radians, about +Y) and distance `r` from the origin in the plane y = 0. */
export function onCircle(r: number, angle: number, y = 0): Vec3 {
  return [r * Math.cos(angle), y, r * Math.sin(angle)];
}

/**
 * One of the real scans in public/test-data, as the app shows it (turned from Z-up to Y-up), or null if the file is
 * not there. Only positions are read; the scans are plain glTF without compression.
 */
export function loadScan(name: string): THREE.Group | null {
  const path = `public/test-data/${name}/model.glb`;
  if (!existsSync(path)) return null;
  const file = readFileSync(path);
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString());
  const binary = 20 + jsonLength + 8;
  const slice = (accessor: { bufferView: number; byteOffset?: number }, bytes: number) => {
    const view = gltf.bufferViews[accessor.bufferView];
    const start = file.byteOffset + binary + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    return file.buffer.slice(start, start + bytes);
  };

  const root = new THREE.Group();
  for (const mesh of gltf.meshes) {
    for (const primitive of mesh.primitives) {
      const position = gltf.accessors[primitive.attributes.POSITION];
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(slice(position, position.count * 12)), 3));
      if (primitive.indices != null) {
        const indices = gltf.accessors[primitive.indices];
        const Type = indices.componentType === 5125 ? Uint32Array : Uint16Array;
        geometry.setIndex(new THREE.BufferAttribute(new Type(slice(indices, indices.count * Type.BYTES_PER_ELEMENT)), 1));
      }
      root.add(new THREE.Mesh(geometry));
    }
  }
  root.rotation.set(-Math.PI / 2, 0, 0);
  root.updateMatrixWorld(true);
  return root;
}
