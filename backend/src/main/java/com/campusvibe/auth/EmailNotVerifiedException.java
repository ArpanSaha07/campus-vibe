package com.campusvibe.auth;

/**
 * The account's address has never been proven.
 *
 * <p>Every way of signing in now proves it (ADR-031), so no current session
 * should reach this. It stays as the second lock on claiming a club invitation or
 * handover, both of which are addressed to an email.
 */
public class EmailNotVerifiedException extends RuntimeException {

    public EmailNotVerifiedException(String message) {
        super(message);
    }
}
