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

import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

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

    private static final Duration WARM_UP_TIMEOUT = Duration.ofSeconds(10);
    /** Class loading is paid once per JVM, however many verifiers it builds. */
    private static final AtomicBoolean WARMED_UP = new AtomicBoolean();

    private final TurnstileProperties properties;
    private final RestClient client;

    public TurnstileVerifier(TurnstileProperties properties) {
        this.properties = properties;
        this.client = clientWithTimeout(properties.timeout());
        if (properties.secretKey().isBlank()) {
            log.warn("Turnstile: no campusvibe.auth.turnstile.secret-key configured - "
                    + "sign-in by email is refused. Google sign-in is unaffected.");
        } else if (WARMED_UP.compareAndSet(false, true)) {
            warmUp();
        }
    }

    private static RestClient clientWithTimeout(Duration timeout) {
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(timeout).build());
        factory.setReadTimeout(timeout);
        return RestClient.builder().requestFactory(factory).build();
    }

    /**
     * Makes one call to a throwaway socket on this machine, so that the HTTP and
     * JSON classes are loaded before a visitor is waiting.
     *
     * <p>The timeout is meant to measure Cloudflare, but the first call in a JVM
     * also pays for loading those classes. On a busy machine that alone used up
     * the timeout, and a healthy Cloudflare was reported as down, which skips the
     * bot check (BUG-074). Nothing here leaves the machine, and a failure only
     * means the first real call is slower.
     */
    private static void warmUp() {
        try (ServerSocket server = new ServerSocket(0, 1, InetAddress.getLoopbackAddress())) {
            Thread.ofVirtual().start(() -> answerOnce(server));
            post(clientWithTimeout(WARM_UP_TIMEOUT),
                    "http://127.0.0.1:" + server.getLocalPort() + "/", "warm-up", "warm-up");
        } catch (IOException | RuntimeException e) {
            // Never worth failing startup over.
            log.debug("Turnstile warm-up did not complete: {}", e.toString());
        }
    }

    private static void answerOnce(ServerSocket server) {
        try (Socket socket = server.accept()) {
            socket.setSoTimeout((int) WARM_UP_TIMEOUT.toMillis());
            byte[] request = new byte[4096];
            if (socket.getInputStream().read(request) == -1) return;
            String body = "{\"success\":false}";
            socket.getOutputStream().write(("HTTP/1.1 200 OK\r\n"
                    + "Content-Type: application/json\r\n"
                    + "Content-Length: " + body.length() + "\r\n"
                    + "Connection: close\r\n\r\n" + body).getBytes(StandardCharsets.US_ASCII));
            // Until the client hangs up: closing with its form unread would
            // reset the connection, and could take the answer with it.
            while (socket.getInputStream().read(request) != -1) { }
        } catch (IOException e) {
            log.debug("Turnstile warm-up answer failed: {}", e.toString());
        }
    }

    public Result verify(String token) {
        if (properties.secretKey().isBlank()) return Result.MISCONFIGURED;

        boolean missing = token == null || token.isBlank();
        JsonNode answer;
        try {
            answer = post(client, properties.verifyUrl(), properties.secretKey(),
                    missing ? "missing" : token);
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

    private static JsonNode post(RestClient client, String url, String secret, String token) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("secret", secret);
        form.add("response", token);
        return client.post()
                .uri(url)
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
    }
}
