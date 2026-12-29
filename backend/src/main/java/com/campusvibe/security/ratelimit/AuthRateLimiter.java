package com.campusvibe.security.ratelimit;

import org.springframework.stereotype.Component;

/**
 * Two per-IP budgets, both in memory, both bounded and self-expiring.
 *
 * <p><b>Signing in</b> bounds code requests, code guessing and sign-up spam.
 * <b>Sessions</b> is separate and larger, because renewing one is ordinary use:
 * sharing a budget would let students on one campus network sign each other out.
 *
 * <p>Limits that belong to an address or to one code are not here. They are
 * columns on {@code login_codes}, so a restart does not forgive them.
 *
 * <p><b>Why in memory.</b> One backend instance today, so a shared store would
 * be infrastructure bought for nothing. Two consequences are accepted: counters
 * reset when the process restarts, and a second instance would double the
 * effective limit. A second instance is the trigger to move this to Redis.
 */
@Component
public class AuthRateLimiter {

    private final RateLimitProperties properties;
    private final IpBudget signIn;
    private final IpBudget session;

    public AuthRateLimiter(RateLimitProperties properties) {
        this.properties = properties;
        this.signIn = new IpBudget(properties.ipRequestsPerWindow(), properties.window());
        this.session = new IpBudget(properties.sessionRequestsPerWindow(), properties.window());
    }

    /** @return true if this sign-in request is within the per-IP budget. */
    public boolean tryConsumeForSignIn(String ip) {
        return !properties.enabled() || signIn.tryConsume(ip);
    }

    /** @return true if this session request is within its own per-IP budget. */
    public boolean tryConsumeForSession(String ip) {
        return !properties.enabled() || session.tryConsume(ip);
    }

    /** Seconds a caller should wait, for the Retry-After header. */
    public long retryAfterSeconds() {
        return signIn.retryAfterSeconds();
    }

    /** Test seam: forget everything. Never called by application code. */
    public void reset() {
        signIn.reset();
        session.reset();
    }
}
