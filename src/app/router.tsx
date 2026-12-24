import { createBrowserRouter, Navigate } from 'react-router';
import { ProjectsPage } from '@/features/projects/ProjectsPage';
import { AppLayout } from './AppLayout';
import { PROJECTS_PATH, TEST_UPLOAD_NEW_PATH, TEST_UPLOAD_PATH } from './routes';
import { TestDataLayout } from './TestDataLayout';

// The workspace pulls in three.js; load it only when a project is opened.
const lazyWorkspace = async () => ({ Component: (await import('@/features/workspace/WorkspacePage')).WorkspacePage });

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: PROJECTS_PATH, element: <ProjectsPage /> },
      { path: `${PROJECTS_PATH}/:runId`, lazy: lazyWorkspace },
      {
        element: <TestDataLayout />,
        children: [
          { path: TEST_UPLOAD_PATH, element: <ProjectsPage /> },
          {
            path: TEST_UPLOAD_NEW_PATH,
            lazy: async () => ({ Component: (await import('@/features/testUpload/TestUploadPage')).TestUploadPage }),
          },
          { path: `${TEST_UPLOAD_PATH}/:runId`, lazy: lazyWorkspace },
        ],
      },
      { path: '*', element: <Navigate to={PROJECTS_PATH} replace /> },
    ],
  },
]);
