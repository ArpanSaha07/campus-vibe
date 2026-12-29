package com.campusvibe.auth.code;

import com.campusvibe.auth.AuthProperties;
import com.campusvibe.auth.Secrets;
import com.campusvibe.exception.TooManyAttemptsException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** Issues and redeems the six-digit codes that prove an address (ADR-031). */
@Service
public class LoginCodeService {

    private final LoginCodeRepository repository;
    private final AuthProperties.Code limits;
    private final String key;

    public LoginCodeService(LoginCodeRepository repository,
                            AuthProperties properties,
                            @Value("${jwt.secret}") String jwtSecret) {
        this.repository = repository;
        this.limits = properties.code();
        this.key = jwtSecret;
    }

    /** @param code the raw code, which exists nowhere else but the email */
    public record Issued(UUID id, String code) {}

    /** Creates a code, cancelling any earlier one for the address. */
    @Transactional
    public Issued issue(String email) {
        Instant now = Instant.now();
        repository.deleteOlderThan(now.minus(Duration.ofDays(1)));

        if (repository.countByEmailAndCreatedAtAfter(email, now.minus(Duration.ofHours(1)))
                >= limits.maxPerHour()) {
            throw new TooManyAttemptsException(
                    "Too many codes were sent to this address. Try again in an hour, or continue with Google.",
                    Duration.ofHours(1).toSeconds());
        }
        repository.closeOpenCodes(email, now);

        String raw = Secrets.randomCode();
        LoginCode code = new LoginCode();
        code.setId(UUID.randomUUID());
        code.setEmail(email);
        code.setCodeHash(hash(code.getId(), raw));
        code.setExpiresAt(now.plus(limits.ttl()));
        code.setCreatedAt(now);
        repository.save(code);
        return new Issued(code.getId(), raw);
    }

    /**
     * Checks a code, spending it if it is right.
     *
     * <p>Returns empty rather than throwing for a wrong one. <b>An exception here
     * would roll the transaction back and the failed attempt with it</b>, which
     * would quietly make guessing unlimited.
     *
     * @return the proven address, or empty if the code is wrong, expired, used,
     *         replaced or out of tries. The caller must not say which.
     */
    @Transactional
    public Optional<String> redeem(UUID id, String rawCode) {
        LoginCode code = repository.findForUpdate(id).orElse(null);
        Instant now = Instant.now();
        if (code == null || code.getClosedAt() != null || !now.isBefore(code.getExpiresAt())
                || code.getFailedAttempts() >= limits.maxAttempts()) {
            return Optional.empty();
        }
        if (!Secrets.matches(code.getCodeHash(), hash(id, rawCode))) {
            code.setFailedAttempts(code.getFailedAttempts() + 1);
            return Optional.empty();
        }
        code.setClosedAt(now);
        return Optional.of(code.getEmail());
    }

    /**
     * Lets whoever just redeemed this code create the account, once, after giving
     * a name. A separate secret from the code's id, so holding the id alone is
     * never enough.
     */
    @Transactional
    public String openSignup(UUID id) {
        LoginCode code = repository.findForUpdate(id).orElseThrow();
        String raw = Secrets.randomToken();
        code.setSignupTokenHash(Secrets.sha256(raw));
        code.setSignupExpiresAt(Instant.now().plus(limits.signupTtl()));
        return raw;
    }

    /** @return the proven address, or empty if the token is unknown, used or expired */
    @Transactional
    public Optional<String> redeemSignup(String rawToken) {
        return repository.findBySignupTokenHash(Secrets.sha256(rawToken))
                .filter(code -> Instant.now().isBefore(code.getSignupExpiresAt()))
                .map(code -> {
                    code.setSignupTokenHash(null);
                    code.setSignupExpiresAt(null);
                    return code.getEmail();
                });
    }

    public long resendAfterSeconds() {
        return limits.resendAfter().toSeconds();
    }

    public long ttlMinutes() {
        return limits.ttl().toMinutes();
    }

    /**
     * Keyed with the JWT secret, which every environment already must have. The
     * prefix keeps the two uses apart, and the id makes equal codes hash
     * differently.
     */
    private String hash(UUID id, String rawCode) {
        return Secrets.hmac(key, "login-code:" + id + ":" + rawCode);
    }
}
