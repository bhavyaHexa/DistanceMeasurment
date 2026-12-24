import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Connect, Plugin } from 'vite';

/**
 * Makes the /test-upload data writable while running locally (`npm run dev` and `npm run preview`):
 * GET reads the JSON straight from public/test-data, and PUT on a run's metadata.json rewrites the file.
 * A deployed build has no such server; there the app keeps saves in the browser instead.
 */
const ROOT = fileURLToPath(new URL('./public/test-data/', import.meta.url));
const ROUTE = /^\/test-data\/(?:(index\.json)|([a-z0-9-]+)\/metadata\.json)$/;
const MAX_BYTES = 5 * 1024 * 1024;

const toJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

const handle: Connect.NextHandleFunction = (req, res, next) => {
  const match = ROUTE.exec((req.url ?? '').split('?')[0]);
  if (!match) return next();
  const [, index, runId] = match;
  const file = index ? join(ROOT, index) : join(ROOT, runId, 'metadata.json');
  const reply = (status: number, body: string) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(body);
  };

  if (req.method === 'GET') return existsSync(file) ? reply(200, readFileSync(file, 'utf8')) : next();
  if (req.method !== 'PUT' || !runId) return next();
  // Only the app itself may write: a JSON content type forces a preflight for any other site.
  if (req.headers['content-type'] !== 'application/json') return reply(415, '{"saved":false}');

  const chunks: Buffer[] = [];
  let size = 0;
  req.on('data', (chunk: Buffer) => {
    size += chunk.length;
    if (size <= MAX_BYTES) chunks.push(chunk);
  });
  req.on('end', () => {
    try {
      if (size > MAX_BYTES) return reply(413, '{"saved":false}');
      const project = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const manifestFile = join(ROOT, 'index.json');
      const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
      const run = manifest.runs.find((item: { run_id: string }) => item.run_id === runId);
      if (!run) return reply(404, '{"saved":false}');
      if (!project?.measurementData) return reply(400, '{"saved":false}');
      writeFileSync(file, toJson(project));
      Object.assign(run, { status: 'saved', saved_at: project.savedAt, metadata: `${runId}/metadata.json` });
      writeFileSync(manifestFile, toJson(manifest));
      reply(200, '{"saved":true}');
    } catch {
      reply(500, '{"saved":false}');
    }
  });
};

export function testDataWriter(): Plugin {
  return {
    name: 'test-data-writer',
    // A save must not reload the page that made it.
    config: () => ({ server: { watch: { ignored: ['**/public/test-data/**'] } } }),
    configureServer: (server) => void server.middlewares.use(handle),
    configurePreviewServer: (server) => void server.middlewares.use(handle),
  };
}
