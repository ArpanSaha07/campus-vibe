"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuthModal } from "@/app/lib/auth-modal-context";

// The bridge between server-side auth checks and a client-side modal.
//
// Auth is a modal now, not a page, and a Server Component or middleware cannot
// call `openAuth`. All they can do is redirect. So they redirect to `/?auth=login`
// and this component turns that parameter back into an open modal.
//
// The parameter is stripped immediately afterwards: without that, dismissing the
// modal leaves a URL that re-opens it on the next refresh, and any link the user
// copied would carry the prompt to whoever they sent it to.

export default function AuthModalUrlTrigger() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { openAuth } = useAuthModal();

  const requested = searchParams.get("auth");

  useEffect(() => {
    if (!requested) return;

    // Any value opens it: links in emails sent before passwords were removed say
    // `reset-password` and `verify-email`, and signing in is what they need now.
    openAuth();

    const rest = new URLSearchParams(searchParams);
    rest.delete("auth");
    // Those same old links carry a token, which no longer does anything.
    rest.delete("token");
    const query = rest.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [requested, searchParams, pathname, router, openAuth]);

  return null;
}
