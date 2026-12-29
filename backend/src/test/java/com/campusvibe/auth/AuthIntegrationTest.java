package com.campusvibe.auth;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.auth.session.SessionCookie;
import com.campusvibe.auth.turnstile.TurnstileVerifier;
import com.campusvibe.mail.MailSender;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;

import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Shared by the sign-in suites, so they also share one Spring context. */
@Import(AuthIntegrationTest.MailTestConfig.class)
abstract class AuthIntegrationTest extends AbstractIntegrationTest {

    static final String SITE = "http://localhost:3000";

    @TestConfiguration
    static class MailTestConfig {
        @Bean
        @Primary
        RecordingMailSender recordingMailSender() {
            return new RecordingMailSender();
        }
    }

    @Autowired MailSender mailSender;
    @MockitoBean TurnstileVerifier turnstile;
    @MockitoBean GoogleTokenVerifier google;

    RecordingMailSender mail() {
        return (RecordingMailSender) mailSender;
    }

    @BeforeEach
    void humanVisitorAndEmptyInbox() {
        when(turnstile.verify(any())).thenReturn(TurnstileVerifier.Result.PASSED);
        mail().clear();
    }

    ResultActions postJson(String path, Object body) throws Exception {
        return mockMvc.perform(post(path)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));
    }

    ResultActions requestCode(String email) throws Exception {
        return postJson("/api/v1/auth/code", Map.of("email", email, "turnstileToken", "t"));
    }

    /** @return the challenge id */
    String sendCode(String email) throws Exception {
        return body(requestCode(email).andExpect(status().isOk()).andReturn())
                .get("challengeId").asString();
    }

    ResultActions verify(String challengeId, String code) throws Exception {
        return postJson("/api/v1/auth/code/verify", Map.of("challengeId", challengeId, "code", code));
    }

    /** A code that is certainly not the right one. */
    static String wrong(String code) {
        return code.equals("000000") ? "000001" : "000000";
    }

    /** Signs an existing account in by code and returns the browser's cookie. */
    Cookie signInByCode(String email) throws Exception {
        String challenge = sendCode(email);
        return cookieFrom(verify(challenge, mail().lastCodeTo(email)).andExpect(status().isOk()).andReturn());
    }

    ResultActions signInWithGoogle(String email) throws Exception {
        GoogleIdToken.Payload payload = new GoogleIdToken.Payload();
        payload.setEmail(email);
        payload.setEmailVerified(true);
        payload.set("name", "From Google");
        when(google.verify("google-token")).thenReturn(payload);
        return postJson("/api/v1/auth/google", Map.of("idToken", "google-token"));
    }

    static Cookie cookieFrom(MvcResult result) {
        return result.getResponse().getCookie(SessionCookie.NAME);
    }

    JsonNode body(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    ResultActions session(String action, Cookie cookie) throws Exception {
        MockHttpServletRequestBuilder request = post("/api/v1/auth/session" + action)
                .header("Origin", SITE);
        if (cookie != null) request.cookie(cookie);
        return mockMvc.perform(request);
    }
}
