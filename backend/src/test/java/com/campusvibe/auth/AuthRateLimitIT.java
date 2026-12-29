package com.campusvibe.auth;

import com.campusvibe.security.ratelimit.AuthRateLimiter;
import com.campusvibe.user.RoleName;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

import java.util.Map;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The per-IP budgets, which the shared test profile switches off. */
@TestPropertySource(properties = {
        "campusvibe.auth.rate-limit.enabled=true",
        "campusvibe.auth.rate-limit.ip-requests-per-window=5",
        "campusvibe.auth.rate-limit.session-requests-per-window=8",
        "campusvibe.auth.rate-limit.window=60s",
})
class AuthRateLimitIT extends AuthIntegrationTest {

    @Autowired private AuthRateLimiter rateLimiter;

    @BeforeEach
    void clearCounters() {
        // Counters are process-wide and outlive the per-test database reset.
        rateLimiter.reset();
    }

    /** An attacker must not get a fresh budget by switching endpoint. */
    @Test
    void signInEndpointsShareOneBudget() throws Exception {
        requestCode("a@campus.com").andExpect(status().isOk());
        requestCode("b@campus.com").andExpect(status().isOk());
        verify(UUID.randomUUID().toString(), "123456").andExpect(status().isUnauthorized());
        postJson("/api/v1/auth/code/complete", Map.of("signupToken", "x", "name", "N"))
                .andExpect(status().isUnauthorized());
        postJson("/api/v1/auth/google", Map.of("idToken", "x")).andExpect(status().isUnauthorized());

        requestCode("c@campus.com")
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                // The full ApiError shape, though it comes from a filter (BUG-032).
                .andExpect(jsonPath("$.path", is("/api/v1/auth/code")))
                .andExpect(jsonPath("$.statusCode", is(429)))
                .andExpect(jsonPath("$.message", containsString("Too many attempts")))
                .andExpect(jsonPath("$.localDateTime", notNullValue()));
    }

    @Test
    void sessionsHaveTheirOwnBudgetSoSignInCannotStarveThem() throws Exception {
        for (int i = 0; i < 6; i++) requestCode("a" + i + "@campus.com");

        for (int i = 0; i < 8; i++) session("", null).andExpect(status().isOk());
        session("/continue", null).andExpect(status().isTooManyRequests());
    }

    @Test
    void ordinaryRequestsAreNotLimited() throws Exception {
        var user = createUser("Ann", "ann@campus.com", RoleName.ROLE_USER);
        for (int i = 0; i < 12; i++) {
            mockMvc.perform(get("/api/v1/users/me").header("Authorization", bearer(user)))
                    .andExpect(status().isOk());
        }
    }
}
