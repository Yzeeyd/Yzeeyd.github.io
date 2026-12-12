import { ENTITIES, getEntity } from './entities';
import { effectiveStatus, isAssetUrl, isHost, isHttpsUrl, isSlug, isStoragePath, normaliseForSave, validateEntity } from './validation';

const projects = getEntity('projects')!;

describe('field validators', () => {
  it.each([
    ['https://github.com/x/y', true],
    ['http://example.com', false],
    ['javascript:alert(1)', false],
    ['https://', false],
  ])('isHttpsUrl(%s) = %s', (v, ok) => expect(isHttpsUrl(v)).toBe(ok));

  it('isAssetUrl accepts site paths but not protocol-relative URLs', () => {
    expect(isAssetUrl('/models/mnist-mlp/model.onnx')).toBe(true);
    expect(isAssetUrl('//evil.example/x')).toBe(false);
  });

  it('isSlug / isHost / isStoragePath', () => {
    expect(isSlug('my-project-2')).toBe(true);
    expect(isSlug('My Project')).toBe(false);
    expect(isHost('huggingface.co')).toBe(true);
    expect(isHost('https://hf.space')).toBe(false);
    expect(isStoragePath('projects/2026/a.png')).toBe(true);
    expect(isStoragePath('../etc/passwd')).toBe(false);
  });
});

describe('validateEntity', () => {
  it('requires a title in at least one language and a slug', () => {
    const errors = validateEntity(projects, { title_en: '', title_ar: '', slug: '' }, 'en');
    expect(errors.title_en).toMatch(/at least one language/);
    expect(errors.slug).toBeDefined();
  });

  it('accepts an Arabic-only title', () => {
    const errors = validateEntity(projects, { title_en: '', title_ar: 'مشروع', slug: 'p', technologies: [], tags: [], metrics: [] }, 'en');
    expect(errors).toEqual({});
  });

  it('flags non-https links, bad dates and empty metric values', () => {
    const errors = validateEntity(
      projects,
      { title_en: 'x', slug: 'x', github_url: 'http://insecure', started_on: '2026-05-01', completed_on: '2026-01-01', metrics: [{ label_en: 'Acc', value: '' }] },
      'en',
    );
    expect(errors.github_url).toBeDefined();
    expect(errors.completed_on).toBeDefined();
    expect(errors.metrics).toBeDefined();
  });

  it('enforces maximum lengths matching the database', () => {
    const errors = validateEntity(projects, { title_en: 'x'.repeat(161), slug: 'x' }, 'en');
    expect(errors.title_en).toMatch(/max 160/);
  });

  it('every entity config only references bilingual columns once', () => {
    for (const e of ENTITIES) {
      const names = e.sections.flatMap((s) => s.fields.map((f) => f.name));
      expect(new Set(names).size, e.key).toBe(names.length);
    }
  });
});

describe('normaliseForSave', () => {
  it('trims text, nulls empty optional values and cleans tags', () => {
    const out = normaliseForSave(projects, { title_en: '  Hi  ', github_url: '', technologies: [' PyTorch ', ''], featured: undefined, published_at: '' });
    expect(out.title_en).toBe('Hi');
    expect(out.github_url).toBeNull();
    expect(out.technologies).toEqual(['PyTorch']);
    expect(out.featured).toBe(false);
    expect(out.published_at).toBeNull();
  });
});

describe('effectiveStatus', () => {
  it('reports scheduled for future publication dates', () => {
    const now = Date.parse('2026-12-12T00:00:00Z');
    expect(effectiveStatus({ status: 'published', published_at: '2027-01-01T00:00:00Z' }, now)).toBe('scheduled');
    expect(effectiveStatus({ status: 'published', published_at: '2026-01-01T00:00:00Z' }, now)).toBe('published');
    expect(effectiveStatus({ status: 'draft' }, now)).toBe('draft');
  });
});
