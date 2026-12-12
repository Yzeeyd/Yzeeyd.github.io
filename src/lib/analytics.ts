import { getSupabase } from './supabase';
import { isSupabaseConfigured } from './env';

export type AnalyticsEvent = 'pageview' | 'cv_download' | 'demo_run' | 'outbound';

/**
 * Privacy-conscious analytics. Sends only: event name, path (without query
 * or hash), the referrer's host name, UI language and a coarse device class.
 * Nothing is sent when the visitor opted out, or has Do Not Track / Global
 * Privacy Control enabled. The server additionally drops admin paths and
 * records nothing when analytics are disabled in site settings.
 */
export function trackingAllowed(optOut: boolean): boolean {
  if (optOut || !isSupabaseConfigured) return false;
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  const dnt = nav.doNotTrack ?? (window as unknown as { doNotTrack?: string }).doNotTrack ?? nav.msDoNotTrack;
  if (dnt === '1' || dnt === 'yes' || nav.globalPrivacyControl === true) return false;
  // Crawlers and automated browsers (tests, scrapers) are not visitors.
  if (nav.webdriver === true || /bot|crawler|spider|headless/i.test(nav.userAgent)) return false;
  return true;
}

export function deviceClass(width = window.innerWidth): 'mobile' | 'tablet' | 'desktop' {
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function referrerHost(referrer = document.referrer): string | null {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    return host && host !== window.location.hostname ? host : null;
  } catch {
    return null;
  }
}

/** Normalise a router path for analytics: strip base, query, hash, IDs stay. */
export function analyticsPath(pathname: string, basePath: string): string {
  let p = pathname;
  if (basePath !== '/' && p.startsWith(basePath)) p = `/${p.slice(basePath.length)}`;
  p = p.replace(/[?#].*$/, '').replace(/\/{2,}/g, '/');
  if (!p.startsWith('/')) p = `/${p}`;
  return p.slice(0, 300);
}

let lastKey = '';
export function track(event: AnalyticsEvent, path: string, opts: { optOut: boolean; locale: string }) {
  if (!trackingAllowed(opts.optOut)) return;
  if (path.startsWith('/admin')) return;
  const key = `${event}:${path}`;
  if (event === 'pageview' && key === lastKey) return; // ignore duplicate renders
  lastKey = key;
  void getSupabase()
    .rpc('track_event', {
      p_event: event,
      p_path: path,
      p_referrer_host: event === 'pageview' ? (referrerHost() ?? undefined) : undefined,
      p_locale: opts.locale,
      p_device: deviceClass(),
    })
    .then(({ error }) => {
      if (error && import.meta.env.DEV) console.warn('[analytics]', error.message);
    });
}
