'use client';

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import type { User } from '@/app/types';
import { me, googleSignIn as googleSignInFn, login, register } from '@/app/lib/user';
import { ApiError, getToken, clearToken } from '@/app/lib/api';

/**
 * Waits between attempts to restore the session, 45 seconds in all. A backend
 * deploy takes the API down for about 30 (measured 2026-12-28).
 */
const RESTORE_RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 15_000, 15_000];

/**
 * Whether the server looked at the token and refused it. Only that ends a
 * session: a 5xx or a failed connection says nothing about the token. The
 * backend answers 403 for a bad or expired one. (BUG-072)
 */
function isTokenRejected(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  googleSignIn: (idToken: string) => Promise<void>;
  logout: () => void;
  /**
   * Re-reads the account from the server and replaces `user`.
   *
   * Exists because `user` is fetched exactly once, on mount. Anything that
   * changes the account after that -- today only the name, from
   * /profile/edit -- would otherwise leave the navbar and the profile header
   * showing the old value until a reload.
   *
   * `applyUser` is the cheaper path when you already hold the response;
   * this one is for callers that do not.
   */
  refreshUser: () => Promise<void>;
  /** Accepts an already-fetched account, e.g. the body of a PATCH response. */
  applyUser: (user: User) => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const token = getToken();

    async function restoreSession(attempt: number) {
      // Signing in or out while this runs replaces the token, and that newer
      // answer wins over anything learned about the old one.
      const superseded = () => cancelled || getToken() !== token;
      if (superseded()) return;
      try {
        const userData = await me();
        if (superseded()) return;
        setUser(userData);
      } catch (error) {
        if (superseded()) return;
        if (isTokenRejected(error)) {
          clearToken();
        } else if (attempt < RESTORE_RETRY_DELAYS_MS.length) {
          // `loading` stays true: ProtectedRoute would send a signed-in user
          // home if this looked like signed out.
          timer = setTimeout(() => void restoreSession(attempt + 1), RESTORE_RETRY_DELAYS_MS[attempt]);
          return;
        }
        // Out of attempts: signed out for now, but the token is kept, so the
        // next page load tries again.
      }
      setLoading(false);
    }

    if (token) void restoreSession(0);
    else setLoading(false);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  /** A sign-in or sign-out settles the question, even mid-restore. */
  const settle = (next: User | null) => {
    setUser(next);
    setLoading(false);
  };

  const handleLogin = async (email: string, password: string) => {
    settle(await login(email, password));
  };

  const handleRegister = async (name: string, email: string, password: string) => {
    settle(await register(name, email, password));
  };

  const handleGoogleSignIn = async (idToken: string) => {
    settle(await googleSignInFn(idToken));
  };

  const handleLogout = () => {
    clearToken();
    settle(null);
  };

  const refreshUser = useCallback(async () => {
    // Only meaningful while signed in. Calling /me without a token 403s, and
    // signing the user out over a failed refresh would be a worse outcome than
    // a stale name, so a failure here is deliberately left to the caller.
    if (!getToken()) return;
    setUser(await me());
  }, []);

  const applyUser = useCallback((next: User) => setUser(next), []);

  const value: AuthContextType = {
    user,
    loading,
    isAuthenticated: !!user,
    login: handleLogin,
    register: handleRegister,
    googleSignIn: handleGoogleSignIn,
    logout: handleLogout,
    refreshUser,
    applyUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

