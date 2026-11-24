import * as THREE from 'three';
import type { Vec3 } from '@/types/geometry';
import type { PlaneSize, SliceCut, SliceResult } from '@/types/measurement';
import { polylineLength } from './entityMetrics';

/** The cut outline is smoothed in rounds (each a shrink-free smoothing pair) until its length stops changing... */
const SMOOTH_ROUND_BATCH = 5;
const SMOOTH_MAX_ROUNDS = 200;
/** ...which it has done once a batch changes the length by less than this fraction. */
const SMOOTH_SETTLED = 5e-4;
/** A gap in the cut up to this many typical pieces long (a crack in the scan) is bridged. */
const GAP_PIECES = 12;
/**
 * Smoothing strengths: pull toward the neighbours, then push back out by the same amount. That kills the
 * scan's noise (the fast wiggles) but leaves a smooth outline almost exactly as long as it was, and it can never
 * make one grow (an unequal pair, as Taubin smoothing uses, does).
 */
const SMOOTH_PULL = 0.5;
const SMOOTH_PUSH = -0.5;
/**
 * The start and end of the measured part are snapped to the nearest cut outline. They may be as far from it as they
 * are from the plane (the plane may just have moved), plus this fraction of the model's size; any farther and
 * they are taken to be on different parts of the model.
 */
const SNAP_SLACK = 0.02;
/** The outline is drawn and saved with at most this many points. Its length is measured before this. */
const MAX_DRAWN_POINTS = 600;
/** Points on the cut closer than this fraction of the model's size are the same point when joining pieces. */
const JOIN_TOLERANCE = 1e-6;

interface WorldMesh {
  /** Vertex positions in world space. */
  positions: Float32Array;
  /** Triangle corners, or null when the mesh is not indexed. */
  index: ArrayLike<number> | null;
  corners: number;
}

interface WorldModel {
  meshes: WorldMesh[];
  /** Diagonal of the model's bounding box. */
  size: number;
}

const models = new WeakMap<THREE.Object3D, WorldModel | null>();

/**
 * The model's triangles in world space, built once and kept: the scene is static after loading.
 * (A scan can take a moment, so `warmSliceCache` does this when idle.)
 */
function worldModel(root: THREE.Object3D): WorldModel | null {
  if (models.has(root)) return models.get(root) ?? null;

  root.updateWorldMatrix(true, true);
  const meshes: WorldMesh[] = [];
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  root.traverseVisible((object) => {
    const mesh = object as THREE.Mesh;
    const source = mesh.isMesh ? mesh.geometry.getAttribute('position') : undefined;
    if (!source) return;
    const positions = new Float32Array(source.count * 3);
    for (let i = 0; i < source.count; i++) {
      v.fromBufferAttribute(source, i).applyMatrix4(mesh.matrixWorld);
      positions[i * 3] = v.x;
      positions[i * 3 + 1] = v.y;
      positions[i * 3 + 2] = v.z;
      box.expandByPoint(v);
    }
    const index = mesh.geometry.getIndex();
    meshes.push({ positions, index: index ? index.array : null, corners: index ? index.count : source.count });
  });

  const size = meshes.length > 0 ? box.min.distanceTo(box.max) : 0;
  const model = size > 0 ? { meshes, size } : null;
  models.set(root, model);
  return model;
}

export function warmSliceCache(root: THREE.Object3D) {
  worldModel(root);
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 | null => {
  const length = Math.hypot(...a);
  return length > 1e-12 ? [a[0] / length, a[1] / length, a[2] / length] : null;
};

/**
 * The normal of the cutting plane through A and B that contains the viewing direction, turned by `tiltDegrees`
 * around the line A-B. Null if A-B points along the view, which leaves the plane undefined.
 */
export function planeNormal(a: Vec3, b: Vec3, viewDir: Vec3, tiltDegrees: number): Vec3 | null {
  const along = unit(sub(b, a));
  if (!along) return null;
  const base = unit(cross(along, viewDir));
  if (!base) return null;
  const turn = cross(along, base);
  const angle = (tiltDegrees * Math.PI) / 180;
  return [
    base[0] * Math.cos(angle) + turn[0] * Math.sin(angle),
    base[1] * Math.cos(angle) + turn[1] * Math.sin(angle),
    base[2] * Math.cos(angle) + turn[2] * Math.sin(angle),
  ];
}

/** The cutting plane's position and axes: `u` runs along the line A-B, `v` across it, both in the plane. */
export interface PlaneFrame {
  normal: Vec3;
  center: Vec3;
  u: Vec3;
  v: Vec3;
}

/**
 * The cutting plane for points A and B, the viewing direction, a tilt (degrees) and an offset along its normal.
 * Its centre is the middle of A-B, moved by `offset`. Null if A-B points along the view.
 */
export function planeFrame(a: Vec3, b: Vec3, viewDir: Vec3, tilt: number, offset: number): PlaneFrame | null {
  const normal = planeNormal(a, b, viewDir, tilt);
  const u = unit(sub(b, a));
  if (!normal || !u) return null;
  const v = cross(normal, u);
  const middle: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const center: Vec3 = [middle[0] + offset * normal[0], middle[1] + offset * normal[1], middle[2] + offset * normal[2]];
  return { normal, center, u, v };
}

/**
 * Where the plane `normal . p = offset` crosses the model's triangles: one straight piece per triangle it
 * passes through, as flat [x1, y1, z1, x2, y2, z2, ...]. A vertex on the plane counts as on its positive side,
 * which keeps the cut free of gaps. Each crossing is computed from its edge's two ends in a fixed order, so the
 * triangles on either side of an edge produce exactly the same point and the pieces join up.
 */
function cutTriangles(model: WorldModel, normal: Vec3, offset: number): number[] {
  const [nx, ny, nz] = normal;
  const pieces: number[] = [];
  const s = [0, 0, 0];
  const corner = [0, 0, 0];

  const crossing = (p: Float32Array, i: number, si: number, j: number, sj: number) => {
    // Order the ends by position, so both triangles on an edge compute the same thing.
    let a = i;
    let b = j;
    let sa = si;
    let sb = sj;
    const swap =
      p[a * 3] !== p[b * 3] ? p[a * 3] > p[b * 3] : p[a * 3 + 1] !== p[b * 3 + 1] ? p[a * 3 + 1] > p[b * 3 + 1] : p[a * 3 + 2] > p[b * 3 + 2];
    if (swap) {
      a = j;
      b = i;
      sa = sj;
      sb = si;
    }
    const t = sa / (sa - sb);
    pieces.push(
      p[a * 3] + t * (p[b * 3] - p[a * 3]),
      p[a * 3 + 1] + t * (p[b * 3 + 1] - p[a * 3 + 1]),
      p[a * 3 + 2] + t * (p[b * 3 + 2] - p[a * 3 + 2]),
    );
  };

  for (const { positions: p, index, corners } of model.meshes) {
    for (let t = 0; t + 2 < corners; t += 3) {
      corner[0] = index ? index[t] : t;
      corner[1] = index ? index[t + 1] : t + 1;
      corner[2] = index ? index[t + 2] : t + 2;
      let positive = 0;
      for (let k = 0; k < 3; k++) {
        const o = corner[k] * 3;
        s[k] = nx * p[o] + ny * p[o + 1] + nz * p[o + 2] - offset;
        if (s[k] >= 0) positive++;
      }
      if (positive === 0 || positive === 3) continue;

      // The vertex alone on its side of the plane; the two edges leaving it are the ones that cross.
      const alone = positive === 1 ? (s[0] >= 0 ? 0 : s[1] >= 0 ? 1 : 2) : s[0] < 0 ? 0 : s[1] < 0 ? 1 : 2;
      const next = (alone + 1) % 3;
      const last = (alone + 2) % 3;
      crossing(p, corner[alone], s[alone], corner[next], s[next]);
      crossing(p, corner[alone], s[alone], corner[last], s[last]);
    }
  }
  return pieces;
}

interface Outline {
  /** Points in order along the outline. A closed outline does not repeat its first point at the end. */
  points: Vec3[];
  closed: boolean;
  /** Made by bridging a gap in the cut with a straight line. */
  bridged?: boolean;
}

/** Joins the cut's straight pieces end to end into outlines (open ones end where the scan has a hole). */
function joinPieces(pieces: number[], size: number): Outline[] {
  const cell = size * JOIN_TOLERANCE;
  const nodeOf = new Map<string, number>();
  const nodes: Vec3[] = [];
  const touching: number[][] = [];
  const ends: [number, number][] = [];

  const node = (o: number) => {
    const key = `${Math.round(pieces[o] / cell)},${Math.round(pieces[o + 1] / cell)},${Math.round(pieces[o + 2] / cell)}`;
    let id = nodeOf.get(key);
    if (id === undefined) {
      id = nodes.length;
      nodeOf.set(key, id);
      nodes.push([pieces[o], pieces[o + 1], pieces[o + 2]]);
      touching.push([]);
    }
    return id;
  };

  for (let o = 0; o + 5 < pieces.length; o += 6) {
    const u = node(o);
    const w = node(o + 3);
    if (u === w) continue;
    touching[u].push(ends.length);
    touching[w].push(ends.length);
    ends.push([u, w]);
  }

  const used = new Uint8Array(ends.length);
  const otherEnd = (edge: number, from: number) => (ends[edge][0] === from ? ends[edge][1] : ends[edge][0]);

  /** Walks from `from` along unused pieces as far as they go, returning the nodes passed (not including `from`). */
  const walk = (from: number): number[] => {
    const path: number[] = [];
    let at = from;
    for (;;) {
      const edge = touching[at].find((e) => !used[e]);
      if (edge === undefined) return path;
      used[edge] = 1;
      at = otherEnd(edge, at);
      path.push(at);
    }
  };

  const outlines: Outline[] = [];
  const emit = (ids: number[], closed: boolean) => {
    if (ids.length >= 2) outlines.push({ points: ids.map((id) => nodes[id]), closed });
  };

  // Open outlines first: start from the nodes where only one piece ends.
  for (let id = 0; id < nodes.length; id++) {
    if (touching[id].length === 1 && !used[touching[id][0]]) emit([id, ...walk(id)], false);
  }
  // What is left are closed loops.
  for (let id = 0; id < nodes.length; id++) {
    if (touching[id].some((e) => !used[e])) {
      const path = walk(id);
      // A loop comes back to where it started; that repeated node is dropped.
      const closed = path.length > 2 && path[path.length - 1] === id;
      emit(closed ? [id, ...path.slice(0, -1)] : [id, ...path], closed);
    }
  }
  return outlines;
}

/** Median length of the cut's straight pieces: roughly how big the triangles are where it passes. */
function typicalPiece(pieces: number[], size: number): number {
  const lengths: number[] = [];
  for (let o = 0; o + 5 < pieces.length; o += 6) {
    const length = Math.hypot(pieces[o] - pieces[o + 3], pieces[o + 1] - pieces[o + 4], pieces[o + 2] - pieces[o + 5]);
    // A plane through a vertex leaves pieces of no length; they say nothing about the triangle size.
    if (length > size * JOIN_TOLERANCE * 2) lengths.push(length);
  }
  lengths.sort((x, y) => x - y);
  return lengths[Math.floor(lengths.length / 2)] ?? 0;
}

/** One smoothing step: every point moves `amount` of the way toward the middle of its two neighbours. */
function relax(points: Vec3[], closed: boolean, amount: number): Vec3[] {
  const n = points.length;
  return points.map((p, i) => {
    if (!closed && (i === 0 || i === n - 1)) return p;
    const before = points[(i + n - 1) % n];
    const after = points[(i + 1) % n];
    return [
      p[0] + amount * ((before[0] + after[0]) / 2 - p[0]),
      p[1] + amount * ((before[1] + after[1]) / 2 - p[1]),
      p[2] + amount * ((before[2] + after[2]) / 2 - p[2]),
    ];
  });
}

/** The parts of `outline` that lie inside the rectangle `size` around the plane's centre. */
function clipOutline(outline: Outline, frame: PlaneFrame, size: PlaneSize): Outline[] {
  const { points, closed } = outline;
  const inside = points.map((p) => {
    const d = sub(p, frame.center);
    return Math.abs(dot(d, frame.u)) <= size.width / 2 && Math.abs(dot(d, frame.v)) <= size.height / 2;
  });
  if (inside.every(Boolean)) return [outline];
  if (!inside.some(Boolean)) return [];

  const n = points.length;
  // Start where a run of inside points begins, so no run is split by where the list happens to start.
  let first = 0;
  if (closed) {
    first = inside.findIndex((now, i) => now && !inside[(i + n - 1) % n]);
  }
  const runs: Vec3[][] = [];
  let run: Vec3[] = [];
  for (let k = 0; k < n; k++) {
    const i = (first + k) % n;
    if (inside[i]) {
      run.push(points[i]);
    } else if (run.length > 0) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length > 0) runs.push(run);
  return runs.filter((r) => r.length >= 2).map((r) => ({ points: r, closed: false, bridged: outline.bridged }));
}

function outlineLength(outline: Outline): number {
  const { points, closed } = outline;
  let total = polylineLength(points);
  if (closed && points.length > 1) total += Math.hypot(...sub(points[0], points[points.length - 1]));
  return total;
}

/**
 * Takes the scan's noise out of an outline without shrinking it (Taubin smoothing), until its length settles.
 * The ends of an open one stay put.
 */
function smoothOutline(outline: Outline): Outline {
  if (outline.points.length < 4) return outline;
  let points = outline.points;
  let length = outlineLength(outline);
  for (let rounds = 0; rounds < SMOOTH_MAX_ROUNDS; rounds += SMOOTH_ROUND_BATCH) {
    for (let k = 0; k < SMOOTH_ROUND_BATCH; k++) {
      points = relax(relax(points, outline.closed, SMOOTH_PULL), outline.closed, SMOOTH_PUSH);
    }
    const next = outlineLength({ points, closed: outline.closed });
    const settled = Math.abs(next - length) <= SMOOTH_SETTLED * length;
    length = next;
    if (settled) break;
  }
  return { points, closed: outline.closed, bridged: outline.bridged };
}

/**
 * Joins open outlines whose ends are within `tolerance` of each other (cracks in the scan), and closes an
 * outline whose two ends meet. Takes the closest pair first, until none is close enough.
 */
function bridgeGaps(outlines: Outline[], tolerance: number): Outline[] {
  const result = [...outlines];
  for (let guard = 0; guard < 500; guard++) {
    let best: { i: number; e: 0 | 1; j: number; f: 0 | 1; gap: number } | null = null;
    for (let i = 0; i < result.length; i++) {
      if (result[i].closed) continue;
      for (let j = i; j < result.length; j++) {
        if (result[j].closed) continue;
        for (const e of [0, 1] as const) {
          for (const f of [0, 1] as const) {
            if (i === j && e >= f) continue;
            if (i === j && result[i].points.length < 3) continue;
            const from = result[i].points[e === 0 ? 0 : result[i].points.length - 1];
            const to = result[j].points[f === 0 ? 0 : result[j].points.length - 1];
            const gap = Math.hypot(...sub(from, to));
            if (gap <= tolerance && (!best || gap < best.gap)) best = { i, e, j, f, gap };
          }
        }
      }
    }
    if (!best) break;

    const { i, e, j, f } = best;
    if (i === j) {
      result[i] = { points: result[i].points, closed: true, bridged: true };
      continue;
    }
    // Lay the first outline so it ends at the gap and the second so it starts there, then join them.
    const first = e === 1 ? result[i].points : [...result[i].points].reverse();
    const second = f === 0 ? result[j].points : [...result[j].points].reverse();
    result.splice(j, 1);
    result[i] = { points: [...first, ...second], closed: false, bridged: true };
  }
  return result;
}

interface Located {
  /** Position along the outline: segment number plus how far along that segment (0..1). */
  at: number;
  point: Vec3;
  distance: number;
}

/** The point of the outline nearest `target`. */
function locate(outline: Outline, target: Vec3): Located {
  const { points, closed } = outline;
  const count = closed ? points.length : points.length - 1;
  let best: Located = { at: 0, point: points[0], distance: Infinity };
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const ab = sub(b, a);
    const lengthSq = dot(ab, ab);
    const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(target, a), ab) / lengthSq));
    const point: Vec3 = [a[0] + t * ab[0], a[1] + t * ab[1], a[2] + t * ab[2]];
    const distance = Math.hypot(...sub(target, point));
    if (distance < best.distance) best = { at: i + t, point, distance };
  }
  return best;
}

/** The part of the outline from position `from` forward to position `to` (wrapping round a closed outline). */
function walkOutline(outline: Outline, from: Located, to: Located): Vec3[] {
  const { points, closed } = outline;
  const n = points.length;
  const path: Vec3[] = [from.point];
  let segment = Math.floor(from.at);
  const target = Math.floor(to.at);
  const wraps = closed && (target < segment || (target === segment && to.at < from.at));
  let steps = (target - segment + n) % n;
  if (!closed) steps = target - segment;
  if (wraps && steps === 0) steps = n;
  for (let k = 0; k < steps; k++) {
    segment = (segment + 1) % n;
    path.push(points[segment]);
  }
  path.push(to.point);
  return path;
}

function thinOut(points: Vec3[]): Vec3[] {
  if (points.length <= MAX_DRAWN_POINTS) return points;
  const step = (points.length - 1) / (MAX_DRAWN_POINTS - 1);
  return Array.from({ length: MAX_DRAWN_POINTS }, (_, k) => points[Math.round(k * step)]);
}

/** Scene length a slice measures, per its Arc/Loop setting; null when there is nothing to measure. */
export function sliceLength(cut: SliceCut): number | null {
  const result = cut.result;
  if (!result || (result.status !== 'ok' && result.status !== 'open')) return null;
  return cut.loop ? result.loopLength : result.arcLength;
}

/** Everything that decides a cut: the plane (from A and B, the view, tilt, offset and size) and which part to measure. */
export interface SliceInput {
  a: Vec3;
  b: Vec3;
  viewDir: Vec3;
  tilt: number;
  offset: number;
  size: PlaneSize | null;
  start: Vec3;
  end: Vec3;
  flipped: boolean;
}

/** A result with nothing to measure; the start and end are kept so they are still there when the cut comes back. */
function nothing(status: SliceResult['status'], normal: Vec3, input: SliceInput): SliceResult {
  return {
    status,
    normal,
    start: input.start,
    end: input.end,
    outline: [],
    arc: [],
    arcLength: 0,
    loop: [],
    loopLength: null,
    bridged: false,
  };
}

/**
 * Cuts the model with the plane through `a` and `b` that contains the viewing direction, turned by `tilt` degrees
 * around the line A-B and moved by `offset` along its normal, and measures the outline of the cut: the part from
 * `start` to `end` and, where the cut closes on itself, the whole loop. A closed outline has two ways round from
 * start to end: the shorter is used, or the longer with `flipped`. (Which one never depends on where the camera is,
 * so orbiting the model cannot change what is measured.) With `size`, only the cut inside that rectangle in the
 * plane counts.
 */
export function sliceModel(root: THREE.Object3D, input: SliceInput): SliceResult {
  const frame = planeFrame(input.a, input.b, input.viewDir, input.tilt, input.offset);
  if (!frame) return nothing('degenerate', [0, 1, 0], input);
  const { normal } = frame;
  const model = worldModel(root);
  if (!model) return nothing('no-cut', normal, input);

  const pieces = cutTriangles(model, normal, dot(normal, frame.center));
  const joined = joinPieces(pieces, model.size);
  if (joined.length === 0) return nothing('no-cut', normal, input);
  const bridged = bridgeGaps(joined, GAP_PIECES * typicalPiece(pieces, model.size));
  const outlines = input.size ? bridged.flatMap((o) => clipOutline(o, frame, input.size!)) : bridged;
  if (outlines.length === 0) return nothing('no-cut', normal, input);

  // The outline that the start and end of the measured part are nearest to. This is judged on the raw outlines:
  // smoothing moves them by about the scan's noise.
  // With a size set, the rectangle itself may have cut the outline away from them, so they follow it wherever it is.
  const allowed = (p: Vec3) =>
    input.size ? model.size : Math.abs(dot(sub(p, frame.center), normal)) + model.size * SNAP_SLACK;
  let chosen: Outline | null = null;
  let bestError = Infinity;
  for (const candidate of outlines) {
    const fromStart = locate(candidate, input.start).distance;
    const fromEnd = locate(candidate, input.end).distance;
    const error = fromStart + fromEnd;
    if (fromStart <= allowed(input.start) && fromEnd <= allowed(input.end) && error < bestError) {
      chosen = candidate;
      bestError = error;
    }
  }
  if (!chosen) return nothing('not-same-cut', normal, input);

  const outline = smoothOutline(chosen);
  const from = locate(outline, input.start);
  const to = locate(outline, input.end);
  let arc: Vec3[];
  let loop: Vec3[] = [];
  if (outline.closed) {
    const forward = walkOutline(outline, from, to);
    const backward = walkOutline(outline, to, from).reverse();
    const forwardIsShorter = polylineLength(forward) <= polylineLength(backward);
    arc = forwardIsShorter !== input.flipped ? forward : backward;
    loop = [...outline.points, outline.points[0]];
  } else {
    arc = from.at <= to.at ? walkOutline(outline, from, to) : walkOutline(outline, to, from).reverse();
  }

  return {
    status: outline.closed ? 'ok' : 'open',
    normal,
    start: from.point,
    end: to.point,
    outline: thinOut(outline.closed ? loop : outline.points),
    arc: thinOut(arc),
    arcLength: polylineLength(arc),
    loop: thinOut(loop),
    loopLength: outline.closed ? polylineLength(loop) : null,
    bridged: chosen.bridged === true,
  };
}
