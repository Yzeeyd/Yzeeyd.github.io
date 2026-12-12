import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getSupabase } from '@/lib/supabase';

interface AuthValue {
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/**
 * Session state for the admin area. This is a UI convenience only: every
 * read of unpublished content and every write is authorised by RLS in the
 * database, so bypassing this code grants nothing.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();

  useEffect(() => {
    const sb = getSupabase();
    let active = true;
    void sb.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') void qc.invalidateQueries({ queryKey: ['admin'] });
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [qc]);

  const value = useMemo<AuthValue>(
    () => ({
      session,
      loading,
      signIn: async (email, password) => {
        const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
        return { error: error ? error.message : null };
      },
      signOut: async () => {
        await getSupabase().auth.signOut();
        qc.removeQueries({ queryKey: ['admin'] });
      },
    }),
    [session, loading, qc],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** Asks the database whether the signed-in user is on the admin allow-list. */
export function useIsAdmin(enabled: boolean) {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['admin', 'am_i_admin', session?.user.id ?? 'anon'],
    enabled: enabled && !!session,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await getSupabase().rpc('am_i_admin');
      if (error) throw new Error(error.message);
      return data === true;
    },
  });
}
