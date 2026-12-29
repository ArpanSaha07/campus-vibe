package com.campusvibe.auth.session;

import com.campusvibe.auth.AuthProperties;
import com.campusvibe.auth.Secrets;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * The long-lived half of being signed in (ADR-032).
 *
 * <p>Every method takes the raw cookie value, or null when there was no cookie.
 */
@Service
public class AuthSessionService {

    private final AuthSessionRepository repository;
    private final Duration ttl;

    public AuthSessionService(AuthSessionRepository repository, AuthProperties properties) {
        this.repository = repository;
        this.ttl = properties.session().ttl();
    }

    /** @param secret the raw cookie value, which exists nowhere else on the server */
    public record Opened(AuthSession session, String secret) {}

    @Transactional
    public Opened open(User user, SignInMethod method) {
        Instant now = Instant.now();
        repository.deleteExpired(now);

        String secret = Secrets.randomToken();
        AuthSession session = new AuthSession();
        session.setId(UUID.randomUUID());
        session.setUser(user);
        session.setTokenHash(Secrets.sha256(secret));
        session.setMethod(method);
        session.setCreatedAt(now);
        session.setLastUsedAt(now);
        session.setExpiresAt(now.plus(ttl));
        return new Opened(repository.save(session), secret);
    }

    /**
     * Looks a session up and, if it is signed in, restarts its clock.
     *
     * <p>A signed-out one is returned untouched: the caller may show whose it is
     * but must not issue anything for it.
     */
    @Transactional
    public Optional<AuthSession> touch(String secret) {
        Optional<AuthSession> found = usable(secret);
        found.filter(s -> !s.isSignedOut()).ifPresent(this::renew);
        return found;
    }

    /** Signs a remembered browser back in. */
    @Transactional
    public Optional<AuthSession> resume(String secret) {
        Optional<AuthSession> found = usable(secret);
        found.ifPresent(session -> {
            session.setSignedOutAt(null);
            renew(session);
        });
        return found;
    }

    /**
     * Ends a session.
     *
     * @param forget delete it, so this browser needs Google or a code next time.
     *               Always the case for a platform admin, whatever was asked.
     * @return true if the browser is still remembered and must keep its cookie
     */
    @Transactional
    public boolean signOut(String secret, boolean forget) {
        AuthSession session = usable(secret).orElse(null);
        if (session == null) return false;
        if (forget || session.getUser().hasRole(RoleName.ROLE_ADMIN)) {
            repository.delete(session);
            return false;
        }
        session.setSignedOutAt(Instant.now());
        return true;
    }

    private void renew(AuthSession session) {
        Instant now = Instant.now();
        session.setLastUsedAt(now);
        session.setExpiresAt(now.plus(ttl));
    }

    /**
     * Drops a session that no longer qualifies. A platform admin must have come
     * through Google and is never remembered, and checking on every use rather
     * than at sign-in is what covers an account promoted after it signed in.
     */
    private Optional<AuthSession> usable(String secret) {
        if (secret == null || secret.isBlank()) return Optional.empty();
        AuthSession session = repository.findByTokenHash(Secrets.sha256(secret)).orElse(null);
        if (session == null) return Optional.empty();

        boolean admin = session.getUser().hasRole(RoleName.ROLE_ADMIN);
        boolean refused = admin && (session.getMethod() != SignInMethod.GOOGLE || session.isSignedOut());
        if (refused || !Instant.now().isBefore(session.getExpiresAt())) {
            repository.delete(session);
            return Optional.empty();
        }
        return Optional.of(session);
    }
}
