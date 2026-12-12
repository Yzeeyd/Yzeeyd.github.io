import { facetCounts, filterProjects } from './projects/filterProjects';
import { filterPosts } from './blog/BlogApp';
import type { PostSummary, ProjectSummary } from '@/types/content';

const p = (o: Partial<ProjectSummary>) => ({ title_en: '', title_ar: '', summary_en: '', summary_ar: '', category: '', technologies: [], tags: [], ...o }) as ProjectSummary;

describe('project filters', () => {
  const list = [p({ title_en: 'Face detection', category: 'CV', technologies: ['PyTorch'] }), p({ title_en: 'Arabic sentiment', title_ar: 'تحليل المشاعر', category: 'NLP', technologies: ['Transformers'] })];
  it('filters by category, technology and multi-word search (EN and AR)', () => {
    expect(filterProjects(list, { q: '', category: 'CV', tech: '' })).toHaveLength(1);
    expect(filterProjects(list, { q: '', category: '', tech: 'pytorch' })).toHaveLength(1);
    expect(filterProjects(list, { q: 'arabic sentiment', category: '', tech: '' })).toHaveLength(1);
    expect(filterProjects(list, { q: 'المشاعر', category: '', tech: '' })).toHaveLength(1);
  });
  it('facet counts are sorted by frequency', () => {
    expect(facetCounts([['a', 'b'], ['b'], ['b', 'b']])).toEqual([
      { value: 'b', count: 3 },
      { value: 'a', count: 1 },
    ]);
  });
});

describe('post filters', () => {
  it('filters by tag and text', () => {
    const posts = [{ title_en: 'Intro to CNNs', title_ar: '', excerpt_en: '', excerpt_ar: '', tags: ['cv'] }, { title_en: 'RAG notes', title_ar: '', excerpt_en: '', excerpt_ar: '', tags: ['nlp'] }] as unknown as PostSummary[];
    expect(filterPosts(posts, '', 'nlp')).toHaveLength(1);
    expect(filterPosts(posts, 'cnn', '')).toHaveLength(1);
  });
});
