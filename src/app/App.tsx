import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nProvider, useI18n } from '@/i18n';
import { PrefsProvider, usePrefs } from '@/lib/prefs';
import { ToastProvider } from '@/components/ui/Toast';
import { LoadingState } from '@/components/ui/Primitives';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { isSupabaseConfigured, env } from '@/lib/env';
import { analyticsPath, track } from '@/lib/analytics';
import { OsShell } from '@/os/OsShell';
import { ConfigMissing } from './ConfigMissing';
import { SpaRedirect } from './SpaRedirect';

const AdminApp = lazy(() => import('@/admin/AdminApp'));
const RecruiterPage = lazy(() => import('@/apps/recruiter/RecruiterPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 60_000 },
  },
});

function PageTracker() {
  const location = useLocation();
  const { analyticsOptOut } = usePrefs();
  const { locale } = useI18n();
  useEffect(() => {
    track('pageview', analyticsPath(location.pathname, '/'), { optOut: analyticsOptOut, locale });
    // locale/opt-out changes should not count as a new page view
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);
  return null;
}

function Routed() {
  return (
    <>
      <SpaRedirect />
      <PageTracker />
      <Suspense fallback={<LoadingState className="min-h-dvh" />}>
        <Routes>
          <Route path="/admin/*" element={<AdminApp />} />
          <Route path="/recruiter" element={<RecruiterPage />} />
          <Route path="*" element={<OsShell />} />
        </Routes>
      </Suspense>
    </>
  );
}

export function App() {
  const basename = env.basePath.replace(/\/$/, '') || '/';
  return (
    <ErrorBoundary>
      <PrefsProvider>
        <I18nProvider>
          <ToastProvider>
            {isSupabaseConfigured ? (
              <QueryClientProvider client={queryClient}>
                <BrowserRouter basename={basename}>
                  <Routed />
                </BrowserRouter>
              </QueryClientProvider>
            ) : (
              <ConfigMissing />
            )}
          </ToastProvider>
        </I18nProvider>
      </PrefsProvider>
    </ErrorBoundary>
  );
}
