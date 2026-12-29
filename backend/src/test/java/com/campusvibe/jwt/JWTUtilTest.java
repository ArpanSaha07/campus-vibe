package com.campusvibe.jwt;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class JWTUtilTest {

    private static final String SECRET = "test-secret-0123456789-0123456789-0123456789-0123456789";

    private static final UUID SESSION = UUID.randomUUID();

    private JWTUtil jwtUtil;

    @BeforeEach
    void setUp() {
        jwtUtil = new JWTUtil(SECRET, "campusvibe");
    }

    @Test
    void tokenCarriesIdentityAndRolesOnly() {
        String token = jwtUtil.issueToken(42L, "user@campus.com", List.of("ROLE_USER", "ROLE_ADMIN"), SESSION);

        assertEquals("42", jwtUtil.getSubject(token));
        assertEquals("user@campus.com", jwtUtil.getEmail(token));
        assertEquals(List.of("ROLE_USER", "ROLE_ADMIN"), jwtUtil.getRoles(token));
    }

    @Test
    void tokenIsValidForItsSubject() {
        String token = jwtUtil.issueToken(7L, "a@b.com", List.of("ROLE_USER"), SESSION);

        assertTrue(jwtUtil.isTokenValid(token, "7"));
        assertFalse(jwtUtil.isTokenValid(token, "8"));
    }

    @Test
    void tamperedTokenIsRejected() {
        String token = jwtUtil.issueToken(7L, "a@b.com", List.of("ROLE_USER"), SESSION);
        String tampered = token.substring(0, token.length() - 4) + "AAAA";

        assertFalse(jwtUtil.isTokenValid(tampered, "7"));
    }

    @Test
    void tokenSignedWithDifferentSecretIsRejected() {
        JWTUtil other = new JWTUtil("other-secret-9876543210-9876543210-9876543210-987654", "campusvibe");
        String foreign = other.issueToken(7L, "a@b.com", List.of("ROLE_ADMIN"), SESSION);

        assertFalse(jwtUtil.isTokenValid(foreign, "7"));
    }

    @Test
    void tokenFromDifferentIssuerIsRejected() {
        JWTUtil other = new JWTUtil(SECRET, "someone-else");
        String foreign = other.issueToken(7L, "a@b.com", List.of("ROLE_USER"), SESSION);

        assertFalse(jwtUtil.isTokenValid(foreign, "7"));
    }

    @Test
    void garbageTokenIsRejectedNotThrown() {
        assertFalse(jwtUtil.isTokenValid("not-a-jwt", "7"));
    }

    /** How everyone is signed out once when ADR-032 ships. */
    @Test
    void tokenFromBeforeSessionsExistedIsRejected() {
        String old = Jwts.builder()
                .setSubject("7")
                .setIssuer("campusvibe")
                .setExpiration(Date.from(Instant.now().plusSeconds(3600)))
                .signWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8)))
                .compact();

        assertFalse(jwtUtil.isTokenValid(old, "7"));
    }
}
