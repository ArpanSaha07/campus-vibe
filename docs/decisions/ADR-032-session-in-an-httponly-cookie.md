# ADR-032 — The long-lived session is a revocable httpOnly cookie, and the JWT becomes short-lived

**Status:** Accepted 2026-12-27 by Arpan
**Date:** 2026-12-27
**Decided in:** [spec](../specs/2026-12-27-passwordless-sign-in.md). Arpan chose the behaviour in session; the mechanism below is proposed.
**Implemented in:** `2c3a9a9` (PR #111)

## Context

Without passwords ([ADR-031](ADR-031-passwordless-sign-in-google-or-emailed-code.md)),
staying signed in is what keeps codes rare. Today everyone is signed out after a
fixed 15 days (`JWTUtil.java:61`). Sign-out only clears `localStorage`
(`auth-context.tsx:71-72`), so the token keeps working, and any script on the
page can read it ([BUG-003](../bugs/fixed_bugs.md#bug-003)).

Arpan also wants someone who signs out to get back in on the same browser
without a code. The browser must therefore keep some credential after sign-out,
and the server must be able to cancel it.

## Options considered

### A. A longer JWT in `localStorage`, renewed with use

Least work. Rejected: a 90-day credential readable by any script, which nothing
can cancel.

### B. A session row, an httpOnly cookie and a 15-minute JWT — chosen

The cookie holds a random secret and the database only its hash. The browser
trades it for a 15-minute JWT kept in memory, so `apiFetch` and every other
endpoint keep the bearer header they use now.

### C. The cookie alone, with no JWT

Simplest to reason about and cancels instantly. Rejected: every endpoint would
accept a credential the browser attaches by itself, so the whole API would need
CSRF protection.

## Decision

An `auth_sessions` row per browser, and a cookie that is httpOnly, `Secure`,
`SameSite=Strict`, host-only on the API and limited to the auth session path.
It lasts 90 days from last use.

- **Sign out** marks the row signed out. It can no longer issue a JWT until the
  person chooses *Continue as …*.
- **Sign out and forget this device** deletes the row and the cookie.

**CSRF.** Only the session endpoints read the cookie. They are protected by
`SameSite=Strict` and an `Origin` check, and the rest of the API stays
bearer-only. This answers the condition in `SecurityFilterChainConfig.java:38-49`,
whose comment must be updated in the same change.

**No secret rotation on each renewal.** Rotation detects a stolen cookie, but
two tabs renewing together look like theft and sign people out.

## Consequences

- Sessions can be cancelled, which makes *sign out everywhere* a small addition.
- **After a normal sign-out, whoever uses that browser next can continue as that
  person.** Arpan accepted this; the forget option is the protection on shared
  computers, and only works if people notice it.
- A JWT copied before sign-out works for up to 15 minutes.
- Each page load makes one renewal request before signed-in content appears.
- The cookie needs the site and the API on the same parent domain, so sign-in
  will not persist on `*.vercel.app` previews.
- The Next.js server still cannot see the session, so pages stay guarded in the
  browser and `frontend/proxy.tsx` is deleted, as BUG-003 directs.

## Revisit when

- A page must know who is signed in while rendering on the server.
- The site and the API move to different parent domains.
- A session is found stolen: reconsider rotation.
