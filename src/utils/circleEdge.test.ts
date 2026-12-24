import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/types/geometry';
import type { CircleFit } from '@/types/measurement';
import { cameraAt, distanceFromRing, fakeCanvas, loadScan, onCircle, ringScene, toScreen } from '@/test/scene';
import { circleThrough } from './circle';
import { circleEdgeCut, circleHandleDragger } from './circleEdge';
import { warmSnapCache } from './snap';
import { warmSliceCache } from './slice';

const deg = (d: number) => (d * Math.PI) / 180;
const angleOf = (p: Vec3) => Math.atan2(p[2], p[0]);
const angleGap = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** A diameter fitted on the outside of the ring's tube, in the plane y = 0 (where its middle is empty). */
const ringFit = (): CircleFit => ({ points: [onCircle(1.05, deg(0)), onCircle(1.05, deg(120)), onCircle(1.05, deg(240))] });

/** Drags a circle handle (centre or edge point) over `root` exactly as the app does. */
function dragger(root: THREE.Object3D, fit: CircleFit, camera: THREE.Camera) {
  const drag = circleHandleDragger(root, fit, fit.points[2], circleThrough(fit.points)!.center, camera, fakeCanvas());
  return ([x, y]: [number, number]) => drag(x, y);
}

/** Pixels between where `p` shows on screen and the pointer. */
const offPointer = (p: Vec3, pointer: [number, number], camera: THREE.Camera) => {
  const [x, y] = toScreen(p, camera);
  return Math.hypot(x - pointer[0], y - pointer[1]);
};

describe('Diameter edge point: where the circle plane cuts the mesh', () => {
  it('every cut point lies on the circle plane and on the mesh surface', () => {
    const segments = circleEdgeCut(ringScene(), ringFit())!;
    expect(segments.length).toBeGreaterThan(0);
    expect(segments.length % 6).toBe(0);
    for (let i = 0; i < segments.length; i += 3) {
      const p: Vec3 = [segments[i], segments[i + 1], segments[i + 2]];
      expect(Math.abs(p[1])).toBeLessThan(1e-6);
      expect(distanceFromRing(p)).toBeLessThan(1e-3);
    }
  });

  it('is worked out once per circle and kept', () => {
    const root = ringScene();
    const fit = ringFit();
    expect(circleEdgeCut(root, fit)).toBe(circleEdgeCut(root, fit));
    expect(circleEdgeCut(ringScene(), fit)).not.toBe(circleEdgeCut(root, fit)); // another model: cut again
  });

  it('gives nothing for three points in a line', () => {
    expect(circleEdgeCut(ringScene(), { points: [[0, 0, 0], [1, 0, 0], [2, 0, 0]] })).toBeNull();
  });
});

describe('Diameter handles: always in the circle plane and on the mesh, following the pointer', () => {
  const root = ringScene();
  const camera = cameraAt([0, 3, 1.5]);

  it('pointer on the rim: the handle goes onto the rim, in the circle plane', () => {
    const drag = dragger(root, ringFit(), camera);
    const p = drag(toScreen(onCircle(1.05, deg(30), 0.01), camera))!;
    expect(Math.abs(p[1])).toBeLessThan(1e-6);
    expect(distanceFromRing(p)).toBeLessThan(1e-3);
    expect(angleGap(angleOf(p), deg(30))).toBeLessThan(deg(1));
  });

  it('follows the pointer along the rim without trailing behind it', () => {
    const drag = dragger(root, ringFit(), camera);
    for (let a = 0; a <= 180; a += 1) {
      const p = drag(toScreen(onCircle(1.05, deg(a), 0.01), camera))!;
      expect(distanceFromRing(p), `at ${a}°`).toBeLessThan(1e-3);
      expect(angleGap(angleOf(p), deg(a)), `at ${a}°`).toBeLessThan(deg(1));
    }
  });

  it.each([
    ['just beside the rim', 1.07],
    ['in the air outside the model', 1.6],
    ['in the empty middle of the ring', 0.4],
    ['far off the model', 3],
  ])('pointer %s: the handle goes to the nearest point of the rim, never into empty space', (_, r) => {
    const drag = dragger(root, ringFit(), camera);
    const p = drag(toScreen(onCircle(r, deg(45)), camera))!;
    expect(p).not.toBeNull();
    expect(Math.abs(p[1])).toBeLessThan(1e-6); // in the plane
    expect(distanceFromRing(p)).toBeLessThan(1e-3); // on the mesh
    expect(angleGap(angleOf(p), deg(45))).toBeLessThan(deg(3));
  });

  it('never freezes: wherever the pointer goes, the handle moves with it, always on the mesh', () => {
    const drag = dragger(root, ringFit(), camera);
    // The pointer wanders well inside and outside the rim while going round. (Seen at a slant, the rim point nearest
    // the pointer on screen can sit a few degrees from the pointer's own direction, hence the 10° allowance.)
    let previous: Vec3 | null = null;
    for (let a = 0; a <= 360; a += 5) {
      const r = 1 + 0.5 * Math.sin(deg(a) * 3);
      const p = drag(toScreen(onCircle(r, deg(a)), camera))!;
      expect(Math.abs(p[1]), `at ${a}°`).toBeLessThan(1e-6);
      expect(distanceFromRing(p), `at ${a}°`).toBeLessThan(1e-3);
      expect(angleGap(angleOf(p), deg(a)), `at ${a}°`).toBeLessThan(deg(10));
      if (previous) expect(p, `moved at ${a}°`).not.toEqual(previous);
      previous = p;
    }
  });

  it('where the near and far side overlap on screen, the handle stays on the side the pointer is on', () => {
    // Seen almost edge-on, the front and back of the ring cover each other.
    const side = cameraAt([0, 0.3, 5]);
    const drag = dragger(root, ringFit(), side);
    const front = drag(toScreen(onCircle(1, deg(90), 0.05), side))!;
    expect(distanceFromRing(front)).toBeLessThan(1e-3);
    expect(front[2]).toBeGreaterThan(0.9); // the front (+z), not the back
  });

  it('circle facing the camera behind other surfaces (inside a woven chair): the handle still follows its rim', () => {
    // A sheet in front of the ring, as the front strands of a chair are in front of a diameter through its middle.
    const covered = ringScene();
    const front = new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2));
    front.position.y = 0.5;
    covered.add(front);
    covered.updateMatrixWorld(true);
    const top = cameraAt([0, 3, 0.01]);
    const drag = dragger(covered, ringFit(), top);
    for (let a = 0; a <= 180; a += 15) {
      const p = drag(toScreen(onCircle(1.05, deg(a)), top))!;
      expect(distanceFromRing(p), `at ${a}°`).toBeLessThan(1e-3);
      expect(angleGap(angleOf(p), deg(a)), `at ${a}°`).toBeLessThan(deg(1));
    }
  });
});

/**
 * A scanned flat table top, 1.2 m square at height 0.75, as a fine mesh whose height wobbles by up to ±1.5 mm (scan
 * noise). Same noise every run.
 */
function tableTop(): THREE.Group {
  const geometry = new THREE.PlaneGeometry(1.2, 1.2, 96, 96).rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < position.count; i++) position.setY(i, 0.75 + (random() - 0.5) * 0.003);
  geometry.computeVertexNormals();
  const root = new THREE.Group();
  root.add(new THREE.Mesh(geometry));
  root.updateMatrixWorld(true);
  return root;
}

describe('Diameter handles on a flat scanned face (a table top): free over the face, in the plane, on the mesh', () => {
  const root = tableTop();
  warmSnapCache(root);
  // A 80 cm circle drawn on the top: three clicks, each landing on the noisy surface at a slightly different height.
  const fit: CircleFit = {
    points: [
      [0.4, 0.7512, 0],
      [-0.2, 0.7489, 0.3464],
      [-0.2, 0.7507, -0.3464],
    ],
  };
  const circle = circleThrough(fit.points)!;
  const offPlane = (p: Vec3) =>
    Math.abs((p[0] - circle.center[0]) * circle.normal[0] + (p[1] - circle.center[1]) * circle.normal[1] + (p[2] - circle.center[2]) * circle.normal[2]);
  const camera = cameraAt([0.3, 1.9, 1.2], [0, 0.75, 0]);

  it('anywhere over the top, the handle is right under the pointer, exactly in the plane and on the surface', () => {
    const drag = dragger(root, fit, camera);
    for (let x = -0.55; x <= 0.55; x += 0.05) {
      for (let z = -0.55; z <= 0.55; z += 0.05) {
        const pointer = toScreen([x, 0.75, z], camera);
        const p = drag(pointer)!;
        const at = `at (${x.toFixed(2)}, ${z.toFixed(2)})`;
        expect(p, at).not.toBeNull();
        // Not stuck on a path: under the pointer (moving it onto the plane, within the scan noise, shifts it a pixel or two).
        expect(offPointer(p, pointer, camera), at).toBeLessThan(3);
        expect(offPlane(p), at).toBeLessThan(1e-9); // in the circle's plane
        expect(Math.abs(p[1] - 0.75), at).toBeLessThan(0.005); // on the surface, within its scan noise
      }
    }
  });

  it('a long wandering drag over the top never freezes or lags: every move follows the pointer', () => {
    const drag = dragger(root, fit, camera);
    let previous: Vec3 | null = null;
    for (let i = 0; i < 400; i++) {
      const t = i / 400;
      const pointer = toScreen([0.5 * Math.sin(t * 13), 0.75, 0.5 * Math.cos(t * 7)], camera);
      const p = drag(pointer)!;
      expect(offPointer(p, pointer, camera), `move ${i}`).toBeLessThan(3);
      if (previous) expect(p, `moved on move ${i}`).not.toEqual(previous);
      previous = p;
    }
  });

  it.each([
    ['beside the table', [0.9, 0.75, 0.1]],
    ['far off the table', [3, 0.75, -2]],
  ] as const)('pointer %s, in the air: the handle stays on the table, in the plane, never in empty space', (_, air) => {
    const drag = dragger(root, fit, camera);
    const p = drag(toScreen([...air] as Vec3, camera))!;
    expect(p).not.toBeNull();
    expect(offPlane(p)).toBeLessThan(1e-6);
    expect(Math.abs(p[0])).toBeLessThanOrEqual(0.6 + 1e-6);
    expect(Math.abs(p[2])).toBeLessThanOrEqual(0.6 + 1e-6);
  });

  it('takes well under a millisecond per move', () => {
    const drag = dragger(root, fit, camera);
    const start = performance.now();
    for (let i = 0; i < 500; i++) drag(toScreen([0.5 * Math.sin(i), 0.75, 0.5 * Math.cos(i * 1.3)], camera));
    expect((performance.now() - start) / 500).toBeLessThan(1);
  });

});

describe.each(['egg-shaped-chair', 'circular-seating'])('Diameter edge drag speed on the %s scan', (name) => {
  const root = loadScan(name);

  it.skipIf(!root)('starts within 250 ms, follows each pointer move within 4 ms, and stays on the scan', () => {
    // Both done when the model loads in the app: raycast acceleration, and the model's triangles in world space.
    warmSnapCache(root!);
    warmSliceCache(root!);
    const box = new THREE.Box3().setFromObject(root!);
    const centre = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    // A vertical circle through the middle of the scan, facing the camera, as in a typical diameter.
    const fit: CircleFit = {
      points: [
        [centre.x - size.x / 4, centre.y, centre.z],
        [centre.x, centre.y + size.y / 4, centre.z],
        [centre.x + size.x / 4, centre.y, centre.z],
      ],
    };
    const camera = cameraAt([centre.x, centre.y, centre.z + size.length()], centre.toArray() as Vec3);

    let start = performance.now();
    circleEdgeCut(root!, fit); // in the app, done when the circle is selected
    const drag = dragger(root!, fit, camera);
    const startup = performance.now() - start;

    // The pointer moved along the line where the circle's plane cuts the scan, 4 px off it: the handle must follow.
    const segments = circleEdgeCut(root!, fit)!;
    const moves = 300;
    const step = Math.max(1, Math.floor(segments.length / 6 / moves));
    let tried = 0;
    let found = 0;
    start = performance.now();
    for (let s = 0; s < segments.length / 6 && tried < moves; s += step, tried++) {
      const [x, y] = toScreen([segments[s * 6], segments[s * 6 + 1], segments[s * 6 + 2]], camera);
      const p = drag([x + 4, y]);
      if (!p) continue;
      expect(Math.abs(p[2] - centre.z)).toBeLessThan(1e-4); // on the circle plane
      // On the scan's cut, by the pointer: 4 px off it, plus up to 6 px when choosing the surface the pointer is on.
      if (offPointer(p, [x + 4, y], camera) <= 10.01) found++;
    }
    const perMove = (performance.now() - start) / tried;
    console.log(`${name}: drag start ${startup.toFixed(0)} ms, ${perMove.toFixed(2)} ms per move, on the scan next to the pointer on ${found}/${tried}`);
    expect(startup).toBeLessThan(250);
    expect(perMove).toBeLessThan(4);
    expect(found / tried).toBeGreaterThanOrEqual(0.98);
  });
});
