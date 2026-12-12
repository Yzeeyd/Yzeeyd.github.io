import { NavLink } from 'react-router';
import { Briefcase } from 'lucide-react';
import { useEducation, useExperiences, useSkills } from '@/data/public';
import { useI18n, type MessageKey } from '@/i18n';
import { localize, langProps, l } from '@/lib/localize';
import { useDocumentMeta } from '@/lib/seo';
import { cn } from '@/lib/utils';
import type { Skill, SkillCategory, SkillLevel } from '@/types/content';
import { AppPage } from '@/components/AppPage';
import { T } from '@/components/ui/Content';
import { TMarkdown } from '@/components/ui/Markdown';
import { Badge, EmptyState, QueryView } from '@/components/ui/Primitives';
import { EducationList } from './EducationList';

type Tab = 'skills' | 'experience' | 'education';
const TABS: { id: Tab; path: string; label: MessageKey }[] = [
  { id: 'skills', path: '/skills', label: 'career.skills' },
  { id: 'experience', path: '/experience', label: 'career.experience' },
  { id: 'education', path: '/education', label: 'career.education' },
];

export default function CareerApp({ tab }: { tab: Tab }) {
  const { t } = useI18n();
  const current = TABS.find((x) => x.id === tab)!;
  useDocumentMeta({ title: t(current.label), path: current.path.slice(1) });

  return (
    <AppPage title={t('app.career')}>
      <nav aria-label={t('app.career')} className="mb-5 flex gap-1 border-b border-line">
        {TABS.map((x) => (
          <NavLink
            key={x.id}
            to={x.path}
            replace
            className={({ isActive }) =>
              cn(
                '-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                isActive || x.id === tab ? 'border-accent text-fg' : 'border-transparent text-fg-muted hover:text-fg',
              )
            }
            aria-current={x.id === tab ? 'page' : undefined}
          >
            {t(x.label)}
          </NavLink>
        ))}
      </nav>
      {tab === 'skills' && <SkillsPanel />}
      {tab === 'experience' && <ExperiencePanel />}
      {tab === 'education' && <EducationPanel />}
    </AppPage>
  );
}

const LEVEL_DOTS: Record<SkillLevel, number> = { familiar: 1, proficient: 2, advanced: 3, expert: 4 };

export function groupSkills(categories: SkillCategory[], skills: Skill[]) {
  const groups = categories.map((c) => ({ category: c as SkillCategory | null, skills: skills.filter((s) => s.category_id === c.id) }));
  const orphans = skills.filter((s) => !s.category_id || !categories.some((c) => c.id === s.category_id));
  if (orphans.length) groups.push({ category: null, skills: orphans });
  return groups.filter((g) => g.skills.length > 0);
}

function SkillsPanel() {
  const { t, locale } = useI18n();
  const query = useSkills();
  return (
    <QueryView query={query}>
      {({ categories, skills }) =>
        skills.length === 0 ? (
          <EmptyState title={t('career.emptySkills')} />
        ) : (
          <div className="grid gap-4 @2xl:grid-cols-2">
            {groupSkills(categories, skills).map((g) => (
              <section key={g.category?.id ?? 'other'} className="rounded-xl border border-line bg-surface p-4" aria-label={g.category ? l(g.category, 'name', locale) : t('career.uncategorized')}>
                <h3 className="label-mono mb-3">{g.category ? l(g.category, 'name', locale) : t('career.uncategorized')}</h3>
                <ul className="flex flex-col gap-2.5">
                  {g.skills.map((s) => {
                    const name = localize(s, 'name', locale);
                    return (
                      <li key={s.id} className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-fg" {...langProps(name)}>
                            {name.value}
                          </p>
                          <T row={s} field="description" as="p" className="text-xs text-fg-muted" />
                        </div>
                        {s.level && (
                          <span className="flex shrink-0 items-center gap-2" title={t(`level.${s.level}`)}>
                            <span className="text-[0.7rem] text-fg-subtle">{t(`level.${s.level}`)}</span>
                            <span className="flex gap-0.5" aria-hidden="true">
                              {[1, 2, 3, 4].map((i) => (
                                <span key={i} className={cn('h-1.5 w-3 rounded-full', i <= LEVEL_DOTS[s.level!] ? 'bg-accent' : 'bg-line')} />
                              ))}
                            </span>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )
      }
    </QueryView>
  );
}

function ExperiencePanel() {
  const { t, locale, formatDate } = useI18n();
  const query = useExperiences();
  return (
    <QueryView query={query}>
      {(items) =>
        items.length === 0 ? (
          <EmptyState title={t('career.emptyExperience')} icon={<Briefcase className="h-7 w-7" aria-hidden="true" />} />
        ) : (
          <ol className="relative flex flex-col gap-6 border-s border-line ps-6">
            {items.map((e) => {
              const role = localize(e, 'role', locale);
              const org = localize(e, 'organization', locale);
              const range = [formatDate(e.started_on, 'month'), e.ended_on ? formatDate(e.ended_on, 'month') : t('common.present')].filter(Boolean).join(' – ');
              return (
                <li key={e.id} className="relative">
                  <span className="absolute -start-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-accent bg-bg" aria-hidden="true" />
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium text-fg" {...langProps(role)}>
                      {role.value}
                    </h3>
                    <Badge>{t(`kind.${e.kind}`)}</Badge>
                  </div>
                  <p className="text-sm text-fg-muted">
                    <span {...langProps(org)}>
                      {e.url ? (
                        <a href={e.url} target="_blank" rel="noopener noreferrer" className="hover:text-accent">
                          {org.value}
                        </a>
                      ) : (
                        org.value
                      )}
                    </span>
                    {l(e, 'location', locale) && <span> · {l(e, 'location', locale)}</span>}
                  </p>
                  {range && <p className="text-xs text-fg-subtle">{range}</p>}
                  <TMarkdown row={e} field="description" className="mt-2 text-sm" />
                  {e.technologies.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-1">
                      {e.technologies.map((tech) => (
                        <li key={tech} className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.68rem] text-fg-muted" dir="ltr">
                          {tech}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        )
      }
    </QueryView>
  );
}

function EducationPanel() {
  const { t } = useI18n();
  const query = useEducation();
  return <QueryView query={query}>{(items) => (items.length === 0 ? <EmptyState title={t('career.emptyEducation')} /> : <EducationList items={items} />)}</QueryView>;
}
