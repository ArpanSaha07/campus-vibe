package com.campusvibe.jwt;

import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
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

    /** JWTAuthenticationFilter catches only these two types; anything else is a 500. */
    @ParameterizedTest
    @ValueSource(strings = {"", " ", "not-a-jwt", "..", "a.b.c", "%%%.%%%.%%%", "e30.e30.", "e30.e30.AAAA", "a.b.c.d.e"})
    void malformedTokenThrowsOnlyWhatTheFilterCatches(String token) {
        RuntimeException e = assertThrows(RuntimeException.class, () -> jwtUtil.getSubject(token));

        assertTrue(e instanceof JwtException || e instanceof IllegalArgumentException, e.getClass().getName());
    }

    /** openssl rand -hex 32 gives 64 characters, long enough for jjwt to prefer HS512. */
    @ParameterizedTest
    @ValueSource(ints = {32, 48, 64})
    void alwaysSignsWithHs256WhateverTheSecretLength(int length) {
        String token = new JWTUtil("k".repeat(length), "campusvibe").issueToken(7L, "a@b.com", List.of("ROLE_USER"), SESSION);

        assertEquals("{\"alg\":\"HS256\"}",
                new String(Base64.getUrlDecoder().decode(token.split("\\.")[0]), StandardCharsets.UTF_8));
    }

    /**
     * Built with the JDK alone, so the library under test cannot agree with
     * itself, and an upgrade that changes the format shows here.
     */
    @ParameterizedTest
    @ValueSource(ints = {32, 48, 64})
    void readsATokenItDidNotWrite(int length) throws Exception {
        String secret = "k".repeat(length);
        String token = handMadeToken(secret, "HS256", Instant.now().plusSeconds(3600), true);
        JWTUtil util = new JWTUtil(secret, "campusvibe");

        assertTrue(util.isTokenValid(token, "7"));
        assertEquals("a@b.com", util.getEmail(token));
        assertEquals(List.of("ROLE_ADMIN", "ROLE_USER"), util.getRoles(token));
    }

    @Test
    void expiredTokenIsRejected() throws Exception {
        String token = handMadeToken(SECRET, "HS256", Instant.now().minusSeconds(60), true);

        assertThrows(ExpiredJwtException.class, () -> jwtUtil.getSubject(token));
        assertFalse(jwtUtil.isTokenValid(token, "7"));
    }

    @Test
    void unsignedTokenIsRejected() throws Exception {
        String signed = handMadeToken(SECRET, "none", Instant.now().plusSeconds(3600), true);
        String unsigned = signed.substring(0, signed.lastIndexOf('.') + 1);

        assertFalse(jwtUtil.isTokenValid(signed, "7"));
        assertFalse(jwtUtil.isTokenValid(unsigned, "7"));
    }

    /** How everyone is signed out once when ADR-032 ships. */
    @Test
    void tokenFromBeforeSessionsExistedIsRejected() throws Exception {
        String old = handMadeToken(SECRET, "HS256", Instant.now().plusSeconds(3600), false);

        assertFalse(jwtUtil.isTokenValid(old, "7"));
    }

    private static String handMadeToken(String secret, String alg, Instant expires, boolean withSession) throws Exception {
        long exp = expires.getEpochSecond();
        String content = base64Url("{\"alg\":\"%s\"}".formatted(alg)) + "." + base64Url(
                "{\"email\":\"a@b.com\",\"roles\":[\"ROLE_ADMIN\",\"ROLE_USER\"],\"sub\":\"7\",\"iss\":\"campusvibe\",\"iat\":"
                        + (exp - 7200) + ",\"exp\":" + exp
                        + (withSession ? ",\"sid\":\"" + SESSION + "\"" : "") + "}");
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return content + "." + base64Url(mac.doFinal(content.getBytes(StandardCharsets.UTF_8)));
    }

    private static String base64Url(String json) {
        return base64Url(json.getBytes(StandardCharsets.UTF_8));
    }

    private static String base64Url(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
