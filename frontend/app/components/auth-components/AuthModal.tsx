"use client";

import { useEffect, useRef } from "react";
import AuthTiles from "@/app/components/auth-components/AuthTiles";
import SignInFlow from "@/app/components/auth-components/SignInFlow";
import { useDialog } from "@/app/hooks/useDialog";
import { useAuth } from "@/app/lib/auth-context";
import {
  AUTH_MODAL_TITLE_ID,
  useAuthModal,
  type AuthModalState,
} from "@/app/lib/auth-modal-context";

/**
 * The sign up prompt. Mounted once at the root so any button can raise it
 * without the person losing the page they were on, and what they pressed runs
 * once they are in.
 */
export default function AuthModal() {
  const { state } = useAuthModal();
  return state && <AuthDialog state={state} />;
}

function AuthDialog({ state }: { state: AuthModalState }) {
  const { closeAuth } = useAuthModal();
  const ref = useDialog(true, closeAuth);

  const { loading, isAuthenticated } = useAuth();
  const askedEarly = useRef(loading);
  const finished = useRef(false);

  function finish() {
    if (finished.current) return;
    finished.current = true;
    closeAuth();
    state.onSignedIn?.();
  }

  // Opened before the session was known, and they turn out to be signed in.
  useEffect(() => {
    if (askedEarly.current && isAuthenticated) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto bg-night-950/78 text-white lg:items-center lg:p-6"
      onMouseDown={(e) => {
        // mousedown, not click: a click that starts inside the card and ends on
        // the backdrop (a sloppy drag while selecting text) should not close it.
        if (e.target === e.currentTarget) closeAuth();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={AUTH_MODAL_TITLE_ID}
        className="sheet-in mt-auto flex w-full flex-col gap-4 rounded-t-3xl bg-night-800 px-4 pt-3 pb-8 leading-snug lg:my-auto lg:max-w-[480px] lg:gap-5 lg:rounded-3xl lg:p-8 lg:shadow-panel"
      >
        <span aria-hidden="true" className="h-[5px] w-11 self-center rounded-full bg-night-400 lg:hidden" />
        <AuthTiles lit={state.tile} onClose={closeAuth} />
        <SignInFlow title={state.title} onSuccess={finish} />
      </div>
    </div>
  );
}
