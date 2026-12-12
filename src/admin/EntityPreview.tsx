import { useQuery } from '@tanstack/react-query';
import { ProjectView } from '@/apps/projects/ProjectView';
import { PostView } from '@/apps/blog/PostView';
import { DemoView } from '@/apps/playground/DemoView';
import type { AiDemo, Post, Project, ProjectMedia } from '@/types/content';
import { adminKeys, check, db } from './data';
import type { Values } from './Fields';

/**
 * Renders a draft with the exact components the public site uses, so the
 * preview is faithful. Data comes from the editor's unsaved form state.
 */
function withRowDefaults<T>(values: Values, id?: string): T {
  const now = new Date().toISOString();
  return { id: id ?? 'preview', created_at: now, updated_at: now, published_at: values.published_at ?? now, ...values } as T;
}

function estimateMinutes(values: Values): number {
  const words = (s: unknown) => (typeof s === 'string' && s.trim() ? s.trim().split(/\s+/).length : 0);
  return Math.min(600, Math.max(1, Math.ceil(Math.max(words(values.body_en), words(values.body_ar)) / 200)));
}

export default function EntityPreview({ kind, values, id }: { kind: 'project' | 'post' | 'demo'; values: Values; id?: string }) {
  const media = useQuery({
    queryKey: adminKeys.projectMedia(id ?? 'none'),
    enabled: kind === 'project' && !!id,
    queryFn: async () => check(await db().from('project_media').select('*').eq('project_id', id!).order('sort_order')) as ProjectMedia[],
  });

  return (
    <div className="@container bg-bg">
      {kind === 'project' && <ProjectView detail={{ project: withRowDefaults<Project>(values, id), media: media.data ?? [], demos: [] }} preview />}
      {kind === 'post' && <PostView post={withRowDefaults<Post>({ ...values, reading_minutes: estimateMinutes(values) }, id)} preview />}
      {kind === 'demo' && <DemoView demo={withRowDefaults<AiDemo>(values, id)} preview />}
    </div>
  );
}
