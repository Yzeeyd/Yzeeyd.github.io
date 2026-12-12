import { lazy, Suspense } from 'react';
import { Route, Routes, type Location } from 'react-router';
import { LoadingState } from '@/components/ui/Primitives';
import { ErrorBoundary } from '@/components/ErrorBoundary';

const AboutApp = lazy(() => import('@/apps/about/AboutApp'));
const ProjectsApp = lazy(() => import('@/apps/projects/ProjectsApp'));
const ProjectDetailApp = lazy(() => import('@/apps/projects/ProjectDetailApp'));
const PlaygroundApp = lazy(() => import('@/apps/playground/PlaygroundApp'));
const DemoApp = lazy(() => import('@/apps/playground/DemoApp'));
const VisionLabApp = lazy(() => import('@/apps/vision/VisionLabApp'));
const CertificationsApp = lazy(() => import('@/apps/certifications/CertificationsApp'));
const CareerApp = lazy(() => import('@/apps/career/CareerApp'));
const RoadmapApp = lazy(() => import('@/apps/roadmap/RoadmapApp'));
const BlogApp = lazy(() => import('@/apps/blog/BlogApp'));
const PostApp = lazy(() => import('@/apps/blog/PostApp'));
const TerminalApp = lazy(() => import('@/apps/terminal/TerminalApp'));
const ContactApp = lazy(() => import('@/apps/contact/ContactApp'));
const SystemApp = lazy(() => import('@/apps/system/SystemApp'));
const NotFoundApp = lazy(() => import('@/apps/NotFoundApp'));

/**
 * In-window routing. Each OS window renders this with its own `location`,
 * so several apps can be open at once while the browser URL reflects the
 * focused window (deep links, back button and sharing keep working).
 */
export function AppRoutes({ location }: { location: Partial<Location> | string }) {
  const key = typeof location === 'string' ? location : location.pathname;
  return (
    <ErrorBoundary resetKey={key}>
      <Suspense fallback={<LoadingState />}>
        <Routes location={location}>
          <Route path="/about" element={<AboutApp />} />
          <Route path="/projects" element={<ProjectsApp />} />
          <Route path="/projects/:slug" element={<ProjectDetailApp />} />
          <Route path="/playground" element={<PlaygroundApp />} />
          <Route path="/playground/:slug" element={<DemoApp />} />
          <Route path="/vision" element={<VisionLabApp />} />
          <Route path="/certifications" element={<CertificationsApp />} />
          <Route path="/skills" element={<CareerApp tab="skills" />} />
          <Route path="/experience" element={<CareerApp tab="experience" />} />
          <Route path="/education" element={<CareerApp tab="education" />} />
          <Route path="/roadmap" element={<RoadmapApp />} />
          <Route path="/blog" element={<BlogApp />} />
          <Route path="/blog/:slug" element={<PostApp />} />
          <Route path="/terminal" element={<TerminalApp />} />
          <Route path="/contact" element={<ContactApp />} />
          <Route path="/system" element={<SystemApp />} />
          <Route path="*" element={<NotFoundApp />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
