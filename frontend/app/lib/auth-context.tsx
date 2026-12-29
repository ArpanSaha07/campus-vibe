'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { RememberedAccount, User } from '@/app/types';
import { me } from '@/app/lib/user';
import {
  checkSession,
  getServerSession,
  getSession,
  signOut,
  subscribe,
  updateUser,
} from '@/app/lib/session';

export interface AuthContextType {
  user: User | null;
  /** True until the browser's session cookie has been checked. */
  loading: boolean;
  isAuthenticated: boolean;
  /** Who this browser can continue as without a code, while signed out. */
  remembered: RememberedAccount | null;
  /**
   * Signs out, and by default remembers the browser so the next sign-in needs no
   * code. Rejects if the server could not be reached, in which case the person
   * is still signed in and must be told.
   */
  logout: (options?: { forget?: boolean }) => Promise<void>;
  /**
   * Re-reads the account from the server and replaces `user`, for a caller that
   * changed it without holding the response. `applyUser` is cheaper if you do.
   */
  refreshUser: () => Promise<void>;
  /** Accepts an already-fetched account, e.g. the body of a PATCH response. */
  applyUser: (user: User) => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Makes `session.ts` available to components. The state itself lives there. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(subscribe, getSession, getServerSession);

  useEffect(() => {
    // Where the token used to be kept. Nothing reads it now, and it was a
    // working credential, so it should not be left lying around.
    localStorage.removeItem('cv_jwt');
    void checkSession();
  }, []);

  const logout = useCallback(
    (options?: { forget?: boolean }) => signOut(options?.forget ?? false),
    [],
  );

  const refreshUser = useCallback(async () => {
    if (getSession().status === 'signed-in') updateUser(await me());
  }, []);

  const user = session.status === 'signed-in' ? session.user : null;
  const remembered = session.status === 'remembered' ? session.account : null;
  const loading = session.status === 'loading';

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      loading,
      isAuthenticated: user !== null,
      remembered,
      logout,
      refreshUser,
      applyUser: updateUser,
    }),
    [user, loading, remembered, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
