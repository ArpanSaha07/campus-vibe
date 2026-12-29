package com.campusvibe.auth.session;

/** How a session was opened. Mirrored by the check constraint in V46. */
public enum SignInMethod {
    GOOGLE,
    EMAIL_CODE
}
