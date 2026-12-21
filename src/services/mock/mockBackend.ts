import { CanceledError } from 'axios';
import type { Health, ListRunsParams, RunDetail, RunList, RunStatus, SaveResponse, VideoResponse } from '@/types/api';
import type { ProjectFile } from '@/types/projectFile';
import { ApiError } from '../http';

/**
 * A stand-in for the backend, used by `npm run dev:mock` (see `runsApi`). Runs and saved metadata live in
 * localStorage so they survive a reload. The model and video are static files in /public/mock.
 */

const STORAGE_KEY = 'itwin.mock.runs.v1';
const MODEL_URL = '/mock/model.glb';
const VIDEO_URL = '/mock/video.mp4';
const JSON_URL_PREFIX = 'mock://metadata/';
const UPLOAD_MS = 1500;
const STAGES = ['extracting_frames', 'aerotriangulation', 'reconstruction', 'converting'] as const;
const PROCESSING_MS = 8000;

interface MockRun {
  run_id: string;
  project_name: string;
  status: RunStatus;
  created_at: string;
  converted_at: string | null;
  saved_at: string | null;
  processing_started_at: number | null;
  has_video: boolean;
  metadata: ProjectFile | null;
}

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

const SAMPLE_METADATA: ProjectFile = {
  projectName: 'Sample - saved project',
  savedAt: ago(20),
  displayUnit: 'mm',
  measurementData: {
    version: 2,
    nextColorIndex: 2,
    calibration: {
      calA: [0, -14.9, 0],
      calB: [0, 12, 0],
      calLength: 27,
      calUnit: 'mm',
      calMode: 'y',
    },
    measurements: [
      {
        id: 'mock-m1',
        name: 'Width',
        colorIndex: 0,
        visible: true,
        a: [-10.8, 0, 0],
        b: [10.8, 0, 0],
        selectedAxis: 'x',
        createdAt: Date.now() - 20 * 3_600_000,
      },
      {
        id: 'mock-m2',
        name: 'Diagonal',
        colorIndex: 1,
        visible: true,
        a: [-10.8, -14.9, 0],
        b: [10.8, 12, 0],
        selectedAxis: 'euclidean',
        createdAt: Date.now() - 19 * 3_600_000,
      },
    ],
  },
};

function seed(): MockRun[] {
  return [
    {
      run_id: 'mock-run-saved',
      project_name: 'Sample - saved project',
      status: 'saved',
      created_at: ago(48),
      converted_at: ago(47),
      saved_at: ago(20),
      processing_started_at: null,
      has_video: true,
      metadata: SAMPLE_METADATA,
    },
    {
      run_id: 'mock-run-converted',
      project_name: 'Sample - model ready, not measured',
      status: 'converted',
      created_at: ago(5),
      converted_at: ago(4),
      saved_at: null,
      processing_started_at: null,
      has_video: true,
      metadata: null,
    },
    {
      run_id: 'mock-run-empty',
      project_name: 'Sample - empty (upload a video)',
      status: 'created',
      created_at: ago(1),
      converted_at: null,
      saved_at: null,
      processing_started_at: null,
      has_video: false,
      metadata: null,
    },
    {
      run_id: 'mock-run-failed',
      project_name: 'Sample - failed run',
      status: 'failed',
      created_at: ago(30),
      converted_at: null,
      saved_at: null,
      processing_started_at: null,
      has_video: true,
      metadata: null,
    },
  ];
}

function load(): MockRun[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as MockRun[];
  } catch {
    /* fall through to the seed data */
  }
  const runs = seed();
  persist(runs);
  return runs;
}

function persist(runs: MockRun[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
  } catch {
    /* storage full or blocked: the mock keeps working for this page load only */
  }
}

let runs: MockRun[] = load();

/** Wipes the mock data back to the seed runs (call `resetMockData()` from the browser console). */
export function resetMockData() {
  runs = seed();
  persist(runs);
}
(globalThis as { resetMockData?: () => void }).resetMockData = resetMockData;

const delay = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new CanceledError());
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new CanceledError());
      },
      { once: true },
    );
  });

const find = (runId: string): MockRun => {
  const run = runs.find((r) => r.run_id === runId);
  if (!run) throw new ApiError(404, 'Run not found.');
  return run;
};

/** Moves a processing run forward by the time that has passed. */
function advance(run: MockRun) {
  if (run.status !== 'queued' && run.status !== 'processing') return;
  const elapsed = Date.now() - (run.processing_started_at ?? Date.now());
  if (elapsed >= PROCESSING_MS) {
    run.status = 'converted';
    run.converted_at = new Date().toISOString();
    persist(runs);
  } else if (elapsed > 500) {
    run.status = 'processing';
  }
}

function toDetail(run: MockRun): RunDetail {
  advance(run);
  const processing = run.status === 'queued' || run.status === 'processing';
  const elapsed = Date.now() - (run.processing_started_at ?? Date.now());
  const fraction = Math.min(elapsed / PROCESSING_MS, 0.99);
  const hasModel = run.status === 'converted' || run.status === 'saved';
  return {
    run_id: run.run_id,
    project_name: run.project_name,
    status: run.status,
    created_at: run.created_at,
    converted_at: run.converted_at,
    saved_at: run.saved_at,
    error: run.status === 'failed' ? 'Mock failure: the video could not be turned into a model.' : null,
    error_code: run.status === 'failed' ? 'mock_failure' : null,
    stage: processing ? STAGES[Math.min(Math.floor(fraction * STAGES.length), STAGES.length - 1)] : null,
    progress: processing ? Math.round(fraction * 100) : null,
    photo_count: hasModel ? 120 : null,
    glb_url: hasModel ? MODEL_URL : null,
    json_url: run.metadata ? JSON_URL_PREFIX + run.run_id : null,
    video_status: run.has_video ? 'stored' : null,
    video_url: run.has_video ? VIDEO_URL : null,
    expires_in: 3600,
  };
}

export const mockBackend = {
  async health(): Promise<Health> {
    await delay(100);
    return { status: 'ok', capture: { available: true, code: null, message: null, engine_version: 'mock', state: 'idle' } };
  },

  async create(projectName: string) {
    await delay(200);
    const run: MockRun = {
      run_id: `mock-run-${Math.random().toString(36).slice(2, 10)}`,
      project_name: projectName,
      status: 'created',
      created_at: new Date().toISOString(),
      converted_at: null,
      saved_at: null,
      processing_started_at: null,
      has_video: false,
      metadata: null,
    };
    runs = [run, ...runs];
    persist(runs);
    return toDetail(run);
  },

  /** Pretends to upload: counts progress up, then queues the run. The file itself is discarded. */
  async uploadVideo(
    runId: string,
    _video: File,
    options: { onUploadProgress: (percent: number) => void; signal?: AbortSignal },
  ): Promise<VideoResponse> {
    const run = find(runId);
    const steps = 10;
    for (let i = 1; i <= steps; i += 1) {
      await delay(UPLOAD_MS / steps, options.signal);
      options.onUploadProgress(Math.round((i / steps) * 100));
    }
    run.status = 'queued';
    run.processing_started_at = Date.now();
    run.has_video = true;
    persist(runs);
    return { run_id: runId, status: run.status, duration_seconds: 42 };
  },

  async save(runId: string, projectFile: ProjectFile): Promise<SaveResponse> {
    await delay(150);
    const run = find(runId);
    run.metadata = projectFile;
    run.status = 'saved';
    run.saved_at = new Date().toISOString();
    persist(runs);
    return { run_id: runId, status: run.status, saved_at: run.saved_at };
  },

  async list(params: ListRunsParams = {}, signal?: AbortSignal): Promise<RunList> {
    await delay(150, signal);
    const search = params.project_name?.trim().toLowerCase();
    const matches = runs
      .map(toDetail)
      .filter((run) => (!params.status || run.status === params.status) && (!search || run.project_name.toLowerCase().includes(search)))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const offset = params.offset ?? 0;
    const items = matches.slice(offset, offset + (params.limit ?? 50));
    return { items, total: matches.length };
  },

  async get(runId: string, signal?: AbortSignal): Promise<RunDetail> {
    await delay(150, signal);
    return toDetail(find(runId));
  },

  async fetchProjectFile(url: string): Promise<unknown> {
    await delay(100);
    const run = find(url.replace(JSON_URL_PREFIX, ''));
    if (!run.metadata) throw new ApiError(404, 'No saved metadata for this run.');
    return run.metadata;
  },
};
