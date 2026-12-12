import { Globe, GraduationCap, Mail, Trophy, Bot } from 'lucide-react';
import { GithubIcon, LinkedinIcon } from '@/components/icons/BrandIcons';
import type { Profile } from '@/types/content';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

export function profileLinks(profile: Profile | null | undefined) {
  if (!profile) return [];
  return [
    { key: 'github', label: 'GitHub', href: profile.github_url, icon: GithubIcon },
    { key: 'linkedin', label: 'LinkedIn', href: profile.linkedin_url, icon: LinkedinIcon },
    { key: 'website', label: 'Website', href: profile.website_url, icon: Globe },
    { key: 'kaggle', label: 'Kaggle', href: profile.kaggle_url, icon: Trophy },
    { key: 'huggingface', label: 'Hugging Face', href: profile.huggingface_url, icon: Bot },
    { key: 'scholar', label: 'Google Scholar', href: profile.scholar_url, icon: GraduationCap },
    { key: 'email', label: profile.public_email ?? '', href: profile.public_email ? `mailto:${profile.public_email}` : null, icon: Mail },
  ].filter((x): x is typeof x & { href: string } => !!x.href);
}

export function ProfileLinks({ profile, className, variant = 'pill' }: { profile: Profile | null | undefined; className?: string; variant?: 'pill' | 'row' }) {
  const { t } = useI18n();
  const links = profileLinks(profile);
  if (links.length === 0) return null;
  return (
    <ul className={cn('flex flex-wrap gap-2', className)}>
      {links.map(({ key, label, href, icon: Icon }) => (
        <li key={key}>
          <a
            href={href}
            target={key === 'email' ? undefined : '_blank'}
            rel={key === 'email' ? undefined : 'noopener noreferrer me'}
            className={cn(
              'inline-flex items-center gap-2 text-sm text-fg hover:border-line-strong',
              variant === 'pill' ? 'h-9 rounded-lg border border-line bg-surface px-3' : 'py-1 hover:text-accent',
            )}
          >
            <Icon className="h-4 w-4 text-fg-muted" aria-hidden="true" />
            <span dir="ltr">{label}</span>
            {key !== 'email' && <span className="sr-only">({t('common.externalLink')})</span>}
          </a>
        </li>
      ))}
    </ul>
  );
}
