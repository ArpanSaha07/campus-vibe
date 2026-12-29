package com.campusvibe.auth;

import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Staying signed in, signing out, and coming back (ADR-032). */
class AuthSessionIT extends AuthIntegrationTest {

    private Cookie signInAnn() throws Exception {
        createUser("Ann", "ann@campus.com", RoleName.ROLE_USER);
        return signInByCode("ann@campus.com");
    }

    private int sessions() {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM auth_sessions", Integer.class);
    }

    // --- renewing ------------------------------------------------------------

    @Test
    void theCookieBuysAWorkingToken() throws Exception {
        MvcResult renewed = session("", signInAnn())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("SIGNED_IN")))
                .andExpect(jsonPath("$.session.user.email", is("ann@campus.com")))
                .andReturn();
        String token = body(renewed).get("session").get("token").asString();

        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    void theCookieIsOutOfReachOfScriptsAndOtherSites() throws Exception {
        session("", signInAnn()).andExpect(header().string("Set-Cookie", allOf(
                containsString("HttpOnly"),
                containsString("Secure"),
                containsString("SameSite=Strict"),
                containsString("Path=/api/v1/auth/session"),
                not(containsString("Domain=")))));
    }

    @Test
    void usingASessionRestartsItsNinetyDays() throws Exception {
        Cookie ann = signInAnn();
        jdbcTemplate.update("UPDATE auth_sessions SET expires_at = NOW() + INTERVAL '1 day'");

        session("", ann).andExpect(cookie().maxAge("cv_session", (int) Duration.ofDays(90).toSeconds()));

        Instant expires = jdbcTemplate.queryForObject(
                "SELECT expires_at FROM auth_sessions", java.sql.Timestamp.class).toInstant();
        assertThat(expires).isAfter(Instant.now().plus(Duration.ofDays(89)));
    }

    @Test
    void anUnusedSessionRunsOut() throws Exception {
        Cookie ann = signInAnn();
        jdbcTemplate.update("UPDATE auth_sessions SET expires_at = NOW() - INTERVAL '1 second'");

        session("", ann).andExpect(jsonPath("$.status", is("NONE")))
                .andExpect(cookie().maxAge("cv_session", 0));
        assertThat(sessions()).isZero();
    }

    @Test
    void noCookieAndAForgedOneAreOrdinaryAnswersNotErrors() throws Exception {
        session("", null).andExpect(status().isOk()).andExpect(jsonPath("$.status", is("NONE")));
        session("", new Cookie("cv_session", "forged"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status", is("NONE")));
    }

    @Test
    void theDatabaseDoesNotHoldTheCookie() throws Exception {
        String secret = signInAnn().getValue();
        assertThat(jdbcTemplate.queryForObject("SELECT token_hash FROM auth_sessions", String.class))
                .isNotEqualTo(secret);
    }

    // --- signing out and coming back -----------------------------------------

    @Test
    void afterSigningOutTheBrowserIsRememberedButNotSignedIn() throws Exception {
        Cookie ann = signInAnn();
        session("/sign-out", ann).andExpect(status().isNoContent())
                .andExpect(cookie().doesNotExist("cv_session"));

        session("", ann)
                .andExpect(jsonPath("$.status", is("REMEMBERED")))
                .andExpect(jsonPath("$.session", nullValue()))
                .andExpect(jsonPath("$.remembered.name", is("Ann")))
                .andExpect(jsonPath("$.remembered.email", is("ann@campus.com")));
    }

    @Test
    void continuingNeedsNoCode() throws Exception {
        Cookie ann = signInAnn();
        session("/sign-out", ann);
        mail().clear();

        session("/continue", ann).andExpect(jsonPath("$.status", is("SIGNED_IN")));
        session("", ann).andExpect(jsonPath("$.status", is("SIGNED_IN")));
        assertThat(mail().sent()).isEmpty();
    }

    @Test
    void forgettingTheDeviceEndsItForGood() throws Exception {
        Cookie ann = signInAnn();
        session("/sign-out?forget=true", ann).andExpect(status().isNoContent())
                .andExpect(cookie().maxAge("cv_session", 0));

        assertThat(sessions()).isZero();
        // Even for someone who kept a copy of the cookie.
        session("/continue", ann).andExpect(jsonPath("$.status", is("NONE")));
    }

    @Test
    void signingOutOneBrowserLeavesTheOther() throws Exception {
        Cookie laptop = signInAnn();
        Cookie phone = signInByCode("ann@campus.com");

        session("/sign-out?forget=true", laptop);
        session("", phone).andExpect(jsonPath("$.status", is("SIGNED_IN")));
    }

    // --- platform admins -----------------------------------------------------

    @Test
    void aPlatformAdminIsNeverRemembered() throws Exception {
        createGoogleUser("Root", "root@campus.com", RoleName.ROLE_USER, RoleName.ROLE_ADMIN);
        Cookie root = cookieFrom(signInWithGoogle("root@campus.com").andExpect(status().isOk()).andReturn());
        session("", root).andExpect(jsonPath("$.status", is("SIGNED_IN")));

        session("/sign-out", root).andExpect(cookie().maxAge("cv_session", 0));
        session("/continue", root).andExpect(jsonPath("$.status", is("NONE")));
    }

    @Test
    void becomingAnAdminEndsASessionOpenedWithACode() throws Exception {
        Cookie ann = signInAnn();
        User user = userRepository.findByEmail("ann@campus.com").orElseThrow();
        user.addRole(roleRepository.findByName(RoleName.ROLE_ADMIN.name()).orElseThrow());
        userRepository.save(user);

        session("", ann).andExpect(jsonPath("$.status", is("NONE")));
    }

    @Test
    void becomingAnAdminAfterSigningOutEndsContinueAs() throws Exception {
        createGoogleUser("Gina", "gina@campus.com", RoleName.ROLE_USER);
        Cookie gina = cookieFrom(signInWithGoogle("gina@campus.com").andReturn());
        session("/sign-out", gina);
        User user = userRepository.findByEmail("gina@campus.com").orElseThrow();
        user.addRole(roleRepository.findByName(RoleName.ROLE_ADMIN.name()).orElseThrow());
        userRepository.save(user);

        session("/continue", gina).andExpect(jsonPath("$.status", is("NONE")));
    }

    // --- other sites ---------------------------------------------------------

    @Test
    void anotherSiteCannotUseTheCookie() throws Exception {
        Cookie ann = signInAnn();
        for (String action : new String[] {"", "/continue", "/sign-out"}) {
            mockMvc.perform(post("/api/v1/auth/session" + action).cookie(ann)
                            .header("Origin", "https://evil.example"))
                    .andExpect(status().isForbidden());
            mockMvc.perform(post("/api/v1/auth/session" + action).cookie(ann))
                    .andExpect(status().isForbidden());
        }
        assertThat(sessions()).isEqualTo(1);
    }

    @Test
    void onlyTheAuthEndpointsAllowCookiesAcrossOrigins() throws Exception {
        mockMvc.perform(options("/api/v1/auth/session").header("Origin", SITE)
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(header().string("Access-Control-Allow-Credentials", "true"));
        mockMvc.perform(options("/api/v1/clubs").header("Origin", SITE)
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(header().doesNotExist("Access-Control-Allow-Credentials"));
    }

    // --- the token itself ----------------------------------------------------

    @Test
    void aMissingGarbledOrTamperedTokenIsRefusedNotAServerError() throws Exception {
        String token = tokenFor(createUser("Frank", "frank@campus.com", RoleName.ROLE_USER));
        mockMvc.perform(get("/api/v1/users/me")).andExpect(status().isForbidden());
        for (String bad : new String[] {"this.is.not-a-valid-jwt",
                token.substring(0, token.length() - 4) + "AAAA"}) {
            mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + bad))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void deletingAUserEndsTheirTokenAndSession() throws Exception {
        Cookie ann = signInAnn();
        User user = userRepository.findByEmail("ann@campus.com").orElseThrow();
        String token = tokenFor(user);
        userRepository.delete(user);

        mockMvc.perform(get("/api/v1/users/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
        session("", ann).andExpect(jsonPath("$.status", is("NONE")));
    }
}
