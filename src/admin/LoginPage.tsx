import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Lock } from 'lucide-react';
import { useI18n } from '@/i18n';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Form';
import { useAuth } from './auth';

/**
 * Password sign-in for the single administrator. There is deliberately no
 * sign-up link: registration is disabled in Supabase Auth, and the admin
 * account is created with scripts/create-admin.mjs.
 */
export default function LoginPage() {
  const { t, toggleLocale, locale } = useI18n();
  const { session, signIn } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const from = (location.state as { from?: string } | null)?.from ?? '/admin';

  if (session) return <Navigate to={from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await signIn(email, password);
    if (err) {
      // Generic message: do not reveal whether the email exists.
      setError(t('admin.signInFailed'));
      // Small delay discourages rapid guessing (Supabase also rate-limits).
      await new Promise((r) => setTimeout(r, 1200));
    }
    setBusy(false);
  };

  return (
    <main className="dot-grid flex min-h-dvh items-center justify-center bg-bg p-4 text-fg">
      <div className="w-full max-w-sm">
        <div className="panel p-6 shadow-window">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-lg font-semibold">{t('admin.signInTitle')}</h1>
              <p className="text-xs text-fg-muted">YAZEED AI OS</p>
            </div>
          </div>
          <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4" noValidate>
            <Field label={t('admin.email')} required>
              {({ id }) => <Input id={id} type="email" autoComplete="username" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} />}
            </Field>
            <Field label={t('admin.password')} required>
              {({ id }) => <Input id={id} type="password" autoComplete="current-password" dir="ltr" required value={password} onChange={(e) => setPassword(e.target.value)} />}
            </Field>
            {error && (
              <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}
            <Button type="submit" variant="primary" loading={busy} disabled={!email || !password}>
              {t('admin.signIn')}
            </Button>
          </form>
          <p className="mt-4 text-xs text-fg-subtle">{t('admin.signInHelp')}</p>
        </div>
        <div className="mt-4 flex justify-between text-xs text-fg-muted">
          <a href={import.meta.env.BASE_URL} className="hover:text-fg">
            ← {t('admin.viewSite')}
          </a>
          <button type="button" onClick={toggleLocale} className="hover:text-fg">
            {locale === 'en' ? 'العربية' : 'English'}
          </button>
        </div>
      </div>
    </main>
  );
}
