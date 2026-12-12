import { useEffect } from 'react';
import { env } from './env';

export interface PageMeta {
  title?: string;
  description?: string;
  image?: string | null;
  /** Path relative to the site root, e.g. "projects/foo". */
  path?: string;
  type?: 'website' | 'article' | 'profile';
  noindex?: boolean;
  /** JSON-LD structured data object. */
  jsonLd?: Record<string, unknown> | null;
}

function setMeta(attr: 'name' | 'property', key: string, value: string | undefined) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!value) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

function setCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.rel = 'canonical';
    document.head.appendChild(el);
  }
  el.href = href;
}

export function absoluteUrl(path = ''): string {
  return new URL(path.replace(/^\/+/, ''), env.siteUrl).toString();
}

/** Applies per-page title, description, Open Graph tags, canonical URL and JSON-LD. */
export function applyMeta(meta: PageMeta, siteName: string) {
  const title = meta.title ? `${meta.title} · ${siteName}` : siteName;
  document.title = title;
  const description = meta.description?.slice(0, 300) || env.siteDescription;
  const url = absoluteUrl(meta.path ?? '');
  setMeta('name', 'description', description);
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:type', meta.type ?? 'website');
  setMeta('property', 'og:url', url);
  setMeta('property', 'og:site_name', siteName);
  if (meta.image) setMeta('property', 'og:image', meta.image);
  setMeta('name', 'twitter:title', title);
  setMeta('name', 'twitter:description', description);
  setMeta('name', 'robots', meta.noindex ? 'noindex, nofollow' : undefined);
  setCanonical(url);

  const id = 'page-jsonld';
  document.getElementById(id)?.remove();
  if (meta.jsonLd) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = id;
    // JSON.stringify output cannot break out of the script element once "<" is escaped.
    script.textContent = JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c');
    document.head.appendChild(script);
  }
}

let currentSiteName = env.siteName;
export function setSiteName(name: string) {
  currentSiteName = name || env.siteName;
}

export function useDocumentMeta(meta: PageMeta, deps: unknown[] = []) {
  useEffect(() => {
    applyMeta(meta, currentSiteName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta.title, meta.description, meta.image, meta.path, meta.noindex, ...deps]);
}
