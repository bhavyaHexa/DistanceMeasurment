export const PROJECTS_PATH = '/projects';

export function projectPath(runId: string, basePath: string = PROJECTS_PATH): string {
  return `${basePath}/${encodeURIComponent(runId)}`;
}

export const TEST_UPLOAD_PATH = '/test-upload';
export const TEST_UPLOAD_NEW_PATH = `${TEST_UPLOAD_PATH}/new`;
