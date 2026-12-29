package com.campusvibe.security.ratelimit;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.jspecify.annotations.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

/**
 * Applies the per-IP budget to the unauthenticated auth endpoints.
 *
 * <p>A filter rather than an interceptor or AOP advice so it runs <em>before</em>
 * anything expensive: a code request calls Cloudflare and sends an email.
 *
 * <p>The per-address and per-code limits are in {@code LoginCodeService}, the
 * only layer that knows which address is involved.
 */
@Component
public class AuthRateLimitFilter extends OncePerRequestFilter {

    /** Everything reachable without a token, and so everything worth abusing. */
    private static final Set<String> LIMITED_PATHS = Set.of(
            "/api/v1/auth/google",
            "/api/v1/auth/code",
            "/api/v1/auth/code/verify",
            "/api/v1/auth/code/complete"
    );

    private static final String SESSION_PATH = "/api/v1/auth/session";

    private final AuthRateLimiter rateLimiter;
    private final ClientIpResolver clientIp;
    private final RateLimitResponses responses;

    public AuthRateLimitFilter(AuthRateLimiter rateLimiter,
                               ClientIpResolver clientIp,
                               RateLimitResponses responses) {
        this.rateLimiter = rateLimiter;
        this.clientIp = clientIp;
        this.responses = responses;
    }

    @Override
    protected boolean shouldNotFilter(@NonNull HttpServletRequest request) {
        String path = request.getRequestURI();
        return !LIMITED_PATHS.contains(path) && !isSession(path);
    }

    private static boolean isSession(String path) {
        return path.equals(SESSION_PATH) || path.startsWith(SESSION_PATH + "/");
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain filterChain)
            throws ServletException, IOException {

        String ip = clientIp.resolve(request);
        boolean allowed = isSession(request.getRequestURI())
                ? rateLimiter.tryConsumeForSession(ip)
                : rateLimiter.tryConsumeForSignIn(ip);
        if (allowed) {
            filterChain.doFilter(request, response);
            return;
        }

        responses.tooManyRequests(request, response,
                rateLimiter.retryAfterSeconds(),
                "Too many attempts. Try again in %d seconds.");
    }
}
