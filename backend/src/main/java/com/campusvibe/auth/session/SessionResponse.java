package com.campusvibe.auth.session;

import com.campusvibe.auth.AuthenticationResponse;

/**
 * What this browser's cookie amounts to.
 *
 * @param status     {@code SIGNED_IN}, {@code REMEMBERED} or {@code NONE}
 * @param session    set only when signed in
 * @param remembered set only when remembered
 */
public record SessionResponse(
        String status,
        AuthenticationResponse session,
        RememberedAccountDTO remembered
) {
    static SessionResponse none() {
        return new SessionResponse("NONE", null, null);
    }

    static SessionResponse signedIn(AuthenticationResponse session) {
        return new SessionResponse("SIGNED_IN", session, null);
    }

    static SessionResponse remembered(RememberedAccountDTO account) {
        return new SessionResponse("REMEMBERED", null, account);
    }
}
