import type { Vec3 } from '@/types/geometry';

export interface Circle {
  center: Vec3;
  radius: number;
  /** Unit normal of the circle's plane. */
  normal: Vec3;
}

/** Threshold for the scale-independent collinearity/coincidence test on the 3 defining points. */
const COLLINEAR_THRESHOLD = 1e-3;

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Circumcircle of exactly 3 points in 3D, with a unit normal.
 * Returns null if there are not 3 points, or if they coincide or are (nearly) collinear.
 */
export function circleThrough(points: Vec3[]): Circle | null {
  if (points.length !== 3) return null;
  const [p0, p1, p2] = points;
  const u = sub(p1, p0);
  const v = sub(p2, p0);
  const w = sub(p2, p1);

  const uLenSq = dot(u, u);
  const vLenSq = dot(v, v);
  const wLenSq = dot(w, w);
  const maxSideSq = Math.max(uLenSq, vLenSq, wLenSq);
  const uLen = Math.sqrt(uLenSq);
  const vLen = Math.sqrt(vLenSq);

  const c = cross(u, v);
  const crossLenSq = dot(c, c);
  const crossLen = Math.sqrt(crossLenSq);

  if (
    crossLen === 0 ||
    crossLen <= COLLINEAR_THRESHOLD * uLen * vLen ||
    crossLen <= COLLINEAR_THRESHOLD * maxSideSq
  ) {
    return null;
  }

  const term: Vec3 = [
    uLenSq * v[0] - vLenSq * u[0],
    uLenSq * v[1] - vLenSq * u[1],
    uLenSq * v[2] - vLenSq * u[2],
  ];
  const offset = cross(term, c);
  const denom = 2 * crossLenSq;
  const center: Vec3 = [
    p0[0] + offset[0] / denom,
    p0[1] + offset[1] / denom,
    p0[2] + offset[2] / denom,
  ];
  const radius = Math.hypot(offset[0] / denom, offset[1] / denom, offset[2] / denom);
  const normal: Vec3 = [c[0] / crossLen, c[1] / crossLen, c[2] / crossLen];

  return { center, radius, normal };
}

/**
 * Closed polyline (first point repeated at the end) tracing the circle in the plane through `center`
 * with `normal`, starting at `edge`. Returns an empty array when `center` and `edge` coincide.
 */
export function circleOutline(center: Vec3, edge: Vec3, normal: Vec3, segments = 96): Vec3[] {
  const r = sub(edge, center);
  const radius = Math.hypot(r[0], r[1], r[2]);
  const nLen = Math.hypot(normal[0], normal[1], normal[2]);
  if (radius === 0 || nLen === 0 || segments < 3) return [];

  const n: Vec3 = [normal[0] / nLen, normal[1] / nLen, normal[2] / nLen];
  const tangent = cross(n, r);

  const start: Vec3 = [edge[0], edge[1], edge[2]];
  const points: Vec3[] = [start];
  for (let i = 1; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    points.push([
      center[0] + cos * r[0] + sin * tangent[0],
      center[1] + cos * r[1] + sin * tangent[1],
      center[2] + cos * r[2] + sin * tangent[2],
    ]);
  }
  points.push(start);
  return points;
}
