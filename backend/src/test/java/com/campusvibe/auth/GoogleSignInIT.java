package com.campusvibe.auth;

import com.campusvibe.user.AuthProvider;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.is;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Google sign-in, with Google's own check replaced. GoogleTokenVerifierTest covers that. */
class GoogleSignInIT extends AuthIntegrationTest {

    @Test
    void aNewAddressGetsAnAccountAndASession() throws Exception {
        signInWithGoogle("Gina@Campus.com")
                .andExpect(status().isOk())
                .andExpect(cookie().exists("cv_session"))
                .andExpect(jsonPath("$.user.email", is("gina@campus.com")))
                .andExpect(jsonPath("$.user.name", is("From Google")));

        assertThat(userRepository.findByEmail("gina@campus.com").orElseThrow().getAuthProvider())
                .isEqualTo(AuthProvider.GOOGLE);
    }

    /** An account made with a password before ADR-031, by someone who never proved it. */
    @Test
    void theOwnerOfAnUnconfirmedAddressTakesTheAccountOver() throws Exception {
        User old = createUser("Whoever", "owner@campus.com", RoleName.ROLE_USER);
        jdbcTemplate.update("UPDATE users SET password = 'old-hash' WHERE id = ?", old.getId());

        signInWithGoogle("owner@campus.com")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.id", is(old.getId().intValue())))
                .andExpect(jsonPath("$.user.emailVerified", is(true)));
        assertThat(userRepository.count()).isEqualTo(1);
    }

    @Test
    void anAddressGoogleHasNotVerifiedIsRefused() throws Exception {
        GoogleIdToken.Payload payload = new GoogleIdToken.Payload();
        payload.setEmail("gina@campus.com");
        payload.setEmailVerified(false);
        when(google.verify("t")).thenReturn(payload);

        postJson("/api/v1/auth/google", Map.of("idToken", "t")).andExpect(status().isUnauthorized());
        assertThat(userRepository.count()).isZero();
    }

    @Test
    void anUnusableTokenIsA401AndAMissingOneA400() throws Exception {
        postJson("/api/v1/auth/google", Map.of("idToken", "nonsense")).andExpect(status().isUnauthorized());
        postJson("/api/v1/auth/google", Map.of("idToken", "  ")).andExpect(status().isBadRequest());
        postJson("/api/v1/auth/google", Map.of()).andExpect(status().isBadRequest());
    }
}
