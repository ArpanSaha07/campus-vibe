package com.campusvibe.auth;

/**
 * A platform admin tried an emailed code. Mapped to 403 with this message, which
 * the generic access-denied answer would hide.
 */
public class AdminMustUseGoogleException extends RuntimeException {

    public AdminMustUseGoogleException() {
        super("This is a platform admin account. Admins can only sign in with Google.");
    }
}
