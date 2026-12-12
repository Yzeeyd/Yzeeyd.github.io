import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  fetchCertifications,
  fetchDemos,
  fetchEducation,
  fetchExperiences,
  fetchPosts,
  fetchProfile,
  fetchProjects,
  fetchRoadmap,
  fetchSettings,
  fetchSkills,
  queryKeys,
} from '@/data/public';
import { useI18n } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { env } from '@/lib/env';
import { mediaUrl } from '@/lib/supabase';
import { useDocumentMeta } from '@/lib/seo';
import { cn } from '@/lib/utils';
import { complete, runCommandLine, type Line, type TerminalContext } from './commands';

const HISTORY_KEY = 'yaios.term-history';

export default function TerminalApp() {
  const { t, locale, setLocale } = useI18n();
  const { setTheme, resolvedTheme } = usePrefs();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [lines, setLines] = useState<Line[]>(() => [{ kind: 'muted', text: t('terminal.welcome') }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<string[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(HISTORY_KEY) ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const [cursor, setCursor] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  useDocumentMeta({ title: t('terminal.title'), path: 'terminal' });

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [lines]);

  const data = useMemo<TerminalContext['data']>(
    () => ({
      profile: () => qc.fetchQuery({ queryKey: queryKeys.profile, queryFn: fetchProfile, staleTime: 60_000 }),
      settings: () => qc.fetchQuery({ queryKey: queryKeys.settings, queryFn: fetchSettings, staleTime: 60_000 }),
      projects: () => qc.fetchQuery({ queryKey: queryKeys.projects, queryFn: fetchProjects, staleTime: 60_000 }),
      posts: () => qc.fetchQuery({ queryKey: queryKeys.posts, queryFn: fetchPosts, staleTime: 60_000 }),
      certifications: () => qc.fetchQuery({ queryKey: queryKeys.certifications, queryFn: fetchCertifications, staleTime: 60_000 }),
      skills: () => qc.fetchQuery({ queryKey: queryKeys.skills, queryFn: fetchSkills, staleTime: 60_000 }),
      experiences: () => qc.fetchQuery({ queryKey: queryKeys.experiences, queryFn: fetchExperiences, staleTime: 60_000 }),
      education: () => qc.fetchQuery({ queryKey: queryKeys.education, queryFn: fetchEducation, staleTime: 60_000 }),
      roadmap: () => qc.fetchQuery({ queryKey: queryKeys.roadmap, queryFn: fetchRoadmap, staleTime: 60_000 }),
      demos: () => qc.fetchQuery({ queryKey: queryKeys.demos, queryFn: fetchDemos, staleTime: 60_000 }),
    }),
    [qc],
  );

  const execute = useCallback(
    async (raw: string) => {
      const line = raw.trim();
      setLines((ls) => [...ls, { kind: 'cmd', text: line }]);
      if (!line) return;
      const nextHistory = [...history.filter((h) => h !== line), line].slice(-50);
      setHistory(nextHistory);
      try {
        sessionStorage.setItem(HISTORY_KEY, JSON.stringify(nextHistory));
      } catch {
        /* ignore */
      }
      setBusy(true);
      const ctx: TerminalContext = {
        locale,
        data,
        navigate: (to) => navigate(to),
        setTheme,
        setLocale,
        history: nextHistory,
        cvUrl: async () => {
          const p = await data.profile();
          const path = (locale === 'ar' ? p?.cv_path_ar : p?.cv_path_en) || p?.cv_path_en || p?.cv_path_ar;
          return path ? mediaUrl(path) : null;
        },
        env: { version: env.version, commit: env.buildCommit, theme: resolvedTheme },
      };
      const result = await runCommandLine(line, ctx);
      setBusy(false);
      setLines((ls) => (result.clear ? [] : [...ls, ...result.lines]));
    },
    [history, locale, data, navigate, setTheme, setLocale, resolvedTheme],
  );

  const onKeyDown = async (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const v = input;
      setInput('');
      setCursor(null);
      await execute(v);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!history.length) return;
      const next = cursor === null ? history.length - 1 : Math.max(0, cursor - 1);
      setCursor(next);
      setInput(history[next] ?? '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (cursor === null) return;
      const next = cursor + 1;
      if (next >= history.length) {
        setCursor(null);
        setInput('');
      } else {
        setCursor(next);
        setInput(history[next] ?? '');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const [projects, posts] = await Promise.all([data.projects().catch(() => []), data.posts().catch(() => [])]);
      const options = complete(input, { projects: projects.map((p) => p.slug), posts: posts.map((p) => p.slug) });
      if (options.length === 1) {
        const parts = input.split(/\s+/);
        parts[parts.length - 1] = options[0]!;
        setInput(`${parts.join(' ')} `);
      } else if (options.length > 1) {
        setLines((ls) => [...ls, { kind: 'cmd', text: input }, { kind: 'muted', text: options.join('  ') }]);
      }
    } else if (e.key.toLowerCase() === 'l' && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  };

  return (
    <div
      className="flex h-full min-h-[60dvh] flex-col bg-[#0b1016] font-mono text-[0.82rem] leading-6 text-[#d7e2ee] lg:min-h-0"
      dir="ltr"
      onClick={() => inputRef.current?.focus()}
    >
      <div role="log" aria-live="polite" aria-label={t('terminal.title')} className="scroll-thin flex-1 overflow-y-auto px-4 py-3">
        {lines.map((line, i) => (
          <TerminalLine key={i} line={line} />
        ))}
        {busy && <p className="text-[#7d8c9e]">{t('terminal.loading')}</p>}
        <div ref={endRef} />
      </div>
      <label className="flex items-center gap-2 border-t border-white/10 px-4 py-2.5">
        <span className="text-[#34d3a0]" aria-hidden="true">
          guest@ai-os:~$
        </span>
        <span className="sr-only">{t('terminal.inputLabel')}</span>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          autoFocus
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="send"
          className="flex-1 bg-transparent text-[#e7edf4] caret-[#34d3a0] outline-none"
        />
      </label>
    </div>
  );
}

function TerminalLine({ line }: { line: Line }) {
  if (line.kind === 'link') {
    const cls = 'block whitespace-pre-wrap text-[#7ab8ff] underline decoration-white/20 underline-offset-2 hover:decoration-[#7ab8ff]';
    return line.external ? (
      <a href={line.to} target="_blank" rel="noopener noreferrer" className={cls}>
        {line.text}
      </a>
    ) : (
      <Link to={line.to} className={cls}>
        {line.text}
      </Link>
    );
  }
  const styles = {
    cmd: 'text-[#e7edf4] before:text-[#34d3a0] before:content-["$_"]',
    out: 'text-[#d7e2ee]',
    err: 'text-[#f87171]',
    muted: 'text-[#8c9bab]',
    accent: 'font-semibold text-[#34d3a0]',
    heading: 'mt-1 font-semibold text-[#f2b84b]',
  } as const;
  return (
    <p className={cn('break-words whitespace-pre-wrap', styles[line.kind])} dir="auto">
      {line.text}
    </p>
  );
}
