package com.campusvibe.auth;

/**
 * @param status      {@code SIGNED_IN}, or {@code NAME_REQUIRED} when the address
 *                    has no account yet
 * @param session     set only when signed in
 * @param signupToken set only when a name is required
 */
public record CodeVerificationResponse(
        String status,
        AuthenticationResponse session,
        String signupToken
) {}
