import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/types/geometry';
import { circleOutline, circleThrough } from './circle';

const deg = (d: number) => (d * Math.PI) / 180;

/** Three points on a circle of `radius` around `center`, at the given angles, turned by `rotation`. */
function pointsOn(radius: number, angles: number[], center: Vec3 = [0, 0, 0], rotation = new THREE.Quaternion()): Vec3[] {
  return angles.map((a) => {
    const p = new THREE.Vector3(radius * Math.cos(a), radius * Math.sin(a), 0).applyQuaternion(rotation);
    return [p.x + center[0], p.y + center[1], p.z + center[2]] as Vec3;
  });
}

const dist = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

describe('circleThrough: the circle a diameter measures', () => {
  it('finds the exact centre and radius of a known circle', () => {
    const circle = circleThrough(pointsOn(1, [deg(0), deg(120), deg(240)]))!;
    expect(circle).not.toBeNull();
    expect(dist(circle.center, [0, 0, 0])).toBeLessThan(1e-12);
    expect(2 * circle.radius).toBeCloseTo(2, 12);
    expect(Math.abs(circle.normal[2])).toBeCloseTo(1, 12);
  });

  it('is exact for a circle at any position and orientation in 3D', () => {
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.7, -1.2, 2.3));
    const center: Vec3 = [12.5, -3.25, 7.75];
    const circle = circleThrough(pointsOn(0.8, [deg(10), deg(100), deg(200)], center, rotation))!;
    expect(dist(circle.center, center)).toBeLessThan(1e-9);
    expect(circle.radius).toBeCloseTo(0.8, 9);
    // The normal is a unit vector square to the circle's plane.
    const expectedNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(rotation);
    expect(Math.hypot(...circle.normal)).toBeCloseTo(1, 12);
    expect(Math.abs(expectedNormal.dot(new THREE.Vector3(...circle.normal)))).toBeCloseTo(1, 9);
  });

  it.each([1e-3, 1, 1e3])('keeps its accuracy at scale %s (mm-sized to km-sized scans)', (radius) => {
    const circle = circleThrough(pointsOn(radius, [deg(5), deg(95), deg(215)], [radius * 3, radius, -radius]))!;
    expect(Math.abs(circle.radius - radius) / radius).toBeLessThan(1e-9);
  });

  it('is exact even when the three points cover only a short arc', () => {
    const circle = circleThrough(pointsOn(2, [deg(0), deg(10), deg(20)]))!;
    expect(Math.abs(circle.radius - 2) / 2).toBeLessThan(1e-9);
  });

  it('gives the same circle whatever order the points are clicked in', () => {
    const [a, b, c] = pointsOn(1.5, [deg(30), deg(150), deg(260)], [1, 2, 3]);
    const orders: Vec3[][] = [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]];
    const first = circleThrough(orders[0])!;
    for (const order of orders) {
      const circle = circleThrough(order)!;
      expect(dist(circle.center, first.center)).toBeLessThan(1e-12);
      expect(circle.radius).toBeCloseTo(first.radius, 12);
    }
  });

  it('refuses points that do not define a circle', () => {
    expect(circleThrough([[0, 0, 0], [1, 0, 0], [2, 0, 0]])).toBeNull(); // in a line
    expect(circleThrough([[0, 0, 0], [0, 0, 0], [1, 1, 0]])).toBeNull(); // two the same
    expect(circleThrough([[1, 1, 1], [1, 1, 1], [1, 1, 1]])).toBeNull(); // all the same
    expect(circleThrough([[0, 0, 0], [1, 0, 0]])).toBeNull(); // too few
    expect(circleThrough([[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0]])).toBeNull(); // too many
    // Nearly in a line (0.01° bend): the circle would be thousands of times the points' spread, so it is refused.
    expect(circleThrough([[0, 0, 0], [1, 0, 0], [2, Math.tan(deg(0.01)), 0]])).toBeNull();
  });
});

describe('circleOutline: the drawn circle', () => {
  const center: Vec3 = [1, 2, 3];
  const edge: Vec3 = [1.6, 2, 3];
  const normal: Vec3 = [0, 1, 0];

  it('is closed, starts at the edge point, and every point is on the circle in its plane', () => {
    const outline = circleOutline(center, edge, normal, 64);
    expect(outline).toHaveLength(65);
    expect(outline[0]).toEqual(edge);
    expect(outline[64]).toEqual(edge);
    for (const p of outline) {
      expect(dist(p, center)).toBeCloseTo(0.6, 12);
      expect(p[1]).toBeCloseTo(2, 12);
    }
  });

  it('draws nothing when the edge point is the centre', () => {
    expect(circleOutline(center, center, normal)).toEqual([]);
  });
});
