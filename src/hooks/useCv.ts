import { useCallback } from 'react';
import { useProfile } from '@/data/public';
import { mediaUrl } from '@/lib/supabase';
import { useI18n } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { track } from '@/lib/analytics';

/** CV download URL in the visitor's language (falls back to the other one). */
export function useCv() {
  const { data: profile } = useProfile();
  const { locale } = useI18n();
  const { analyticsOptOut } = usePrefs();
  const preferred = locale === 'ar' ? profile?.cv_path_ar : profile?.cv_path_en;
  const fallback = locale === 'ar' ? profile?.cv_path_en : profile?.cv_path_ar;
  const path = preferred || fallback || null;
  const url = path ? mediaUrl(path) : null;
  const onDownload = useCallback(() => track('cv_download', '/cv', { optOut: analyticsOptOut, locale }), [analyticsOptOut, locale]);
  return {
    url,
    urlEn: profile?.cv_path_en ? mediaUrl(profile.cv_path_en) : null,
    urlAr: profile?.cv_path_ar ? mediaUrl(profile.cv_path_ar) : null,
    onDownload,
  };
}
