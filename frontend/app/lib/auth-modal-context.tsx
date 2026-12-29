"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Hue } from "@/app/lib/hues";

// Auth lives in a modal over whatever the user was already doing, so that
// clicking a user-only action never costs them their place on the page. The
// open/close state is global because the triggers are scattered — the header,
// the heart on a card, anything added later.

/** Every step heads itself with this id so the dialog can point at the heading. */
export const AUTH_MODAL_TITLE_ID = "auth-modal-title";

export interface AuthModalState {
  /**
   * Headline naming the thing the person was reaching for, e.g. "Sign up to
   * follow Hack Club". Falls back to a generic one.
   */
  title?: string;
  /** The floor tile lit above the headline: a club's initials and colour. */
  tile?: { label: string; hue: Hue };
  /** Runs once the person is signed in, so the click that opened this is not lost. */
  onSignedIn?: () => void;
}

interface AuthModalContextType {
  /** null while closed. */
  state: AuthModalState | null;
  openAuth: (title?: string, extra?: Omit<AuthModalState, "title">) => void;
  closeAuth: () => void;
}

const AuthModalContext = createContext<AuthModalContextType | undefined>(undefined);

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthModalState | null>(null);

  const openAuth = useCallback<AuthModalContextType["openAuth"]>(
    (title, extra) => setState({ title, ...extra }),
    [],
  );

  const closeAuth = useCallback(() => setState(null), []);

  const value = useMemo(
    () => ({ state, openAuth, closeAuth }),
    [state, openAuth, closeAuth]
  );

  return <AuthModalContext.Provider value={value}>{children}</AuthModalContext.Provider>;
}

export function useAuthModal() {
  const context = useContext(AuthModalContext);
  if (context === undefined) {
    throw new Error("useAuthModal must be used within AuthModalProvider");
  }
  return context;
}
