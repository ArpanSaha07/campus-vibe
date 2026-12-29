package com.campusvibe.user;

/**
 * How an account was created. It does not limit how to sign in: Google and an
 * emailed code both prove the address, so either opens the same account.
 *
 * <p>Stored as TEXT in {@code users.auth_provider} (V10) and constrained there,
 * so this enum and the database check constraint must be changed together.
 *
 * <p>Deliberately a single column rather than a {@code user_identities} table:
 * one account has exactly one origin today. Adding a third provider (Facebook
 * is queued) is the point at which that stops being true, because the same
 * person may then arrive by two routes — that migration is the natural time to
 * split this out.
 */
public enum AuthProvider {
    /** Joined with an emailed code, or with a password before ADR-031. */
    LOCAL,
    /** Google Identity Services. */
    GOOGLE
}
