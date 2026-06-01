import { ErrorBoundary } from '@/common/ErrorBoundary';
import { GlobalErrorPage } from '@/common/GlobalErrorPage';
import { ThemeProvider } from '@/common/ThemeProvider';
import { DetectorPage } from '@/features/detection/DetectorPage';

export const App = () => {
  return (
    <ErrorBoundary fallback={<GlobalErrorPage />}>
      <ThemeProvider>
        <DetectorPage />
      </ThemeProvider>
    </ErrorBoundary>
  );
};
