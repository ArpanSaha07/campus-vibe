import { useCallback } from "react";
import { useAuth } from "@/app/lib/auth-context";
import { useAuthModal, type AuthModalState } from "@/app/lib/auth-modal-context";

/**
 * Runs an action that needs an account. Signed out, it raises the sign up
 * prompt first and runs the action once that succeeds, so following a club
 * takes one click rather than one before signing in and another after.
 *
 * The action must be safe to repeat and must handle its own failure.
 */
export function useSignedInAction() {
  const { isAuthenticated } = useAuth();
  const { openAuth } = useAuthModal();

  return useCallback(
    (
      title: string,
      action: (justSignedIn: boolean) => void,
      tile?: AuthModalState["tile"],
    ) => {
      if (isAuthenticated) action(false);
      else openAuth(title, { tile, onSignedIn: () => action(true) });
    },
    [isAuthenticated, openAuth],
  );
}
