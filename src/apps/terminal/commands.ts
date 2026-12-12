import type { Locale } from '@/i18n';
import type {
  AiDemo,
  Certification,
  Education,
  Experience,
  PostSummary,
  Profile,
  ProjectSummary,
  RoadmapItem,
  SiteSettings,
} from '@/types/content';
import type { SkillsData } from '@/data/public';
import { l } from '@/lib/localize';
import { markdownToText } from '@/lib/markdown';
import { APPS } from '@/os/apps';

export type Line =
  | { kind: 'cmd' | 'out' | 'err' | 'muted' | 'accent' | 'heading'; text: string }
  | { kind: 'link'; text: string; to: string; external?: boolean };

export interface TerminalData {
  profile: () => Promise<Profile | null>;
  settings: () => Promise<SiteSettings | null>;
  projects: () => Promise<ProjectSummary[]>;
  posts: () => Promise<PostSummary[]>;
  certifications: () => Promise<Certification[]>;
  skills: () => Promise<SkillsData>;
  experiences: () => Promise<Experience[]>;
  education: () => Promise<Education[]>;
  roadmap: () => Promise<RoadmapItem[]>;
  demos: () => Promise<AiDemo[]>;
}

export interface TerminalContext {
  locale: Locale;
  data: TerminalData;
  navigate: (to: string) => void;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  setLocale: (locale: Locale) => void;
  history: string[];
  cvUrl: () => Promise<string | null>;
  env: { version: string; commit: string; theme: string };
}

export interface Command {
  name: string;
  aliases?: string[];
  usage?: string;
  summary: { en: string; ar: string };
  run: (args: string[], ctx: TerminalContext) => Promise<Line[]> | Line[];
}

const out = (text: string): Line => ({ kind: 'out', text });
const muted = (text: string): Line => ({ kind: 'muted', text });
const err = (text: string): Line => ({ kind: 'err', text });
const heading = (text: string): Line => ({ kind: 'heading', text });
const link = (text: string, to: string, external = false): Line => ({ kind: 'link', text, to, external });

/** Split a command line into words, honouring "double" and 'single' quotes. */
export function tokenize(input: string): string[] {
  const tokens: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input)) !== null) tokens.push(m[1] ?? m[2] ?? m[3] ?? '');
  return tokens;
}

function pad(s: string, n: number) {
  return s.length >= n ? `${s} ` : s + ' '.repeat(n - s.length);
}

function range(ctxLocale: Locale, start: string | null, end: string | null) {
  const fmt = (d: string | null) =>
    d ? new Intl.DateTimeFormat(ctxLocale === 'ar' ? 'ar-u-ca-gregory-nu-latn' : 'en-GB', { year: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`)) : '';
  return `${fmt(start) || '…'} – ${end ? fmt(end) : ctxLocale === 'ar' ? 'حتى الآن' : 'present'}`;
}

export const COMMANDS: Command[] = [
  {
    name: 'help',
    usage: 'help [command]',
    summary: { en: 'List commands or describe one', ar: 'عرض الأوامر أو شرح أمر' },
    run: (args, ctx) => {
      if (args[0]) {
        const c = findCommand(args[0]);
        if (!c) return [err(`help: no such command: ${args[0]}`)];
        return [out(c.usage ?? c.name), muted(c.summary[ctx.locale]), ...(c.aliases?.length ? [muted(`aliases: ${c.aliases.join(', ')}`)] : [])];
      }
      return [
        heading(ctx.locale === 'ar' ? 'الأوامر المتاحة' : 'Available commands'),
        ...COMMANDS.filter((c) => !c.name.startsWith('_')).map((c) => out(`${pad(c.usage ?? c.name, 24)}${c.summary[ctx.locale]}`)),
      ];
    },
  },
  {
    name: 'whoami',
    summary: { en: 'Who runs this system', ar: 'من يدير هذا النظام' },
    run: async (_a, ctx) => {
      const p = await ctx.data.profile();
      if (!p) return [err('profile not found')];
      return [
        { kind: 'accent', text: l(p, 'full_name', ctx.locale) },
        out(l(p, 'headline', ctx.locale)),
        ...(l(p, 'location', ctx.locale) ? [muted(l(p, 'location', ctx.locale))] : []),
        ...(p.open_to_work ? [muted(ctx.locale === 'ar' ? '● متاح للفرص' : '● open to opportunities')] : []),
      ];
    },
  },
  {
    name: 'about',
    summary: { en: 'Short biography', ar: 'نبذة مختصرة' },
    run: async (_a, ctx) => {
      const p = await ctx.data.profile();
      const bio = markdownToText(l(p, 'bio', ctx.locale), 1200);
      return bio ? [out(bio), link('→ /about', '/about')] : [muted('(no biography published yet)')];
    },
  },
  {
    name: 'ls',
    usage: 'ls',
    summary: { en: 'List apps (directories)', ar: 'عرض التطبيقات' },
    run: () => APPS.map((a) => link(`${a.path.slice(1)}/`, a.path)),
  },
  {
    name: 'projects',
    usage: 'projects [tech]',
    summary: { en: 'List projects, optionally by technology', ar: 'عرض المشاريع، مع تصفية حسب التقنية' },
    run: async (args, ctx) => {
      const all = await ctx.data.projects();
      const tech = args.join(' ').toLowerCase();
      const list = tech ? all.filter((p) => p.technologies.some((t) => t.toLowerCase().includes(tech))) : all;
      if (list.length === 0) return [muted(tech ? `no projects using "${tech}"` : '(no projects published yet)')];
      return list.map((p) => link(`${p.featured ? '★ ' : '  '}${pad(p.slug, 28)}${l(p, 'title', ctx.locale)}`, `/projects/${p.slug}`));
    },
  },
  {
    name: 'project',
    usage: 'project <slug>',
    summary: { en: 'Show a project summary', ar: 'ملخص مشروع' },
    run: async (args, ctx) => {
      if (!args[0]) return [err('usage: project <slug>')];
      const p = (await ctx.data.projects()).find((x) => x.slug === args[0]);
      if (!p) return [err(`project not found: ${args[0]}`)];
      return [
        { kind: 'accent', text: l(p, 'title', ctx.locale) },
        out(l(p, 'summary', ctx.locale)),
        ...(p.technologies.length ? [muted(`stack: ${p.technologies.join(', ')}`)] : []),
        ...(p.github_url ? [link(`github: ${p.github_url}`, p.github_url, true)] : []),
        ...(p.demo_url ? [link(`demo:   ${p.demo_url}`, p.demo_url, true)] : []),
        link(`→ /projects/${p.slug}`, `/projects/${p.slug}`),
      ];
    },
  },
  {
    name: 'skills',
    summary: { en: 'Skills by category', ar: 'المهارات حسب التصنيف' },
    run: async (_a, ctx) => {
      const { categories, skills } = await ctx.data.skills();
      if (skills.length === 0) return [muted('(no skills published yet)')];
      const lines: Line[] = [];
      for (const c of [...categories, null]) {
        const items = skills.filter((s) => (c ? s.category_id === c.id : !categories.some((x) => x.id === s.category_id)));
        if (!items.length) continue;
        lines.push(heading(c ? l(c, 'name', ctx.locale) : ctx.locale === 'ar' ? 'أخرى' : 'Other'));
        lines.push(out(`  ${items.map((s) => l(s, 'name', ctx.locale)).join(' · ')}`));
      }
      return lines;
    },
  },
  {
    name: 'experience',
    aliases: ['exp'],
    summary: { en: 'Work and research experience', ar: 'الخبرات العملية والبحثية' },
    run: async (_a, ctx) => {
      const list = await ctx.data.experiences();
      if (!list.length) return [muted('(no experience published yet)')];
      return list.flatMap((e) => [out(`${l(e, 'role', ctx.locale)} @ ${l(e, 'organization', ctx.locale)}`), muted(`  ${range(ctx.locale, e.started_on, e.ended_on)}`)]);
    },
  },
  {
    name: 'education',
    aliases: ['edu'],
    summary: { en: 'Education', ar: 'التعليم' },
    run: async (_a, ctx) => {
      const list = await ctx.data.education();
      if (!list.length) return [muted('(no education published yet)')];
      return list.flatMap((e) => [
        out(`${l(e, 'degree', ctx.locale)}${l(e, 'field', ctx.locale) ? `, ${l(e, 'field', ctx.locale)}` : ''}`),
        muted(`  ${l(e, 'institution', ctx.locale)} · ${range(ctx.locale, e.started_on, e.ended_on)}`),
      ]);
    },
  },
  {
    name: 'certs',
    aliases: ['certifications'],
    summary: { en: 'Certifications with verification links', ar: 'الشهادات وروابط التحقق' },
    run: async (_a, ctx) => {
      const list = await ctx.data.certifications();
      if (!list.length) return [muted('(no certifications published yet)')];
      return list.flatMap((c) => [
        out(`${l(c, 'name', ctx.locale)} — ${l(c, 'issuer', ctx.locale)}`),
        ...(c.verification_url ? [link(`  verify: ${c.verification_url}`, c.verification_url, true)] : []),
      ]);
    },
  },
  {
    name: 'roadmap',
    summary: { en: 'Career and learning roadmap', ar: 'خارطة الطريق' },
    run: async (_a, ctx) => {
      const list = await ctx.data.roadmap();
      if (!list.length) return [muted('(roadmap not published yet)')];
      const icon = { completed: '[x]', in_progress: '[~]', planned: '[ ]' } as const;
      return list.map((r) => out(`${icon[r.progress]} ${l(r, 'title', ctx.locale)}`));
    },
  },
  {
    name: 'blog',
    aliases: ['posts'],
    summary: { en: 'List articles', ar: 'عرض المقالات' },
    run: async (_a, ctx) => {
      const list = await ctx.data.posts();
      if (!list.length) return [muted('(no articles published yet)')];
      return list.map((p) => link(`${pad((p.published_at ?? '').slice(0, 10), 12)}${l(p, 'title', ctx.locale)}`, `/blog/${p.slug}`));
    },
  },
  {
    name: 'read',
    usage: 'read <slug>',
    summary: { en: 'Open an article', ar: 'فتح مقال' },
    run: async (args, ctx) => {
      const post = (await ctx.data.posts()).find((p) => p.slug === args[0]);
      if (!post) return [err(`article not found: ${args[0] ?? ''}`)];
      ctx.navigate(`/blog/${post.slug}`);
      return [muted(`opening /blog/${post.slug}`)];
    },
  },
  {
    name: 'demos',
    summary: { en: 'List AI demos', ar: 'عرض عروض الذكاء الاصطناعي' },
    run: async (_a, ctx) => {
      const list = await ctx.data.demos();
      if (!list.length) return [muted('(no AI demos published yet)')];
      return list.map((d) => link(`${pad(d.runner, 20)}${l(d, 'title', ctx.locale)}`, `/playground/${d.slug}`));
    },
  },
  {
    name: 'open',
    usage: 'open <app|project|article>',
    summary: { en: 'Open an app, project or article', ar: 'فتح تطبيق أو مشروع أو مقال' },
    run: async (args, ctx) => {
      const target = (args[0] ?? '').replace(/^\/+|\/+$/g, '').toLowerCase();
      if (!target) return [err('usage: open <app|project|article>')];
      const app = APPS.find((a) => a.id === target || a.path.slice(1) === target);
      if (app) {
        ctx.navigate(app.path);
        return [muted(`launching ${app.path}`)];
      }
      if ((await ctx.data.projects()).some((p) => p.slug === target)) {
        ctx.navigate(`/projects/${target}`);
        return [muted(`opening /projects/${target}`)];
      }
      if ((await ctx.data.posts()).some((p) => p.slug === target)) {
        ctx.navigate(`/blog/${target}`);
        return [muted(`opening /blog/${target}`)];
      }
      return [err(`open: nothing named "${target}"`)];
    },
  },
  {
    name: 'cv',
    aliases: ['resume'],
    summary: { en: 'Download the CV', ar: 'تنزيل السيرة الذاتية' },
    run: async (_a, ctx) => {
      const url = await ctx.cvUrl();
      return url ? [link('CV (PDF) ↗', url, true)] : [muted('(no CV uploaded yet)')];
    },
  },
  {
    name: 'contact',
    aliases: ['social'],
    summary: { en: 'Contact details and profiles', ar: 'بيانات التواصل والحسابات' },
    run: async (_a, ctx) => {
      const p = await ctx.data.profile();
      if (!p) return [muted('(no contact details)')];
      const rows: [string, string | null][] = [
        ['email', p.public_email ? `mailto:${p.public_email}` : null],
        ['github', p.github_url],
        ['linkedin', p.linkedin_url],
        ['website', p.website_url],
        ['kaggle', p.kaggle_url],
        ['huggingface', p.huggingface_url],
        ['scholar', p.scholar_url],
      ];
      const lines = rows.filter((r): r is [string, string] => !!r[1]).map(([k, v]) => link(`${pad(k, 12)}${v.replace(/^mailto:/, '')}`, v, true));
      return lines.length ? lines : [muted('(no contact details published yet)')];
    },
  },
  {
    name: 'theme',
    usage: 'theme [dark|light|system]',
    summary: { en: 'Change the colour theme', ar: 'تغيير المظهر' },
    run: (args, ctx) => {
      const v = args[0];
      if (v !== 'dark' && v !== 'light' && v !== 'system') return [out(`current: ${ctx.env.theme}`), muted('usage: theme dark|light|system')];
      ctx.setTheme(v);
      return [muted(`theme → ${v}`)];
    },
  },
  {
    name: 'lang',
    usage: 'lang [en|ar]',
    summary: { en: 'Change the interface language', ar: 'تغيير لغة الواجهة' },
    run: (args, ctx) => {
      const v = args[0];
      if (v !== 'en' && v !== 'ar') return [out(`current: ${ctx.locale}`), muted('usage: lang en|ar')];
      ctx.setLocale(v);
      return [muted(`language → ${v}`)];
    },
  },
  {
    name: 'recruiter',
    summary: { en: 'Open recruiter mode', ar: 'فتح وضع مسؤول التوظيف' },
    run: (_a, ctx) => {
      ctx.navigate('/recruiter');
      return [muted('opening /recruiter')];
    },
  },
  {
    name: 'sysinfo',
    aliases: ['neofetch', 'uname'],
    summary: { en: 'System information (real values)', ar: 'معلومات النظام (قيم حقيقية)' },
    run: async (_a, ctx) => {
      const [settings, projects, posts, certs, demos] = await Promise.all([
        ctx.data.settings(),
        ctx.data.projects(),
        ctx.data.posts(),
        ctx.data.certifications(),
        ctx.data.demos(),
      ]);
      const nav = typeof navigator !== 'undefined' ? navigator : undefined;
      return [
        { kind: 'accent', text: l(settings, 'site_name', ctx.locale) || 'YAZEED AI OS' },
        out(`version     ${ctx.env.version} (${ctx.env.commit.slice(0, 7)})`),
        out(`content     ${projects.length} projects · ${posts.length} articles · ${certs.length} certifications · ${demos.length} AI demos`),
        out(`locale      ${ctx.locale}   theme ${ctx.env.theme}`),
        out(`cpu cores   ${nav?.hardwareConcurrency ?? 'unknown'} (reported by your browser)`),
        out(`webassembly ${typeof WebAssembly === 'object' ? 'available' : 'unavailable'}`),
      ];
    },
  },
  {
    name: 'history',
    summary: { en: 'Command history', ar: 'سجل الأوامر' },
    run: (_a, ctx) => (ctx.history.length ? ctx.history.map((h, i) => out(`${String(i + 1).padStart(3)}  ${h}`)) : [muted('(empty)')]),
  },
  {
    name: 'date',
    summary: { en: 'Current date and time', ar: 'التاريخ والوقت الحاليان' },
    run: () => [out(new Date().toString())],
  },
  {
    name: 'echo',
    usage: 'echo <text>',
    summary: { en: 'Print text', ar: 'طباعة نص' },
    run: (args) => [out(args.join(' '))],
  },
  {
    name: 'clear',
    aliases: ['cls'],
    summary: { en: 'Clear the screen (Ctrl+L)', ar: 'مسح الشاشة (Ctrl+L)' },
    run: () => [],
  },
  {
    name: 'sudo',
    summary: { en: 'Try it', ar: 'جرّبه' },
    run: (_a, ctx) => [
      err(ctx.locale === 'ar' ? 'تم رفض الإذن.' : 'Permission denied.'),
      muted(
        ctx.locale === 'ar'
          ? 'الصلاحيات تُفرض في قاعدة البيانات عبر سياسات أمان الصفوف (RLS)، وليس في الطرفية.'
          : 'Authorization is enforced by database Row Level Security, not by this terminal.',
      ),
    ],
  },
  {
    name: 'exit',
    summary: { en: 'Close the terminal', ar: 'إغلاق الطرفية' },
    run: (_a, ctx) => {
      ctx.navigate('/');
      return [];
    },
  },
];

export function findCommand(name: string): Command | undefined {
  const n = name.toLowerCase();
  return COMMANDS.find((c) => c.name === n || c.aliases?.includes(n));
}

/** Tab completion for the command word, or for slugs after open/project/read. */
export function complete(input: string, slugs: { projects: string[]; posts: string[] }): string[] {
  const endsWithSpace = /\s$/.test(input);
  const parts = tokenize(input);
  if (parts.length === 0) return [];
  if (parts.length === 1 && !endsWithSpace) {
    const names = COMMANDS.flatMap((c) => [c.name, ...(c.aliases ?? [])]);
    return names.filter((n) => n.startsWith(parts[0]!.toLowerCase())).sort();
  }
  const cmd = findCommand(parts[0]!)?.name;
  const partial = endsWithSpace ? '' : (parts[parts.length - 1] ?? '');
  let pool: string[] = [];
  if (cmd === 'project') pool = slugs.projects;
  else if (cmd === 'read') pool = slugs.posts;
  else if (cmd === 'open') pool = [...APPS.map((a) => a.id), ...slugs.projects, ...slugs.posts];
  else if (cmd === 'theme') pool = ['dark', 'light', 'system'];
  else if (cmd === 'lang') pool = ['en', 'ar'];
  else if (cmd === 'help') pool = COMMANDS.map((c) => c.name);
  return [...new Set(pool)].filter((s) => s.startsWith(partial)).sort();
}

export async function runCommandLine(line: string, ctx: TerminalContext): Promise<{ lines: Line[]; clear: boolean }> {
  const [name, ...args] = tokenize(line.trim());
  if (!name) return { lines: [], clear: false };
  const cmd = findCommand(name);
  if (!cmd) return { lines: [err(`command not found: ${name}. Type "help".`)], clear: false };
  try {
    const lines = await cmd.run(args, ctx);
    return { lines, clear: cmd.name === 'clear' };
  } catch (e) {
    return { lines: [err(`${cmd.name}: ${e instanceof Error ? e.message : 'failed'}`)], clear: false };
  }
}
