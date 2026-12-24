import { beforeEach, describe, expect, it } from 'vitest';
import type { Vec3 } from '@/types/geometry';
import { buildProjectFile, parseProjectFile } from '@/utils/projectFile';
import { onCircle } from '@/test/scene';
import { RootStore } from './RootStore';

const deg = (d: number) => (d * Math.PI) / 180;
const dist = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/** A store calibrated so one scene unit is one metre (A to B is 1 unit, entered as 100 cm), showing centimetres. */
function calibratedStore(): RootStore {
  const root = new RootStore();
  root.calibration.load({ calA: [0, 0, 0], calB: [1, 0, 0], calLength: 100, calUnit: 'cm', calMode: 'euclidean' });
  root.workspace.setDisplayUnit('cm');
  return root;
}

/** Places a diameter through three clicked points and returns it. */
function placeDiameter(root: RootStore, points: Vec3[]) {
  root.measurements.startNewCircle();
  for (const point of points) root.measurements.placePoint(point);
  return root.measurements.items[root.measurements.items.length - 1];
}

describe('Diameter measurement', () => {
  let root: RootStore;
  beforeEach(() => {
    root = calibratedStore();
  });

  it('three clicks on a 50 cm circle give its centre, its edge point and Ø 50.0 cm', () => {
    const clicks = [onCircle(0.25, deg(0)), onCircle(0.25, deg(110)), onCircle(0.25, deg(230))];
    const m = placeDiameter(root, clicks);
    expect(root.measurements.placing).toBeNull(); // placing ends after the third click
    expect(dist(m.a!, [0, 0, 0])).toBeLessThan(1e-12); // centre
    expect(m.b).toEqual(clicks[2]); // edge point is the last click
    expect(root.measurements.formatValue(m)).toBe('Ø 50.0 cm');
  });

  it('shows the same diameter in every display unit', () => {
    const m = placeDiameter(root, [onCircle(0.5, 0), onCircle(0.5, deg(90)), onCircle(0.5, deg(200))]);
    const expected = { m: 'Ø 1.00 m', cm: 'Ø 100.0 cm', mm: 'Ø 1000.0 mm', in: 'Ø 39.4 in', ft: 'Ø 3.28 ft' } as const;
    for (const [unit, text] of Object.entries(expected)) {
      root.workspace.setDisplayUnit(unit as keyof typeof expected);
      expect(root.measurements.formatValue(m)).toBe(text);
    }
  });

  it('refuses a third click in line with the first two, and waits for another', () => {
    root.measurements.startNewCircle();
    root.measurements.placePoint([0, 0, 0]);
    root.measurements.placePoint([1, 0, 0]);
    root.measurements.placePoint([2, 0, 0]); // in line: no circle
    const placing = root.measurements.placing!;
    expect(placing).not.toBeNull();
    expect(placing.circle!.points).toHaveLength(2);
    expect(placing.a).toBeNull();
    root.measurements.placePoint([1, 1, 0]); // a usable third point
    expect(root.measurements.placing).toBeNull();
  });

  it('shows no value until the model is calibrated', () => {
    const uncalibrated = new RootStore();
    const m = placeDiameter(uncalibrated, [onCircle(1, 0), onCircle(1, deg(90)), onCircle(1, deg(180))]);
    expect(uncalibrated.measurements.formatValue(m)).toBe('—');
  });

  it('dragging the edge point keeps the centre fixed, changes the diameter, and can be undone', () => {
    const m = placeDiameter(root, [onCircle(0.25, 0), onCircle(0.25, deg(120)), onCircle(0.25, deg(240))]);
    const centre = m.a!;
    const start = m.b!;
    const target = { kind: 'measurement' as const, id: m.id, end: 'b' as const };

    root.viewer.startDrag(target, start);
    root.viewer.dragTo(onCircle(0.3, deg(240)));
    root.viewer.endDrag();
    const dragged = root.measurements.items.find((item) => item.id === m.id)!;
    expect(dragged.a).toEqual(centre);
    expect(root.measurements.formatValue(dragged)).toBe('Ø 60.0 cm');

    root.history.undo();
    const undone = root.measurements.items.find((item) => item.id === m.id)!;
    expect(undone.b).toEqual(start);
    expect(root.measurements.formatValue(undone)).toBe('Ø 50.0 cm');
  });

  it('dragging the centre moves the whole circle: the edge point follows, the diameter stays, and it can be undone', () => {
    const m = placeDiameter(root, [onCircle(0.25, 0), onCircle(0.25, deg(120)), onCircle(0.25, deg(240))]);
    const centre = m.a!;
    const edge = m.b!;
    const target = { kind: 'measurement' as const, id: m.id, end: 'a' as const };

    // Move the centre 10 cm along the plane in two drag steps, as a drag does frame by frame.
    root.viewer.startDrag(target, centre);
    root.viewer.dragTo([centre[0] + 0.05, centre[1], centre[2]]);
    root.viewer.dragTo([centre[0] + 0.1, centre[1], centre[2] + 0.02]);
    root.viewer.endDrag();
    const dragged = root.measurements.items.find((item) => item.id === m.id)!;
    expect(dragged.a).toEqual([centre[0] + 0.1, centre[1], centre[2] + 0.02]);
    expect(dist(dragged.b!, [edge[0] + 0.1, edge[1], edge[2] + 0.02])).toBeLessThan(1e-12);
    expect(root.measurements.formatValue(dragged)).toBe('Ø 50.0 cm');

    root.history.undo();
    const undone = root.measurements.items.find((item) => item.id === m.id)!;
    expect(undone.a).toEqual(centre);
    expect(dist(undone.b!, edge)).toBeLessThan(1e-12);
    expect(root.measurements.formatValue(undone)).toBe('Ø 50.0 cm');
  });

  it('moving the centre off the plane (onto a higher surface) carries the circle and its plane along, tilt unchanged', () => {
    const m = placeDiameter(root, [onCircle(0.25, 0), onCircle(0.25, deg(120)), onCircle(0.25, deg(240))]);
    const before = root.measurements.circleOf(m)!;
    const up: Vec3 = [m.a![0] + 0.1, m.a![1] + 0.2, m.a![2] - 0.05];
    root.measurements.movePoint(m.id, 'a', up);
    const moved = root.measurements.items.find((item) => item.id === m.id)!;
    const after = root.measurements.circleOf(moved)!;
    expect(dist(after.center, up)).toBeLessThan(1e-9);
    expect(Math.abs(Math.abs(after.normal[0] * before.normal[0] + after.normal[1] * before.normal[1] + after.normal[2] * before.normal[2]) - 1)).toBeLessThan(1e-9);
    expect(root.measurements.formatValue(moved)).toBe('Ø 50.0 cm');
  });

  it('after moving the circle, dragging the edge point still resizes it around the new centre', () => {
    const m = placeDiameter(root, [onCircle(0.25, 0), onCircle(0.25, deg(120)), onCircle(0.25, deg(240))]);
    const moved: Vec3 = [m.a![0] + 0.1, m.a![1], m.a![2]];
    root.measurements.movePoint(m.id, 'a', moved);
    root.measurements.movePoint(m.id, 'b', [moved[0] + 0.3, moved[1], moved[2]]);
    const resized = root.measurements.items.find((item) => item.id === m.id)!;
    expect(resized.a).toEqual(moved);
    expect(root.measurements.formatValue(resized)).toBe('Ø 60.0 cm');
  });

  it('a drag step to the same spot changes nothing (no needless re-render)', () => {
    const m = placeDiameter(root, [onCircle(0.25, 0), onCircle(0.25, deg(120)), onCircle(0.25, deg(240))]);
    root.viewer.startDrag({ kind: 'measurement', id: m.id, end: 'b' }, m.b!);
    root.viewer.dragTo([0.3, 0, 0]);
    const afterMove = root.measurements.items.find((item) => item.id === m.id);
    root.viewer.dragTo([0.3, 0, 0]); // same coordinates, new array, as the drag code produces
    expect(root.measurements.items.find((item) => item.id === m.id)).toBe(afterMove);
    root.viewer.endDrag();
  });

  it('exports the diameter to CSV as a "diameter" row with the same value', () => {
    placeDiameter(root, [onCircle(0.25, 0), onCircle(0.25, deg(120)), onCircle(0.25, deg(240))]);
    const row = root.measurements.csv.split('\n').find((line) => line.startsWith('"Diameter 1"'))!;
    const cells = row.split(',');
    expect(cells[1]).toBe('50.00');
    expect(cells[2]).toBe('cm');
    expect(cells[cells.length - 1]).toBe('"diameter"');
  });

  it('is the same diameter after saving and opening the project', () => {
    const m = placeDiameter(root, [onCircle(0.25, 0), onCircle(0.25, deg(120)), onCircle(0.25, deg(240))]);
    const { measurements, nextColorIndex } = root.measurements.toJSON();
    const file = buildProjectFile('test', { version: 2, calibration: root.calibration.toJSON(), measurements, nextColorIndex }, 'cm');
    const parsed = parseProjectFile(JSON.parse(JSON.stringify(file)))!;

    const reopened = calibratedStore();
    reopened.measurements.load(parsed.data.measurements, parsed.data.nextColorIndex);
    const loaded = reopened.measurements.items.find((item) => item.id === m.id)!;
    expect(loaded.kind).toBe('circle');
    expect(loaded.circle!.points).toEqual(m.circle!.points);
    expect(reopened.measurements.formatValue(loaded)).toBe('Ø 50.0 cm');
  });

  describe('Diameter / Radius choice', () => {
    const place = () => placeDiameter(root, [onCircle(0.25, 0), onCircle(0.25, deg(120)), onCircle(0.25, deg(240))]);
    const current = (id: string) => root.measurements.items.find((item) => item.id === id)!;

    it('reports the diameter by default, and both choices show their values', () => {
      const m = place();
      expect(m.circle!.radius).toBeUndefined();
      expect(root.measurements.formatValue(m)).toBe('Ø 50.0 cm');
      expect(root.measurements.formatCircle(m, 'diameter')).toBe('Ø 50.0 cm');
      expect(root.measurements.formatCircle(m, 'radius')).toBe('R 25.0 cm');
    });

    it('choosing Radius reports the radius, and it can be undone', () => {
      const m = place();
      root.measurements.setCircleRadius(m.id, true);
      expect(root.measurements.formatValue(current(m.id))).toBe('R 25.0 cm');
      root.measurements.setCircleRadius(m.id, true); // choosing it again changes nothing
      root.history.undo();
      expect(root.measurements.formatValue(current(m.id))).toBe('Ø 50.0 cm');
    });

    it('keeps the choice when the circle is moved or resized', () => {
      const m = place();
      root.measurements.setCircleRadius(m.id, true);
      root.measurements.movePoint(m.id, 'a', [0.1, 0, 0]);
      root.measurements.movePoint(m.id, 'b', [0.4, 0, 0]);
      expect(root.measurements.formatValue(current(m.id))).toBe('R 30.0 cm');
    });

    it('exports a "radius" row with the radius value', () => {
      const m = place();
      root.measurements.setCircleRadius(m.id, true);
      const cells = root.measurements.csv.split('\n').find((line) => line.startsWith('"Diameter 1"'))!.split(',');
      expect(cells[1]).toBe('25.00');
      expect(cells[cells.length - 1]).toBe('"radius"');
    });

    it('keeps Radius after saving and opening the project', () => {
      const m = place();
      root.measurements.setCircleRadius(m.id, true);
      const { measurements, nextColorIndex } = root.measurements.toJSON();
      const file = buildProjectFile('test', { version: 2, calibration: root.calibration.toJSON(), measurements, nextColorIndex }, 'cm');
      const parsed = parseProjectFile(JSON.parse(JSON.stringify(file)))!;
      const reopened = calibratedStore();
      reopened.measurements.load(parsed.data.measurements, parsed.data.nextColorIndex);
      expect(reopened.measurements.formatValue(reopened.measurements.items.find((item) => item.id === m.id)!)).toBe('R 25.0 cm');
    });
  });
});
