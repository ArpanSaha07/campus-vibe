package com.campusvibe.auth;

import com.campusvibe.auth.turnstile.TurnstileVerifier;
import com.campusvibe.user.AuthProvider;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Signing in with an emailed code (ADR-031). */
class EmailCodeSignInIT extends AuthIntegrationTest {

    // --- new people ----------------------------------------------------------

    @Test
    void noAccountExistsUntilTheCodeIsAcceptedAndANameGiven() throws Exception {
        String challenge = sendCode("new@campus.com");
        assertThat(userRepository.findByEmail("new@campus.com")).isEmpty();

        String signupToken = body(verify(challenge, mail().lastCodeTo("new@campus.com"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("NAME_REQUIRED")))
                .andExpect(jsonPath("$.session", nullValue()))
                .andExpect(cookie().doesNotExist("cv_session"))
                .andReturn()).get("signupToken").asString();
        assertThat(userRepository.findByEmail("new@campus.com")).isEmpty();

        postJson("/api/v1/auth/code/complete", Map.of("signupToken", signupToken, "name", " Nia "))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.name", is("Nia")))
                .andExpect(jsonPath("$.user.roles[0]", is("ROLE_USER")))
                .andExpect(cookie().httpOnly("cv_session", true))
                .andExpect(cookie().secure("cv_session", true));

        User stored = userRepository.findByEmail("new@campus.com").orElseThrow();
        assertThat(stored.getAuthProvider()).isEqualTo(AuthProvider.LOCAL);
        assertThat(stored.isEmailVerified()).isTrue();
    }

    @Test
    void theNameStepWorksOnce() throws Exception {
        String challenge = sendCode("new@campus.com");
        String token = body(verify(challenge, mail().lastCodeTo("new@campus.com")).andReturn())
                .get("signupToken").asString();
        Map<String, String> request = Map.of("signupToken", token, "name", "Nia");

        postJson("/api/v1/auth/code/complete", request).andExpect(status().isOk());
        postJson("/api/v1/auth/code/complete", request).andExpect(status().isUnauthorized());
    }

    @Test
    void theChallengeIdAloneCannotCreateAnAccount() throws Exception {
        String challenge = sendCode("new@campus.com");
        postJson("/api/v1/auth/code/complete", Map.of("signupToken", challenge, "name", "Mallory"))
                .andExpect(status().isUnauthorized());
        assertThat(userRepository.findByEmail("new@campus.com")).isEmpty();
    }

    // --- existing accounts ---------------------------------------------------

    @Test
    void anExistingAccountIsSignedInWhateverTheCaseItWasTypedIn() throws Exception {
        createUser("Ann", "ann@campus.com", RoleName.ROLE_USER);
        String challenge = sendCode(" ANN@Campus.com".trim());

        String token = body(verify(challenge, mail().lastCodeTo("ann@campus.com"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("SIGNED_IN")))
                .andExpect(jsonPath("$.session.expiresInSeconds", is(900)))
                .andReturn()).get("session").get("token").asString();

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .get("/api/v1/users/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email", is("ann@campus.com")))
                .andExpect(jsonPath("$.emailVerified", is(true)));
    }

    @Test
    void aGoogleAccountCanAlsoUseACode() throws Exception {
        createGoogleUser("Gina", "gina@campus.com", RoleName.ROLE_USER);
        assertThat(signInByCode("gina@campus.com")).isNotNull();
        assertThat(userRepository.count()).isEqualTo(1);
    }

    @Test
    void aPlatformAdminIsToldToUseGoogle() throws Exception {
        createGoogleUser("Root", "root@campus.com", RoleName.ROLE_USER, RoleName.ROLE_ADMIN);
        String challenge = sendCode("root@campus.com");

        verify(challenge, mail().lastCodeTo("root@campus.com"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message", containsString("Google")))
                .andExpect(cookie().doesNotExist("cv_session"));
    }

    /** The answer to step 1 must not reveal who has an account. */
    @Test
    void knownAndUnknownAddressesGetTheSameAnswer() throws Exception {
        createUser("Ann", "ann@campus.com", RoleName.ROLE_USER);
        var known = body(requestCode("ann@campus.com").andExpect(status().isOk()).andReturn());
        var unknown = body(requestCode("nobody@campus.com").andExpect(status().isOk()).andReturn());

        assertThat(known.propertyNames()).isEqualTo(unknown.propertyNames());
        assertThat(known.get("resendAfterSeconds")).isEqualTo(unknown.get("resendAfterSeconds"));
        assertThat(mail().sent()).hasSize(2);
        assertThat(mail().sent().get(0).subject()).isEqualTo(mail().sent().get(1).subject());
    }

    // --- refusing codes ------------------------------------------------------

    @Test
    void theRightCodeIsRefusedAfterFiveWrongTries() throws Exception {
        createUser("Ann", "ann@campus.com", RoleName.ROLE_USER);
        String challenge = sendCode("ann@campus.com");
        String code = mail().lastCodeTo("ann@campus.com");

        for (int i = 0; i < 5; i++) {
            verify(challenge, wrong(code)).andExpect(status().isUnauthorized());
        }
        verify(challenge, code).andExpect(status().isUnauthorized());
    }

    @Test
    void theRightCodeStillWorksAfterFourWrongTries() throws Exception {
        createUser("Ann", "ann@campus.com", RoleName.ROLE_USER);
        String challenge = sendCode("ann@campus.com");
        String code = mail().lastCodeTo("ann@campus.com");

        for (int i = 0; i < 4; i++) {
            verify(challenge, wrong(code)).andExpect(status().isUnauthorized());
        }
        verify(challenge, code).andExpect(status().isOk());
    }

    @Test
    void aCodeWorksOnce() throws Exception {
        createUser("Ann", "ann@campus.com", RoleName.ROLE_USER);
        String challenge = sendCode("ann@campus.com");
        String code = mail().lastCodeTo("ann@campus.com");

        verify(challenge, code).andExpect(status().isOk());
        verify(challenge, code).andExpect(status().isUnauthorized());
    }

    @Test
    void anExpiredCodeIsRefused() throws Exception {
        createUser("Ann", "ann@campus.com", RoleName.ROLE_USER);
        String challenge = sendCode("ann@campus.com");
        jdbcTemplate.update("UPDATE login_codes SET expires_at = NOW() - INTERVAL '1 second'");

        verify(challenge, mail().lastCodeTo("ann@campus.com")).andExpect(status().isUnauthorized());
    }

    @Test
    void aNewCodeReplacesTheLastOne() throws Exception {
        createUser("Ann", "ann@campus.com", RoleName.ROLE_USER);
        String first = sendCode("ann@campus.com");
        String firstCode = mail().lastCodeTo("ann@campus.com");
        String second = sendCode("ann@campus.com");

        verify(first, firstCode).andExpect(status().isUnauthorized());
        verify(second, mail().lastCodeTo("ann@campus.com")).andExpect(status().isOk());
    }

    @Test
    void anUnknownChallengeAndAWrongCodeLookTheSame() throws Exception {
        String challenge = sendCode("ann@campus.com");
        String wrong = wrong(mail().lastCodeTo("ann@campus.com"));

        String a = body(verify(challenge, wrong).andExpect(status().isUnauthorized()).andReturn())
                .get("message").asString();
        String b = body(verify(UUID.randomUUID().toString(), wrong)
                .andExpect(status().isUnauthorized()).andReturn()).get("message").asString();
        assertThat(a).isEqualTo(b);
    }

    @Test
    void theSixthCodeInAnHourIsRefusedForThatAddressOnly() throws Exception {
        for (int i = 0; i < 5; i++) sendCode("ann@campus.com");

        requestCode("ann@campus.com").andExpect(status().isTooManyRequests());
        assertThat(mail().sent()).hasSize(5);
        requestCode("ben@campus.com").andExpect(status().isOk());
    }

    @Test
    void theDatabaseHoldsNeitherTheCodeNorAPlainHashOfIt() throws Exception {
        sendCode("ann@campus.com");
        String stored = jdbcTemplate.queryForObject("SELECT code_hash FROM login_codes", String.class);
        String code = mail().lastCodeTo("ann@campus.com");

        assertThat(stored).isNotEqualTo(code).isNotEqualTo(Secrets.sha256(code));
    }

    /** SmtpMailSender logs the subject of a message it fails to send. */
    @Test
    void theSubjectNeverContainsTheCode() throws Exception {
        sendCode("ann@campus.com");
        assertThat(mail().lastTo("ann@campus.com").orElseThrow().subject()).doesNotContainPattern("\\d");
    }

    // --- Turnstile -----------------------------------------------------------

    @Test
    void nothingIsSentWhenCloudflareRefuses() throws Exception {
        when(turnstile.verify(any())).thenReturn(TurnstileVerifier.Result.REFUSED);
        requestCode("ann@campus.com").andExpect(status().isBadRequest());
        assertThat(mail().sent()).isEmpty();
    }

    @Test
    void codesStillGoOutWhenCloudflareIsDown() throws Exception {
        when(turnstile.verify(any())).thenReturn(TurnstileVerifier.Result.UNAVAILABLE);
        postJson("/api/v1/auth/code", Map.of("email", "ann@campus.com")).andExpect(status().isOk());
        assertThat(mail().sent()).hasSize(1);
    }

    @Test
    void aServerWithNoKeyRefusesRatherThanSkippingTheCheck() throws Exception {
        when(turnstile.verify(any())).thenReturn(TurnstileVerifier.Result.MISCONFIGURED);
        requestCode("ann@campus.com").andExpect(status().isServiceUnavailable());
        assertThat(mail().sent()).isEmpty();
    }

    // --- malformed requests --------------------------------------------------

    @Test
    void malformedInputIsA400() throws Exception {
        requestCode("not-an-email").andExpect(status().isBadRequest());
        verify(UUID.randomUUID().toString(), "12345").andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/auth/code").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void thePasswordEndpointsAreGone() throws Exception {
        for (String path : new String[] {"login", "register", "forgot-password", "reset-password"}) {
            postJson("/api/v1/auth/" + path, Map.of("email", "ann@campus.com", "password", "password123"))
                    .andExpect(status().isForbidden());
        }
    }
}
