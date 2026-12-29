/**
 * Remembers only that this browser was signed in last time: a yes, never who or
 * a credential, so it is safe outside the httpOnly cookie (ADR-032). It decides
 * what the header shows while the session is checked, and nothing else.
 */
export const RETURNING_KEY = "cv_returning";

export function setReturning(returning: boolean): void {
  try {
    if (returning) localStorage.setItem(RETURNING_KEY, "1");
    else localStorage.removeItem(RETURNING_KEY);
  } catch {
    // Storage is blocked. Sign in may show for a moment to someone signed in.
  }
}
