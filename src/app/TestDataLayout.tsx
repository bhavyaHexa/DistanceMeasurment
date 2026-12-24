import { Outlet } from 'react-router';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { staticApi } from '@/services/staticApi';
import { StoreProvider } from '@/stores/StoreProvider';
import { TEST_UPLOAD_PATH } from './routes';

const options = { api: staticApi, projectsPath: TEST_UPLOAD_PATH, isTestData: true };

/** Everything under /test-upload gets its own stores, so test data and live data never mix. */
export function TestDataLayout() {
  return (
    <StoreProvider options={options}>
      <Outlet />
      <ConfirmDialog />
    </StoreProvider>
  );
}
