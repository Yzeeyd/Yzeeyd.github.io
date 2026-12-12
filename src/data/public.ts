/**
 * Public read API. Every query explicitly filters to published, already-live
 * rows so that an administrator browsing the public site while signed in sees
 * exactly what visitors see (RLS would otherwise also return drafts to them).
 * Drafts are only ever loaded by the admin preview (src/admin/preview).
 */
import { useQuery } from '@tanstack/react-query';
import { getSupabase } from '@/lib/supabase';
import type {
  AiDemo,
  Certification,
  Education,
  Experience,
  PostSummary,
  Post,
  Profile,
  Project,
  ProjectMedia,
  ProjectSummary,
  RoadmapItem,
  SiteSettings,
  Skill,
  SkillCategory,
} from '@/types/content';

const STALE = 60_000;

export const PROJECT_LIST_COLUMNS =
  'id,slug,status,featured,sort_order,title_en,title_ar,summary_en,summary_ar,role_en,role_ar,category,technologies,tags,github_url,demo_url,cover_image_path,cover_alt_en,cover_alt_ar,architecture_image_path,metrics,started_on,completed_on,published_at,created_at,updated_at';
export const POST_LIST_COLUMNS =
  'id,slug,status,featured,title_en,title_ar,excerpt_en,excerpt_ar,cover_image_path,cover_alt_en,cover_alt_ar,tags,reading_minutes,published_at,created_at,updated_at';

function nowIso() {
  return new Date().toISOString();
}

/** Throw Supabase errors so React Query surfaces them as error states. */
function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export const queryKeys = {
  profile: ['public', 'profile'] as const,
  settings: ['public', 'settings'] as const,
  projects: ['public', 'projects'] as const,
  project: (slug: string) => ['public', 'project', slug] as const,
  certifications: ['public', 'certifications'] as const,
  skills: ['public', 'skills'] as const,
  experiences: ['public', 'experiences'] as const,
  education: ['public', 'education'] as const,
  roadmap: ['public', 'roadmap'] as const,
  posts: ['public', 'posts'] as const,
  post: (slug: string) => ['public', 'post', slug] as const,
  demos: ['public', 'demos'] as const,
  demo: (slug: string) => ['public', 'demo', slug] as const,
};

// ------------------------------------------------------------- fetchers ---
export async function fetchProfile(): Promise<Profile | null> {
  return unwrap(await getSupabase().from('profile').select('*').eq('id', 1).maybeSingle());
}

export async function fetchSettings(): Promise<SiteSettings | null> {
  return unwrap(await getSupabase().from('site_settings').select('*').eq('id', 1).maybeSingle());
}

export async function fetchProjects(): Promise<ProjectSummary[]> {
  const res = await getSupabase()
    .from('projects')
    .select(PROJECT_LIST_COLUMNS)
    .eq('status', 'published')
    .lte('published_at', nowIso())
    .order('featured', { ascending: false })
    .order('sort_order', { ascending: true })
    .order('published_at', { ascending: false });
  return unwrap(res) as unknown as ProjectSummary[];
}

export interface ProjectDetail {
  project: Project;
  media: ProjectMedia[];
  demos: Pick<AiDemo, 'id' | 'slug' | 'title_en' | 'title_ar'>[];
}

export async function fetchProject(slug: string): Promise<ProjectDetail | null> {
  const sb = getSupabase();
  const project = unwrap<Project | null>(
    await sb.from('projects').select('*').eq('slug', slug).eq('status', 'published').lte('published_at', nowIso()).maybeSingle(),
  );
  if (!project) return null;
  const [media, demos] = await Promise.all([
    sb.from('project_media').select('*').eq('project_id', project.id).order('sort_order'),
    sb
      .from('ai_demos')
      .select('id,slug,title_en,title_ar')
      .eq('project_id', project.id)
      .eq('status', 'published')
      .lte('published_at', nowIso()),
  ]);
  return { project, media: unwrap(media) ?? [], demos: unwrap(demos) ?? [] };
}

export async function fetchCertifications(): Promise<Certification[]> {
  return unwrap(
    await getSupabase()
      .from('certifications')
      .select('*')
      .eq('status', 'published')
      .lte('published_at', nowIso())
      .order('featured', { ascending: false })
      .order('sort_order')
      .order('issued_on', { ascending: false, nullsFirst: false }),
  );
}

export interface SkillsData {
  categories: SkillCategory[];
  skills: Skill[];
}

export async function fetchSkills(): Promise<SkillsData> {
  const sb = getSupabase();
  const [categories, skills] = await Promise.all([
    sb.from('skill_categories').select('*').eq('status', 'published').lte('published_at', nowIso()).order('sort_order'),
    sb.from('skills').select('*').eq('status', 'published').lte('published_at', nowIso()).order('sort_order'),
  ]);
  return { categories: unwrap(categories) ?? [], skills: unwrap(skills) ?? [] };
}

export async function fetchExperiences(): Promise<Experience[]> {
  return unwrap(
    await getSupabase()
      .from('experiences')
      .select('*')
      .eq('status', 'published')
      .lte('published_at', nowIso())
      .order('sort_order')
      .order('started_on', { ascending: false, nullsFirst: false }),
  );
}

export async function fetchEducation(): Promise<Education[]> {
  return unwrap(
    await getSupabase()
      .from('education')
      .select('*')
      .eq('status', 'published')
      .lte('published_at', nowIso())
      .order('sort_order')
      .order('started_on', { ascending: false, nullsFirst: false }),
  );
}

export async function fetchRoadmap(): Promise<RoadmapItem[]> {
  return unwrap(
    await getSupabase()
      .from('roadmap_items')
      .select('*')
      .eq('status', 'published')
      .lte('published_at', nowIso())
      .order('sort_order')
      .order('target_date', { ascending: true, nullsFirst: false }),
  );
}

export async function fetchPosts(): Promise<PostSummary[]> {
  const res = await getSupabase()
    .from('posts')
    .select(POST_LIST_COLUMNS)
    .eq('status', 'published')
    .lte('published_at', nowIso())
    .order('published_at', { ascending: false });
  return unwrap(res) as unknown as PostSummary[];
}

export async function fetchPost(slug: string): Promise<Post | null> {
  return unwrap(
    await getSupabase().from('posts').select('*').eq('slug', slug).eq('status', 'published').lte('published_at', nowIso()).maybeSingle(),
  );
}

export async function fetchDemos(): Promise<AiDemo[]> {
  return unwrap(
    await getSupabase()
      .from('ai_demos')
      .select('*')
      .eq('status', 'published')
      .lte('published_at', nowIso())
      .order('featured', { ascending: false })
      .order('sort_order'),
  );
}

export async function fetchDemo(slug: string): Promise<AiDemo | null> {
  return unwrap(
    await getSupabase().from('ai_demos').select('*').eq('slug', slug).eq('status', 'published').lte('published_at', nowIso()).maybeSingle(),
  );
}

// ---------------------------------------------------------------- hooks ---
export const useProfile = () => useQuery({ queryKey: queryKeys.profile, queryFn: fetchProfile, staleTime: STALE });
export const useSettings = () => useQuery({ queryKey: queryKeys.settings, queryFn: fetchSettings, staleTime: STALE });
export const useProjects = () => useQuery({ queryKey: queryKeys.projects, queryFn: fetchProjects, staleTime: STALE });
export const useProject = (slug: string) =>
  useQuery({ queryKey: queryKeys.project(slug), queryFn: () => fetchProject(slug), staleTime: STALE, enabled: !!slug });
export const useCertifications = () =>
  useQuery({ queryKey: queryKeys.certifications, queryFn: fetchCertifications, staleTime: STALE });
export const useSkills = () => useQuery({ queryKey: queryKeys.skills, queryFn: fetchSkills, staleTime: STALE });
export const useExperiences = () => useQuery({ queryKey: queryKeys.experiences, queryFn: fetchExperiences, staleTime: STALE });
export const useEducation = () => useQuery({ queryKey: queryKeys.education, queryFn: fetchEducation, staleTime: STALE });
export const useRoadmap = () => useQuery({ queryKey: queryKeys.roadmap, queryFn: fetchRoadmap, staleTime: STALE });
export const usePosts = () => useQuery({ queryKey: queryKeys.posts, queryFn: fetchPosts, staleTime: STALE });
export const usePost = (slug: string) =>
  useQuery({ queryKey: queryKeys.post(slug), queryFn: () => fetchPost(slug), staleTime: STALE, enabled: !!slug });
export const useDemos = () => useQuery({ queryKey: queryKeys.demos, queryFn: fetchDemos, staleTime: STALE });
export const useDemo = (slug: string) =>
  useQuery({ queryKey: queryKeys.demo(slug), queryFn: () => fetchDemo(slug), staleTime: STALE, enabled: !!slug });
