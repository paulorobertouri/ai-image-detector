import { ErrorBoundary } from '@/common/ErrorBoundary';
import { GlobalErrorPage } from '@/common/GlobalErrorPage';
import { ThemeProvider } from '@/common/ThemeProvider';
import { DetectorPage } from '@/detector/DetectorPage';

export const App = () => {
  return (
    <ErrorBoundary fallback={<GlobalErrorPage />}>
      <ThemeProvider>
        <DetectorPage />
      </ThemeProvider>
    </ErrorBoundary>
  );
};
