"use client";

import type { ReactNode } from "react";
import { useAuthModal } from "@/app/lib/auth-modal-context";

// A bare button that raises the auth modal, for parents that are Server
// Components and so cannot call `useAuthModal` themselves (the footer, for one).
// Unstyled on purpose: the caller passes the classes that make it look like
// whatever it sits among.
export default function AuthTrigger({
  title,
  className = "",
  children,
}: {
  /** Contextual headline, e.g. "Sign in to save events". */
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  const { openAuth } = useAuthModal();

  return (
    <button type="button" onClick={() => openAuth(title)} className={className}>
      {children}
    </button>
  );
}
