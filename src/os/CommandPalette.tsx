import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { BriefcaseBusiness, Download, FileText, FolderGit2, Languages, SunMoon } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { usePosts, useProjects } from '@/data/public';
import { useI18n } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { l } from '@/lib/localize';
import { cn } from '@/lib/utils';
import { useCv } from '@/hooks/useCv';
import { APPS } from './apps';
import { useOs } from './OsContext';

interface Item {
  id: string;
  group: 'apps' | 'projects' | 'posts' | 'actions';
  label: string;
  hint?: string;
  keywords: string;
  icon: ReactNode;
  run: () => void;
}

export function matchScore(query: string, haystack: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const h = haystack.toLowerCase();
  if (h.startsWith(q)) return 3;
  if (h.includes(` ${q}`)) return 2;
  if (h.includes(q)) return 1;
  // all query words present somewhere
  return q.split(/\s+/).every((w) => h.includes(w)) ? 0.5 : 0;
}

export function CommandPalette() {
  const { t, locale, toggleLocale } = useI18n();
  const { toggleTheme } = usePrefs();
  const os = useOs();
  const navigate = useNavigate();
  const projects = useProjects();
  const posts = usePosts();
  const cv = useCv();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const close = () => {
    os.setPaletteOpen(false);
    setQuery('');
    setActive(0);
  };

  const items = useMemo<Item[]>(() => {
    const list: Item[] = [];
    for (const app of APPS) {
      const Icon = app.icon;
      list.push({
        id: `app:${app.id}`,
        group: 'apps',
        label: t(app.title),
        hint: t(app.description),
        keywords: `${t(app.title)} ${t(app.description)} ${app.id} ${app.path}`,
        icon: <Icon className={cn('h-4 w-4', app.tile)} aria-hidden="true" />,
        run: () => os.launch(app.id),
      });
    }
    for (const p of projects.data ?? []) {
      list.push({
        id: `project:${p.slug}`,
        group: 'projects',
        label: l(p, 'title', locale),
        hint: p.technologies.slice(0, 4).join(' · '),
        keywords: `${p.title_en} ${p.title_ar} ${p.technologies.join(' ')} ${p.tags.join(' ')} ${p.category}`,
        icon: <FolderGit2 className="h-4 w-4 text-signal" aria-hidden="true" />,
        run: () => navigate(`/projects/${p.slug}`),
      });
    }
    for (const p of posts.data ?? []) {
      list.push({
        id: `post:${p.slug}`,
        group: 'posts',
        label: l(p, 'title', locale),
        hint: p.tags.slice(0, 3).join(' · '),
        keywords: `${p.title_en} ${p.title_ar} ${p.tags.join(' ')}`,
        icon: <FileText className="h-4 w-4 text-info" aria-hidden="true" />,
        run: () => navigate(`/blog/${p.slug}`),
      });
    }
    list.push(
      {
        id: 'action:recruiter',
        group: 'actions',
        label: t('os.recruiterMode'),
        keywords: 'recruiter hire resume cv',
        icon: <BriefcaseBusiness className="h-4 w-4 text-accent" aria-hidden="true" />,
        run: () => navigate('/recruiter'),
      },
      {
        id: 'action:theme',
        group: 'actions',
        label: t('os.action.toggleTheme'),
        keywords: 'theme dark light mode',
        icon: <SunMoon className="h-4 w-4" aria-hidden="true" />,
        run: toggleTheme,
      },
      {
        id: 'action:lang',
        group: 'actions',
        label: t('os.action.toggleLanguage'),
        keywords: 'language arabic english عربي',
        icon: <Languages className="h-4 w-4" aria-hidden="true" />,
        run: toggleLocale,
      },
    );
    if (cv.url) {
      const url = cv.url;
      list.push({
        id: 'action:cv',
        group: 'actions',
        label: t('os.action.downloadCv'),
        keywords: 'cv resume download pdf',
        icon: <Download className="h-4 w-4" aria-hidden="true" />,
        run: () => {
          cv.onDownload();
          window.open(url, '_blank', 'noopener');
        },
      });
    }
    return list;
  }, [t, locale, projects.data, posts.data, cv, os, navigate, toggleTheme, toggleLocale]);

  const results = useMemo(() => {
    return items
      .map((item) => ({ item, score: matchScore(query, `${item.label} ${item.keywords}`) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => (query ? b.score - a.score : 0))
      .slice(0, 30)
      .map((r) => r.item);
  }, [items, query]);

  useEffect(() => setActive(0), [query]);

  const runItem = (item: Item | undefined) => {
    if (!item) return;
    close();
    item.run();
  };

  const groups: Item['group'][] = ['apps', 'projects', 'posts', 'actions'];
  const groupLabel = { apps: t('os.group.apps'), projects: t('os.group.projects'), posts: t('os.group.posts'), actions: t('os.group.actions') };
  const activeId = results[active] ? `${listId}-${results[active].id}` : undefined;

  return (
    <Dialog open={os.paletteOpen} onClose={close} title={t('os.commandPalette')} hideTitle initialFocusRef={inputRef} className="max-w-xl">
      <div className="border-b border-line p-3">
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(results.length - 1, a + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              runItem(results[active]);
            }
          }}
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={activeId}
          aria-autocomplete="list"
          aria-label={t('os.commandPalette')}
          placeholder={t('os.commandPlaceholder')}
          className="h-11 w-full bg-transparent px-2 text-base text-fg placeholder:text-fg-subtle focus:outline-none"
        />
      </div>
      <ul id={listId} role="listbox" aria-label={t('os.commandPalette')} className="scroll-thin max-h-[50vh] overflow-y-auto p-2">
        {results.length === 0 && <li className="p-6 text-center text-sm text-fg-muted">{t('os.commandEmpty')}</li>}
        {groups.map((g) => {
          const groupItems = results.filter((r) => r.group === g);
          if (groupItems.length === 0) return null;
          return (
            <li key={g} role="presentation">
              <p className="label-mono px-2 pt-2 pb-1" aria-hidden="true">
                {groupLabel[g]}
              </p>
              <ul role="group" aria-label={groupLabel[g]}>
                {groupItems.map((item) => {
                  const idx = results.indexOf(item);
                  return (
                    <li
                      key={item.id}
                      id={`${listId}-${item.id}`}
                      role="option"
                      aria-selected={idx === active}
                      onMouseEnter={() => setActive(idx)}
                      onClick={() => runItem(item)}
                      className={cn(
                        'flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm',
                        idx === active ? 'bg-accent-soft text-fg' : 'text-fg-muted',
                      )}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface">{item.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-fg">{item.label}</span>
                        {item.hint && <span className="block truncate text-xs text-fg-subtle">{item.hint}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-line px-4 py-2 text-[0.7rem] text-fg-subtle">{t('os.commandHint')}</p>
    </Dialog>
  );
}
