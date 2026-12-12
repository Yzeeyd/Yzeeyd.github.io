import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import type { Post } from '@/types/content';
import { useI18n } from '@/i18n';
import { localize, langProps, l } from '@/lib/localize';
import { mediaUrl } from '@/lib/supabase';
import { markdownToText } from '@/lib/markdown';
import { absoluteUrl, useDocumentMeta } from '@/lib/seo';
import { AppPage } from '@/components/AppPage';
import { FallbackNotice, MediaImage } from '@/components/ui/Content';
import { Markdown } from '@/components/ui/Markdown';

export function PostView({ post, preview = false }: { post: Post; preview?: boolean }) {
  const { t, locale, formatDate } = useI18n();
  const title = localize(post, 'title', locale);
  const body = localize(post, 'body', locale);
  const excerpt = localize(post, 'excerpt', locale);

  useDocumentMeta(
    preview
      ? { title: title.value, noindex: true }
      : {
          title: title.value,
          description: excerpt.value || markdownToText(body.value, 200),
          image: mediaUrl(post.cover_image_path),
          path: `blog/${post.slug}`,
          type: 'article',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: title.value,
            datePublished: post.published_at,
            dateModified: post.updated_at,
            inLanguage: body.lang,
            url: absoluteUrl(`blog/${post.slug}`),
            image: mediaUrl(post.cover_image_path) ?? undefined,
            keywords: post.tags.join(', ') || undefined,
          },
        },
  );

  return (
    <AppPage>
      <article className="flex flex-col gap-5">
        {!preview && (
          <Link to="/blog" className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-fg">
            <ArrowLeft className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
            {t('blog.backToAll')}
          </Link>
        )}
        <header className="flex flex-col gap-2">
          <p className="flex flex-wrap items-center gap-2 text-xs text-fg-subtle">
            {post.published_at && <time dateTime={post.published_at}>{formatDate(post.published_at)}</time>}
            <span aria-hidden="true">·</span>
            <span>{t('common.minutes', { n: post.reading_minutes })}</span>
          </p>
          <h1 className="font-display text-2xl leading-tight font-semibold tracking-tight text-fg @2xl:text-3xl" {...langProps(title)}>
            {title.value}
          </h1>
          {excerpt.value && (
            <p className="text-base leading-7 text-fg-muted" {...langProps(excerpt)}>
              {excerpt.value}
            </p>
          )}
          {post.tags.length > 0 && (
            <ul className="flex flex-wrap gap-2 text-xs text-fg-subtle">
              {post.tags.map((tg) => (
                <li key={tg}>
                  {preview ? `#${tg}` : <Link to={`/blog?tag=${encodeURIComponent(tg)}`} className="hover:text-accent">#{tg}</Link>}
                </li>
              ))}
            </ul>
          )}
        </header>
        {body.isFallback && <FallbackNotice lang={body.lang} />}
        {post.cover_image_path && (
          <MediaImage path={post.cover_image_path} alt={l(post, 'cover_alt', locale)} className="aspect-[16/8] w-full rounded-xl border border-line" eager />
        )}
        <Markdown source={body.value} lang={body.isFallback ? body.lang : undefined} />
      </article>
    </AppPage>
  );
}
