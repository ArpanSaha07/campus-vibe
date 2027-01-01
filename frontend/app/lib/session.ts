import { ApiError, apiFetch, setTokenSource } from "./api";
import { setReturning } from "./returning";
import { Role, type AuthResponse, type RememberedAccount, type SessionResponse, type User } from "@/app/types";

/**
 * Who is signed in, in this tab (ADR-032).
 *
 * The browser holds an httpOnly cookie that no script can read. This module
 * trades it for an access token that lasts 15 minutes and lives only in memory,
 * and renews that token when a request needs it. Nothing here is written to
 * localStorage, so there is no credential for an injected script to find.
 *
 * A module rather than React state because `apiFetch` needs the token and is
 * not a component. `AuthProvider` subscribes to it.
 */

export type SessionState =
  /** The cookie has not been checked yet. */
  | { status: "loading" }
  | { status: "signed-in"; user: User }
  /** Signed out, but this browser may continue as this account without a code. */
  | { status: "remembered"; account: RememberedAccount }
  | { status: "none" }
  /** The server could not be asked. Treated as signed out, and asked again later. */
  | { status: "unknown" };

const LOADING: SessionState = { status: "loading" };

/** Renew this long before the token expires, so a request never carries a dead one. */
const RENEW_EARLY_MS = 60_000;

/**
 * Waits between attempts while a page is still loading, 45 seconds in all. A
 * backend deploy takes the API down for about 30 (measured 2026-12-28).
 */
const RESTORE_RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 15_000, 15_000];

/** The server gave no answer about the cookie, as opposed to refusing it. (BUG-072) */
const isOutage = (error: unknown) => !(error instanceof ApiError) || error.status >= 500;

let state: SessionState = LOADING;
let access: { token: string; renewAt: number } | null = null;
let checking: Promise<void> | null = null;
let restoreAttempts = 0;
let restoreTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Raised whenever someone signs in or out. An answer to a question asked before
 * that is thrown away, or a slow renewal could undo a sign-out.
 */
let generation = 0;

const listeners = new Set<() => void>();

function setState(next: SessionState) {
  state = next;
  // No answer from the server says nothing about who was signed in.
  if (next.status !== "loading" && next.status !== "unknown") {
    setReturning(next.status === "signed-in");
  }
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getSession = (): SessionState => state;
/** The server never knows who is asking, so it always renders this. */
export const getServerSession = (): SessionState => LOADING;

// --- other tabs --------------------------------------------------------------

let channel: BroadcastChannel | null = null;

/** Signing in or out in one tab does the same in the others. */
function openChannel() {
  if (channel || typeof BroadcastChannel === "undefined") return;
  channel = new BroadcastChannel("cv_auth");
  channel.onmessage = (event) => {
    beginNewGeneration();
    // Cleared at once rather than after the server answers. On sign-in the old
    // account stays on screen until then, which is a moment at most.
    if (event.data === "signed-out") setState({ status: "none" });
    void checkSession();
  };
}

function beginNewGeneration() {
  generation += 1;
  access = null;
  checking = null;
  clearTimeout(restoreTimer);
}

// --- the cookie --------------------------------------------------------------

/**
 * No body and no Content-Type, so the browser sends it without a CORS preflight.
 * This runs once on every page load.
 */
function callSession<T>(action: string): Promise<T> {
  return apiFetch<T>(`/api/v1/auth/session${action}`, { method: "POST", credentials: "include" });
}

function keepToken(auth: AuthResponse) {
  access = { token: auth.token, renewAt: Date.now() + auth.expiresInSeconds * 1000 - RENEW_EARLY_MS };
}

function apply(answer: SessionResponse) {
  if (answer.session) {
    keepToken(answer.session);
    // Renewing mid-visit must not hand every consumer a new user object.
    if (state.status !== "signed-in" || state.user.id !== answer.session.user.id) {
      setState({ status: "signed-in", user: answer.session.user });
    }
    return;
  }
  access = null;
  setState(
    answer.remembered ? { status: "remembered", account: answer.remembered } : { status: "none" },
  );
}

/** Asks the server what this browser's cookie is worth. One request at a time. */
export function checkSession(): Promise<void> {
  openChannel();
  if (checking) return checking;
  clearTimeout(restoreTimer);

  const asked = generation;
  const current = callSession<SessionResponse>("")
    .then((answer) => {
      if (asked === generation) apply(answer);
    })
    .catch((error) => {
      // Unreachable is not signed out: someone mid-visit keeps their page, and
      // the next request tries again.
      if (asked !== generation || state.status === "signed-in") return;
      // Still "loading" between attempts, because ProtectedRoute would send a
      // signed-in person home if this looked like signed out. Requests are not
      // held up meanwhile: they wait only for an attempt that is in flight.
      if (state.status === "loading" && isOutage(error) && restoreAttempts < RESTORE_RETRY_DELAYS_MS.length) {
        restoreTimer = setTimeout(() => void checkSession(), RESTORE_RETRY_DELAYS_MS[restoreAttempts]);
        restoreAttempts += 1;
        return;
      }
      setState({ status: "unknown" });
    })
    .finally(() => {
      if (checking === current) checking = null;
    });
  checking = current;
  return current;
}

setTokenSource(async () => {
  if (checking) await checking;
  if (state.status !== "signed-in") return null;
  if (!access || Date.now() >= access.renewAt) await checkSession();
  return access?.token ?? null;
});

/**
 * Asks for a new access token now, for a request the server refused although
 * this tab still looks signed in. True when there is one to try again with.
 */
export async function renewAccess(): Promise<boolean> {
  if (checking) await checking;
  const refused = access?.token;
  await checkSession();
  return access !== null && access.token !== refused;
}

// --- signing in and out ------------------------------------------------------

/** Every way of signing in ends here. */
export function signedIn(auth: AuthResponse): void {
  beginNewGeneration();
  keepToken(auth);
  setState({ status: "signed-in", user: auth.user });
  openChannel();
  channel?.postMessage("signed-in");
}

/** *Continue as ...*. False if this browser is no longer remembered. */
export async function continueSession(): Promise<boolean> {
  const answer = await callSession<SessionResponse>("/continue");
  if (answer.session) {
    signedIn(answer.session);
    return true;
  }
  apply(answer);
  return false;
}

/**
 * Signs this browser out everywhere it is open.
 *
 * Throws if the server could not be told, leaving the person signed in: the
 * cookie would still work, so showing them signed out would be a lie on exactly
 * the shared computer where it matters.
 *
 * @param forget also stop offering to continue as this account
 */
export async function signOut(forget = false): Promise<void> {
  await callSession<void>(forget ? "/sign-out?forget=true" : "/sign-out");

  const before = state;
  beginNewGeneration();
  // The server never remembers a platform admin.
  const remember =
    !forget && before.status === "signed-in" && !before.user.roles.includes(Role.ADMIN);
  setState(
    remember
      ? { status: "remembered", account: { name: before.user.name, email: before.user.email } }
      : { status: "none" },
  );
  openChannel();
  channel?.postMessage("signed-out");
}

/**
 * After an account is closed. The cookie is already worthless, so a failure to
 * clear it is not reported. A full page load rather than a state change, so
 * nothing about the person is left in this tab's memory.
 */
export async function leaveClosedAccount(): Promise<void> {
  await callSession<void>("/sign-out?forget=true").catch(() => {});
  setReturning(false);
  openChannel();
  channel?.postMessage("signed-out");
  window.location.replace("/account-closed");
}

/** Replaces the account shown, after an edit. */
export function updateUser(user: User): void {
  if (state.status === "signed-in") setState({ status: "signed-in", user });
}

/** Test seam. Module state outlives a test. */
export function resetSessionForTests(): void {
  beginNewGeneration();
  restoreAttempts = 0;
  channel?.close();
  channel = null;
  state = LOADING;
  listeners.clear();
}
