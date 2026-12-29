package com.campusvibe.auth.session;

import com.campusvibe.auth.AuthProperties;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * The cookie that carries a session's secret.
 *
 * <p>httpOnly, so page scripts cannot read it. {@code SameSite=Strict} and the
 * narrow path are half of the CSRF defence; the {@code Origin} check in
 * {@link AuthSessionController} is the other half. No {@code Domain}, so only
 * the API host ever receives it.
 */
@Component
public class SessionCookie {

    public static final String NAME = "cv_session";
    static final String PATH = "/api/v1/auth/session";

    private final AuthProperties.Session properties;

    public SessionCookie(AuthProperties properties) {
        this.properties = properties.session();
    }

    public String carrying(String secret) {
        return build(secret, properties.ttl());
    }

    public String cleared() {
        return build("", Duration.ZERO);
    }

    private String build(String value, Duration maxAge) {
        return ResponseCookie.from(NAME, value)
                .httpOnly(true)
                .secure(properties.cookieSecure())
                .sameSite("Strict")
                .path(PATH)
                .maxAge(maxAge)
                .build()
                .toString();
    }
}
