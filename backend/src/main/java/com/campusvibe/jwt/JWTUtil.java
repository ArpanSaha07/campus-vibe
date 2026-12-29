package com.campusvibe.jwt;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class JWTUtil {

    /**
     * Short, because nothing can cancel a token once it is issued. Being signed
     * in lasts far longer: the browser trades its session cookie for a new one of
     * these (ADR-032).
     */
    public static final Duration LIFETIME = Duration.ofMinutes(15);

    /** HS256 requires a key of at least 256 bits. */
    private static final int MIN_SECRET_BYTES = 32;

    private final String secretKey;
    private final String issuer;

    public JWTUtil(@Value("${jwt.secret}") String secretKey,
                   @Value("${jwt.issuer}") String issuer) {
        // Fail fast at startup. Booting with a weak or missing secret would
        // silently issue forgeable tokens, which is far worse than not booting.
        if (secretKey == null || secretKey.isBlank()) {
            throw new IllegalStateException(
                    "JWT_SECRET is not set. Set it in docker/.env locally, or as an "
                            + "Elastic Beanstalk environment property in production. "
                            + "Generate one with: openssl rand -hex 32");
        }
        if (secretKey.getBytes(StandardCharsets.UTF_8).length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    ("JWT_SECRET is too short: HS256 requires at least %d bytes. "
                            + "Generate one with: openssl rand -hex 32").formatted(MIN_SECRET_BYTES));
        }
        this.secretKey = secretKey;
        this.issuer = issuer;
    }

    /**
     * Issues a token carrying identity + roles only
     * (see docs/architecture/user-roles.md):
     * subject = user id, claims = email and role names. No club ids, permissions
     * or profile data — ownership is always checked against the database.
     */
    public String issueToken(Long userId, String email, List<String> roles, UUID sessionId) {
        return Jwts
                .builder()
                .claims(Map.of("email", email, "roles", roles, "sid", sessionId.toString()))
                .subject(String.valueOf(userId))
                .issuer(issuer)
                .issuedAt(Date.from(Instant.now()))
                .expiration(Date.from(Instant.now().plus(LIFETIME)))
                // Name the algorithm: signWith(key) alone picks one from the key
                // length, and a 64-byte secret would silently become HS512.
                .signWith(getSigningKey(), Jwts.SIG.HS256)
                .compact();
    }

    /** @return the user id the token was issued for */
    public String getSubject(String token) {
        return getClaims(token).getSubject();
    }

    public String getEmail(String token) {
        return getClaims(token).get("email", String.class);
    }

    @SuppressWarnings("unchecked")
    public List<String> getRoles(String token) {
        return getClaims(token).get("roles", List.class);
    }

    public boolean isTokenValid(String jwt, String expectedSubject) {
        try {
            Claims claims = getClaims(jwt);
            // No session id means it was issued before ADR-032, when tokens
            // lasted 15 days and some belonged to unproven addresses.
            return expectedSubject.equals(claims.getSubject())
                    && claims.get("sid", String.class) != null
                    && !isTokenExpired(jwt);
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    private Claims getClaims(String token) {
        return Jwts
                .parser()
                .verifyWith(getSigningKey())
                .requireIssuer(issuer)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    private SecretKey getSigningKey() {
        return Keys.hmacShaKeyFor(secretKey.getBytes(StandardCharsets.UTF_8));
    }

    private boolean isTokenExpired(String jwt) {
        return getClaims(jwt).getExpiration().before(Date.from(Instant.now()));
    }
}
