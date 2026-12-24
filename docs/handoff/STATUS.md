# Status

## 2026-12-24: static history under /test-upload

Done:
- `/test-upload` lists projects from `public/test-data/index.json`; `/test-upload/:runId` opens the workspace; `/test-upload/new` is the local GLB upload page. `/projects` still uses the backend.
- Data: five models from the owner's drive zip (cage, canopy tent, circular seating, egg-shaped chair, table and chair set). Videos were re-encoded to 1080p H.264. The earlier S3 data and its stash were removed at the owner's request.
- Saving: with `npm run dev` or `npm run preview`, Save rewrites `public/test-data/<run>/metadata.json` (`viteTestData.ts`). On a deployed build it is kept in the browser's localStorage only.
- No scale or measurements are preset.

Note:
- Files in `public/` are committed and publicly downloadable once deployed (owner accepted this for now).
