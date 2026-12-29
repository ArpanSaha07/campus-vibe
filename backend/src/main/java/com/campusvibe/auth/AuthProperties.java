package com.campusvibe.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

/**
 * @param code          limits on emailed sign-in codes
 * @param session       the browser session (ADR-032)
 */
@ConfigurationProperties(prefix = "campusvibe.auth")
public record AuthProperties(
        @DefaultValue Code code,
        @DefaultValue Session session
) {

    /**
     * @param ttl               how long a code works
     * @param maxAttempts       wrong tries before a code stops working
     * @param maxPerHour        codes one address may be sent in an hour
     * @param resendAfter       how long the page waits before offering another
     * @param signupTtl         how long a new person has to enter their name
     *                          after the code is accepted
     */
    public record Code(
            @DefaultValue("10m") Duration ttl,
            @DefaultValue("5") int maxAttempts,
            @DefaultValue("5") int maxPerHour,
            @DefaultValue("30s") Duration resendAfter,
            @DefaultValue("15m") Duration signupTtl
    ) {}

    /**
     * @param ttl          how long a browser stays signed in, or remembered,
     *                     after it was last used
     * @param cookieSecure off only for plain-http development in a browser that
     *                     refuses Secure cookies on localhost
     */
    public record Session(
            @DefaultValue("90d") Duration ttl,
            @DefaultValue("true") boolean cookieSecure
    ) {}
}
