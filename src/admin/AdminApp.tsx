import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { ShieldAlert } from 'lucide-react';
import { useI18n } from '@/i18n';
import { Button } from '@/components/ui/Button';
import { ErrorState, LoadingState } from '@/components/ui/Primitives';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AuthProvider, useAuth, useIsAdmin } from './auth';
import { AdminLayout } from './AdminLayout';
import LoginPage from './LoginPage';

const Dashboard = lazy(() => import('./Dashboard'));
const EntityList = lazy(() => import('./EntityList'));
const EntityEditor = lazy(() => import('./EntityEditor'));
const MediaLibraryPage = lazy(() => import('./MediaLibrary'));
const ProfilePage = lazy(() => import('./ProfilePage'));
const SettingsPage = lazy(() => import('./SettingsPage'));
const AnalyticsPage = lazy(() => import('./AnalyticsPage'));
const BackupPage = lazy(() => import('./BackupPage'));
const NotFound = lazy(() => import('./NotFound'));

/**
 * Client-side gate. It only decides what UI to show — the database enforces
 * authorisation independently (RLS + private.is_admin()), so a modified
 * client still cannot read drafts or write anything.
 */
function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { session, loading, signOut } = useAuth();
  const location = useLocation();
  const admin = useIsAdmin(!loading);

  if (loading) return <LoadingState className="min-h-dvh" />;
  if (!session) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (admin.isLoading) return <LoadingState className="min-h-dvh" />;
  if (admin.error) return <ErrorState error={admin.error} onRetry={() => void admin.refetch()} className="m-6" />;
  if (!admin.data) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-bg p-6 text-fg">
        <div className="panel max-w-md p-6 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-danger" aria-hidden="true" />
          <h1 className="mt-3 font-display text-lg font-semibold">{t('admin.notAuthorized')}</h1>
          <Button className="mt-4" onClick={() => void signOut()}>
            {t('admin.signOut')}
          </Button>
        </div>
      </main>
    );
  }
  return <>{children}</>;
}

/** Keeps every admin URL (including the sign-in page) out of search indexes. */
function useNoIndex() {
  useEffect(() => {
    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const previous = robots?.content ?? null;
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = 'noindex, nofollow';
    return () => {
      if (previous === null) robots.remove();
      else robots.content = previous;
    };
  }, []);
}

export default function AdminApp() {
  useNoIndex();
  return (
    <AuthProvider>
      <ErrorBoundary>
        <Routes>
          <Route path="login" element={<LoginPage />} />
          <Route
            element={
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            }
          >
            <Route index element={<Lazy el={<Dashboard />} />} />
            <Route path="media" element={<Lazy el={<MediaLibraryPage />} />} />
            <Route path="profile" element={<Lazy el={<ProfilePage />} />} />
            <Route path="settings" element={<Lazy el={<SettingsPage />} />} />
            <Route path="analytics" element={<Lazy el={<AnalyticsPage />} />} />
            <Route path="backup" element={<Lazy el={<BackupPage />} />} />
            <Route path=":entity" element={<Lazy el={<EntityList />} />} />
            <Route path=":entity/:id" element={<Lazy el={<EntityEditor />} />} />
            <Route path="*" element={<Lazy el={<NotFound />} />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </AuthProvider>
  );
}

function Lazy({ el }: { el: React.ReactNode }) {
  const location = useLocation();
  return (
    <ErrorBoundary resetKey={location.pathname}>
      <Suspense fallback={<LoadingState className="min-h-64" />}>{el}</Suspense>
    </ErrorBoundary>
  );
}
