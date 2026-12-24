import type { Vec3 } from '@/types/geometry';
import type { CircleFit, MeasureMode, PlaneSize, SliceCut, SliceResult, SliceStatus, Unit } from '@/types/measurement';
import {
  SAVE_VERSION,
  type ProjectFile,
  type SavedCalibration,
  type SavedMeasurement,
  type SavedMeasurementData,
} from '@/types/projectFile';
import { circleThrough } from './circle';
import { makeId } from './ids';
import { UNITS } from './units';

const MEASURE_MODES: readonly MeasureMode[] = ['euclidean', 'x', 'y', 'z'];

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null;

const isVec3 = (value: unknown): value is Vec3 =>
  Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === 'number');

const isUnit = (value: unknown): value is Unit => UNITS.includes(value as Unit);

const asVec3 = (value: unknown): Vec3 | null => (isVec3(value) ? value : null);

function parseCalibration(raw: unknown): SavedCalibration {
  const c = isObject(raw) ? raw : {};
  return {
    calA: asVec3(c.calA),
    calB: asVec3(c.calB),
    calLength: typeof c.calLength === 'number' ? c.calLength : null,
    calUnit: isUnit(c.calUnit) ? c.calUnit : 'in',
    calMode: MEASURE_MODES.includes(c.calMode as MeasureMode) ? (c.calMode as MeasureMode) : 'y',
  };
}

const SLICE_STATUSES: readonly SliceStatus[] = ['ok', 'open', 'degenerate', 'no-cut', 'not-same-cut'];

const asVec3List = (value: unknown): Vec3[] | null =>
  Array.isArray(value) && value.every(isVec3) ? (value as Vec3[]) : null;

function parseSliceResult(raw: unknown): SliceResult | null {
  if (!isObject(raw)) return null;
  const normal = asVec3(raw.normal);
  const arc = asVec3List(raw.arc);
  const loop = asVec3List(raw.loop);
  const start = asVec3(raw.start);
  const end = asVec3(raw.end);
  if (!normal || !arc || !loop || !start || !end || !SLICE_STATUSES.includes(raw.status as SliceStatus)) return null;
  return {
    status: raw.status as SliceStatus,
    normal,
    start,
    end,
    anchorStart: asVec3(raw.anchorStart) ?? start,
    anchorEnd: asVec3(raw.anchorEnd) ?? end,
    ccw: typeof raw.ccw === 'boolean' ? raw.ccw : null,
    outline: asVec3List(raw.outline) ?? loop,
    arc,
    arcLength: typeof raw.arcLength === 'number' ? raw.arcLength : 0,
    loop,
    loopLength: typeof raw.loopLength === 'number' ? raw.loopLength : null,
    bridged: raw.bridged === true,
  };
}

function parsePlaneSize(raw: unknown): PlaneSize | null {
  if (!isObject(raw) || typeof raw.width !== 'number' || typeof raw.height !== 'number') return null;
  return { width: raw.width, height: raw.height };
}

/** A saved slice's settings, or null if they are unusable (the measurement then opens as a plain line). */
function parseSlice(raw: unknown, a: Vec3 | null, b: Vec3 | null): SliceCut | null {
  if (!isObject(raw)) return null;
  const viewDir = asVec3(raw.viewDir);
  const start = asVec3(raw.start) ?? a;
  const end = asVec3(raw.end) ?? b;
  if (!viewDir || !start || !end) return null;
  return {
    viewDir,
    tilt: typeof raw.tilt === 'number' ? raw.tilt : 0,
    offset: typeof raw.offset === 'number' ? raw.offset : 0,
    size: parsePlaneSize(raw.size),
    start,
    end,
    ccw: typeof raw.ccw === 'boolean' ? raw.ccw : null,
    flipped: raw.flipped === true,
    loop: raw.loop === true,
    // Without a usable outline the slice is cut again once the model has loaded.
    result: parseSliceResult(raw.result),
  };
}

/** A saved circle's fit points, or null if they are unusable (the measurement then opens as a plain line). */
function parseCircle(raw: unknown): CircleFit | null {
  if (!isObject(raw)) return null;
  const points = asVec3List(raw.points);
  if (!points || points.length !== 3 || !circleThrough(points)) return null;
  return raw.radius === true ? { points, radius: true } : { points };
}

function parseMeasurement(raw: unknown): SavedMeasurement | null {
  if (!isObject(raw)) return null;
  const slice = raw.kind === 'slice' ? parseSlice(raw.slice, asVec3(raw.a), asVec3(raw.b)) : null;
  const circle = raw.kind === 'circle' ? parseCircle(raw.circle) : null;
  return {
    ...(slice ? { kind: 'slice' as const, slice } : circle ? { kind: 'circle' as const, circle } : {}),
    id: typeof raw.id === 'string' ? raw.id : makeId(),
    name: typeof raw.name === 'string' ? raw.name : 'Measurement',
    colorIndex: typeof raw.colorIndex === 'number' ? raw.colorIndex : 0,
    visible: raw.visible !== false,
    a: asVec3(raw.a),
    b: asVec3(raw.b),
    selectedAxis: MEASURE_MODES.includes(raw.selectedAxis as MeasureMode)
      ? (raw.selectedAxis as MeasureMode)
      : undefined,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : undefined,
  };
}

/** Reads saved metadata defensively, so older or partial saves still open. */
export function parseProjectFile(raw: unknown): { data: SavedMeasurementData; displayUnit: Unit | null } | null {
  if (!isObject(raw) || !isObject(raw.measurementData)) return null;
  const data = raw.measurementData;
  return {
    data: {
      version: data.version === SAVE_VERSION ? SAVE_VERSION : 1,
      calibration: parseCalibration(data.calibration),
      measurements: Array.isArray(data.measurements)
        ? data.measurements.map(parseMeasurement).filter((m): m is SavedMeasurement => m !== null)
        : [],
      nextColorIndex: typeof data.nextColorIndex === 'number' ? data.nextColorIndex : 0,
    },
    displayUnit: isUnit(raw.displayUnit) ? raw.displayUnit : null,
  };
}

export function buildProjectFile(projectName: string, data: SavedMeasurementData, displayUnit: Unit): ProjectFile {
  return { projectName, savedAt: new Date().toISOString(), measurementData: data, displayUnit };
}
