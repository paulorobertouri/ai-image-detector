import { ErrorBoundary } from '@/common/ErrorBoundary';
import { GlobalErrorPage } from '@/common/GlobalErrorPage';
import { I18nProvider } from '@/common/I18n';
import { ThemeProvider } from '@/common/ThemeProvider';
import { DetectorPage } from '@/features/detection/DetectorPage';

export const App = () => {
  return (
    <ErrorBoundary fallback={<GlobalErrorPage />}>
      <I18nProvider>
        <ThemeProvider>
          <DetectorPage />
        </ThemeProvider>
      </I18nProvider>
    </ErrorBoundary>
  );
};
