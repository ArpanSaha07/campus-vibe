import { apiFetch } from "./api";
import { signedIn } from "./session";
import {
	Role,
	type AuthResponse,
	type CodeVerificationResponse,
	type LoginCodeResponse,
	type User,
} from "@/app/types";

// Signing in (ADR-031). `credentials: "include"` on the calls that end in a
// session, because without it the browser discards the cookie they answer with.

/**
 * Emails a 6-digit code. The answer is the same for every address, so nothing
 * here can tell whether it has an account.
 *
 * @param turnstileToken null when Cloudflare gave none. The server decides
 *                       whether that is acceptable.
 */
export async function requestCode(
	email: string,
	turnstileToken: string | null
): Promise<LoginCodeResponse> {
	return apiFetch<LoginCodeResponse>(`/api/v1/auth/code`, {
		method: "POST",
		body: JSON.stringify({ email, turnstileToken }),
	});
}

/** Signs in, or returns the token a new person needs to add their name. */
export async function verifyCode(challengeId: string, code: string): Promise<string | null> {
	const res = await apiFetch<CodeVerificationResponse>(`/api/v1/auth/code/verify`, {
		method: "POST",
		body: JSON.stringify({ challengeId, code }),
		credentials: "include",
	});
	if (res.session) signedIn(res.session);
	return res.signupToken;
}

/** Creates the account and signs in. */
export async function completeSignup(signupToken: string, name: string): Promise<void> {
	signedIn(
		await apiFetch<AuthResponse>(`/api/v1/auth/code/complete`, {
			method: "POST",
			body: JSON.stringify({ signupToken, name }),
			credentials: "include",
		})
	);
}

export async function googleSignIn(idToken: string): Promise<void> {
	signedIn(
		await apiFetch<AuthResponse>(`/api/v1/auth/google`, {
			method: "POST",
			body: JSON.stringify({ idToken }),
			credentials: "include",
		})
	);
}

export async function me(): Promise<User> {
	return apiFetch<User>(`/api/v1/users/me`, { auth: true });
}

/**
 * Renames the signed-in account.
 *
 * Separate from saveProfile because the name lives on `users`, not on the
 * profile -- it is already part of `User`, which the API contract pins. The
 * edit-profile screen writes both, which is why it makes two calls.
 *
 * PATCH, not PUT: this changes one named field and leaves the rest of the
 * account alone, where the profile write replaces the whole thing. Returns the
 * updated account so the caller can put it straight back into the auth context.
 */
export async function updateMyName(name: string): Promise<User> {
	return apiFetch<User>(`/api/v1/users/me`, {
		method: "PATCH",
		body: JSON.stringify({ name }),
		auth: true,
	});
}

// Role helpers. Every authenticated user has ROLE_USER; visibility only —
// the backend enforces all authorization.
export function hasRole(user: User | null, role: Role): boolean {
	return !!user?.roles?.includes(role);
}

export function isAdmin(user: User | null): boolean {
	return hasRole(user, Role.ADMIN);
}

/**
 * There is deliberately no `isClubAdmin(user)`.
 *
 * Club authority is a relationship with one club, so no property of the user
 * object can answer "may they manage a club" — and the old version answered it
 * from a JWT claim that outlived the access it described, so a removed
 * administrator still saw the dashboard link until their token expired.
 *
 * Use `useManagedClubs()` instead, which asks the server. As always this is for
 * visibility only; the backend re-checks every request.
 */

/** A user with no elevated platform roles. */
export function isRegularUser(user: User | null): boolean {
	return hasRole(user, Role.USER) && !isAdmin(user);
}
