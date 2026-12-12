import type { ProjectSummary } from '@/types/content';

export interface ProjectFilters {
  q: string;
  category: string;
  tech: string;
}

/** Pure filter used by the Projects Explorer (unit-tested). */
export function filterProjects(projects: ProjectSummary[], f: ProjectFilters): ProjectSummary[] {
  const q = f.q.trim().toLowerCase();
  return projects.filter((p) => {
    if (f.category && p.category !== f.category) return false;
    if (f.tech && !p.technologies.some((t) => t.toLowerCase() === f.tech.toLowerCase())) return false;
    if (!q) return true;
    const haystack = [p.title_en, p.title_ar, p.summary_en, p.summary_ar, p.category, ...p.technologies, ...p.tags].join(' ').toLowerCase();
    return q.split(/\s+/).every((word) => haystack.includes(word));
  });
}

export function facetCounts(values: string[][]): { value: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const list of values) for (const v of new Set(list.filter(Boolean))) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}
