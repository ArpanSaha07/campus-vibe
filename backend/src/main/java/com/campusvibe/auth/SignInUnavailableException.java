package com.campusvibe.auth;

/** Email sign-in cannot work on this server as configured. Mapped to 503. */
public class SignInUnavailableException extends RuntimeException {

    public SignInUnavailableException(String message) {
        super(message);
    }
}
