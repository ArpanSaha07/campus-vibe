package com.campusvibe.auth.turnstile;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.JsonNode;

import java.net.http.HttpClient;
import java.util.ArrayList;
import java.util.List;

/**
 * Asks Cloudflare whether a Turnstile token is genuine (ADR-031).
 *
 * <p><b>Only this class may decide that Cloudflare is down.</b> A browser that
 * sends no token is claiming an outage, and so is a bot. So a missing token still
 * makes a call here: if Cloudflare answers, there was no outage and the request
 * is refused.
 */
@Component
public class TurnstileVerifier {

    public enum Result {
        /** Cloudflare vouched for the visitor. */
        PASSED,
        /** Cloudflare is up, and did not. */
        REFUSED,
        /** Cloudflare could not be reached. Rate limits are the only guard left. */
        UNAVAILABLE,
        /** This server has no key, or a wrong one. */
        MISCONFIGURED
    }

    private static final Logger log = LoggerFactory.getLogger(TurnstileVerifier.class);

    private final TurnstileProperties properties;
    private final RestClient client;

    public TurnstileVerifier(TurnstileProperties properties) {
        this.properties = properties;
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(properties.timeout()).build());
        factory.setReadTimeout(properties.timeout());
        this.client = RestClient.builder().requestFactory(factory).build();
        if (properties.secretKey().isBlank()) {
            log.warn("Turnstile: no campusvibe.auth.turnstile.secret-key configured - "
                    + "sign-in by email is refused. Google sign-in is unaffected.");
        }
    }

    public Result verify(String token) {
        if (properties.secretKey().isBlank()) return Result.MISCONFIGURED;

        boolean missing = token == null || token.isBlank();
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("secret", properties.secretKey());
        form.add("response", missing ? "missing" : token);

        JsonNode answer;
        try {
            answer = client.post()
                    .uri(properties.verifyUrl())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    // Cloudflare answers some refusals with a 4xx and a normal
                    // body. That is an answer, not an outage.
                    .exchange((request, response) -> {
                        if (response.getStatusCode().is5xxServerError()) {
                            throw new RestClientException("HTTP " + response.getStatusCode().value());
                        }
                        return response.bodyTo(JsonNode.class);
                    });
        } catch (RestClientException e) {
            log.warn("Turnstile is unreachable, relying on rate limits: {}", e.toString());
            return Result.UNAVAILABLE;
        }

        List<String> errors = new ArrayList<>();
        if (answer != null) {
            answer.path("error-codes").forEach(code -> errors.add(code.asString("")));
        }
        if (errors.contains("invalid-input-secret") || errors.contains("missing-input-secret")) {
            log.error("Turnstile rejected this server's secret key; sign-in by email is refused");
            return Result.MISCONFIGURED;
        }
        if (errors.contains("internal-error")) {
            log.warn("Turnstile reported an internal error, relying on rate limits");
            return Result.UNAVAILABLE;
        }
        // The missing check matters with Cloudflare's always-passes test key,
        // which accepts any token at all.
        boolean passed = !missing && answer != null && answer.path("success").asBoolean(false);
        return passed ? Result.PASSED : Result.REFUSED;
    }
}
