import { complete, findCommand, runCommandLine, tokenize, type TerminalContext } from './commands';

function ctx(overrides: Partial<TerminalContext> = {}): TerminalContext {
  const empty = async () => [];
  return {
    locale: 'en',
    data: {
      profile: async () => null,
      settings: async () => null,
      projects: async () => [{ slug: 'vision-lab', title_en: 'Vision Lab', title_ar: '', summary_en: 'CV', summary_ar: '', technologies: ['PyTorch'], tags: [], category: 'CV', featured: false } as never],
      posts: empty,
      certifications: empty,
      skills: async () => ({ categories: [], skills: [] }),
      experiences: empty,
      education: empty,
      roadmap: empty,
      demos: empty,
    },
    navigate: vi.fn(),
    setTheme: vi.fn(),
    setLocale: vi.fn(),
    history: [],
    cvUrl: async () => null,
    env: { version: '1.0.0', commit: 'abc1234', theme: 'dark' },
    ...overrides,
  };
}

describe('terminal', () => {
  it('tokenizes quoted arguments', () => {
    expect(tokenize(`echo "hello world" 'x y' z`)).toEqual(['echo', 'hello world', 'x y', 'z']);
  });

  it('completes command names and slugs', () => {
    expect(complete('pro', { projects: [], posts: [] })).toEqual(['project', 'projects']);
    expect(complete('project vi', { projects: ['vision-lab', 'nlp'], posts: [] })).toEqual(['vision-lab']);
  });

  it('reports unknown commands', async () => {
    const r = await runCommandLine('rm -rf /', ctx());
    expect(r.lines[0]).toMatchObject({ kind: 'err' });
  });

  it('lists projects from the data source', async () => {
    const r = await runCommandLine('projects', ctx());
    expect(JSON.stringify(r.lines)).toContain('vision-lab');
  });

  it('open navigates to apps', async () => {
    const c = ctx();
    await runCommandLine('open projects', c);
    expect(c.navigate).toHaveBeenCalledWith('/projects');
  });

  it('clear and aliases', async () => {
    expect((await runCommandLine('clear', ctx())).clear).toBe(true);
    expect(findCommand('exp')?.name).toBe('experience');
  });

  it('sudo does not pretend to grant anything', async () => {
    const r = await runCommandLine('sudo make me admin', ctx());
    expect(JSON.stringify(r.lines)).not.toMatch(/granted/i);
  });
});
