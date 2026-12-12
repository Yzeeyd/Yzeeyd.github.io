import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useI18n, type MessageKey } from '@/i18n';
import { useSettings } from '@/data/public';
import { usePrefs } from '@/lib/prefs';
import { l } from '@/lib/localize';
import { env } from '@/lib/env';

const LINES: MessageKey[] = ['os.boot.line1', 'os.boot.line2', 'os.boot.line3', 'os.boot.line4', 'os.boot.line5'];
const SESSION_KEY = 'yaios.booted';

export function shouldShowBoot(): boolean {
  try {
    if (sessionStorage.getItem(SESSION_KEY)) return false;
  } catch {
    /* ignore */
  }
  return !/bot|crawler|spider|headless/i.test(navigator.userAgent);
}

export function replayBoot() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('yaios:boot'));
}

/**
 * A short (≈1.3 s), skippable start-up sequence shown once per session.
 * Skipped entirely with reduced motion or when disabled in site settings.
 */
export function BootScreen() {
  const { t, locale } = useI18n();
  const { reducedMotion } = usePrefs();
  const { data: settings } = useSettings();
  const [visible, setVisible] = useState(() => shouldShowBoot());
  const [count, setCount] = useState(0);

  useEffect(() => {
    const onReplay = () => {
      setCount(0);
      setVisible(true);
    };
    window.addEventListener('yaios:boot', onReplay);
    return () => window.removeEventListener('yaios:boot', onReplay);
  }, []);

  const disabled = reducedMotion || settings?.boot_sequence_enabled === false;

  useEffect(() => {
    if (!visible) return;
    const finish = () => {
      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        /* ignore */
      }
      setVisible(false);
    };
    if (disabled) {
      finish();
      return;
    }
    const timers = LINES.map((_, i) => window.setTimeout(() => setCount(i + 1), 160 + i * 190));
    timers.push(window.setTimeout(finish, 160 + LINES.length * 190 + 350));
    const skip = () => finish();
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, [visible, disabled]);

  const name = l(settings, 'site_name', locale) || env.siteName;

  return (
    <AnimatePresence>
      {visible && !disabled && (
        <motion.div
          className="fixed inset-0 z-[2000] flex items-center justify-center bg-bg"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          role="status"
          aria-live="polite"
        >
          <div className="dot-grid absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="relative w-full max-w-md px-6 font-mono text-sm">
            <p className="font-display text-2xl font-semibold tracking-tight text-fg">{name}</p>
            <div className="mt-1 h-px w-full overflow-hidden bg-line">
              <motion.div
                className="h-full bg-accent"
                initial={{ width: '0%' }}
                animate={{ width: `${(count / LINES.length) * 100}%` }}
                transition={{ duration: 0.18 }}
              />
            </div>
            <ul className="mt-4 space-y-1.5 text-fg-muted" dir="ltr">
              {LINES.slice(0, count).map((k) => (
                <li key={k} className="flex justify-between gap-4">
                  <span dir={locale === 'ar' ? 'rtl' : 'ltr'}>{t(k)}</span>
                  <span className="text-accent">[ OK ]</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-xs text-fg-subtle">{count >= LINES.length ? t('os.boot.ready') : t('os.boot.skip')}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
