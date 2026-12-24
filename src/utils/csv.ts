import type { Measurement, Unit } from '@/types/measurement';
import { axisDelta, distance } from './geometry';
import { sliceLength } from './slice';
import { sceneToUnit } from './units';

interface MeasurementsCsvInput {
  measurements: readonly Measurement[];
  metersPerSceneUnit: number | null;
  unit: Unit;
  calibration: { length: number; unit: Unit } | null;
}

const HEADER = 'name,value,unit,dx,dy,dz,ax,ay,az,bx,by,bz,type';

function quote(text: string): string {
  return `"${text.replace(/"/g, '""')}"`;
}

/** CSV of every visible, completed measurement. Lengths are in `unit`; points stay in scene units. */
export function buildMeasurementsCsv({
  measurements,
  metersPerSceneUnit,
  unit,
  calibration,
}: MeasurementsCsvInput): string {
  const toUnit = (sceneLength: number) =>
    (metersPerSceneUnit === null ? sceneLength : sceneToUnit(sceneLength, metersPerSceneUnit, unit)).toFixed(2);

  const lines: string[] = [];
  if (calibration) {
    lines.push(`"Calibration Ratio:",${calibration.length},${quote(calibration.unit)}`, '');
  }
  lines.push(HEADER);

  for (const m of measurements) {
    if (!m.visible || !m.a || !m.b) continue;
    const isCircle = m.kind === 'circle';
    const isRadius = isCircle && m.circle?.radius === true;
    // A slice's value is the length of its cut outline; a circle's is its diameter or radius; dx, dy, dz stay the straight A-B offsets.
    const length = m.slice ? sliceLength(m.slice) : isCircle && !isRadius ? 2 * distance(m.a, m.b) : distance(m.a, m.b);
    const value = metersPerSceneUnit === null || length === null ? '' : toUnit(length);
    const type = m.slice ? (m.slice.loop ? 'slice loop' : 'slice arc') : isRadius ? 'radius' : isCircle ? 'diameter' : 'line';
    lines.push(
      [
        quote(m.name),
        value,
        unit,
        toUnit(axisDelta(m.a, m.b, 'x')),
        toUnit(axisDelta(m.a, m.b, 'y')),
        toUnit(axisDelta(m.a, m.b, 'z')),
        ...m.a,
        ...m.b,
        quote(type),
      ].join(','),
    );
  }
  return `${lines.join('\n')}\n`;
}
