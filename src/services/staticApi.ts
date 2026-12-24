import type { Health, ListRunsParams, RunDetail, RunList, RunStatus, SaveResponse, VideoResponse } from '@/types/api';
import type { ProjectFile } from '@/types/projectFile';
import { ApiError } from './http';
import type { RunsApi } from './runsApi';

/**
 * The API behind /test-upload: history is read from static files in /public/test-data and never reaches
 * the backend. Running locally, a save rewrites the run's metadata.json (see viteTestData.ts). A deployed
 * build cannot write files, so there the save is kept in this browser's localStorage.
 */

const DATA_ROOT = '/test-data/';
const MANIFEST_URL = `${DATA_ROOT}index.json`;
const READ_ONLY = 'Not available with test data.';

/** One entry of index.json. File paths are relative to /test-data/, or absolute from the site root. */
interface StaticRun {
  run_id: string;
  project_name: string;
  status: RunStatus;
  created_at: string;
  converted_at?: string | null;
  saved_at?: string | null;
  glb?: string | null;
  metadata?: string | null;
  video?: string | null;
}

const STORAGE_PREFIX = 'itwin.testData.';
const SAVED_URL_PREFIX = 'browser://metadata/';

function browserSave(runId: string): ProjectFile | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + runId);
    return raw ? (JSON.parse(raw) as ProjectFile) : null;
  } catch {
    return null;
  }
}

/** Writes the run's metadata.json through the local server. False when there is no such server. */
async function writeFile(runId: string, projectFile: ProjectFile): Promise<boolean> {
  try {
    const response = await fetch(`${DATA_ROOT}${encodeURIComponent(runId)}/metadata.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(projectFile),
    });
    return response.ok && ((await response.json()) as { saved?: boolean }).saved === true;
  } catch {
    return false;
  }
}

const fileUrl = (path: string) => encodeURI(path.startsWith('/') ? path : DATA_ROOT + path);

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new ApiError(response.status, `Could not load test data (${response.status}).`);
  return response.json();
}

async function loadRuns(): Promise<StaticRun[]> {
  const manifest = (await fetchJson(MANIFEST_URL)) as { runs?: StaticRun[] };
  if (!Array.isArray(manifest.runs)) throw new ApiError(500, 'Test data index is not valid.');
  return manifest.runs;
}

async function find(runId: string): Promise<StaticRun> {
  const run = (await loadRuns()).find((item) => item.run_id === runId);
  if (!run) throw new ApiError(404, 'Run not found.');
  return run;
}

function toDetail(run: StaticRun): RunDetail {
  const edit = browserSave(run.run_id);
  return {
    run_id: run.run_id,
    project_name: run.project_name,
    status: edit ? 'saved' : run.status,
    created_at: run.created_at,
    converted_at: run.converted_at ?? null,
    saved_at: edit?.savedAt ?? run.saved_at ?? null,
    error: null,
    error_code: null,
    stage: null,
    progress: null,
    photo_count: null,
    glb_url: run.glb ? fileUrl(run.glb) : null,
    json_url: edit ? SAVED_URL_PREFIX + run.run_id : run.metadata ? fileUrl(run.metadata) : null,
    video_status: run.video ? 'stored' : null,
    video_url: run.video ? fileUrl(run.video) : null,
    expires_in: 3600,
  };
}

export const staticApi: RunsApi = {
  async health(): Promise<Health> {
    return {
      status: 'ok',
      capture: { available: false, code: null, message: READ_ONLY, engine_version: null, state: null },
    };
  },

  async create(): Promise<never> {
    throw new ApiError(405, READ_ONLY);
  },

  async uploadVideo(): Promise<VideoResponse> {
    throw new ApiError(405, READ_ONLY);
  },

  async save(runId: string, projectFile: ProjectFile): Promise<SaveResponse> {
    if (await writeFile(runId, projectFile)) localStorage.removeItem(STORAGE_PREFIX + runId);
    else localStorage.setItem(STORAGE_PREFIX + runId, JSON.stringify(projectFile));
    return { run_id: runId, status: 'saved', saved_at: projectFile.savedAt };
  },

  async list(params: ListRunsParams = {}): Promise<RunList> {
    const search = params.project_name?.trim().toLowerCase();
    const matches = (await loadRuns())
      .map(toDetail)
      .filter((run) => (!params.status || run.status === params.status) && (!search || run.project_name.toLowerCase().includes(search)))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const offset = params.offset ?? 0;
    return { items: matches.slice(offset, offset + (params.limit ?? 50)), total: matches.length };
  },

  async get(runId: string): Promise<RunDetail> {
    return toDetail(await find(runId));
  },

  async fetchProjectFile(url: string): Promise<unknown> {
    if (url.startsWith(SAVED_URL_PREFIX)) return browserSave(url.slice(SAVED_URL_PREFIX.length));
    return fetchJson(url);
  },
};
