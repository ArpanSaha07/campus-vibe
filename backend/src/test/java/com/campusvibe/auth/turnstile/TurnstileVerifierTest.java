package com.campusvibe.auth.turnstile;

import com.campusvibe.auth.turnstile.TurnstileVerifier.Result;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

/** Against a local stand-in for Cloudflare, over real HTTP. */
class TurnstileVerifierTest {

    private HttpServer cloudflare;
    private volatile int status = 200;
    private volatile String answer = "{\"success\":true}";
    private volatile String received;
    private volatile long delayMillis;
    private final AtomicInteger calls = new AtomicInteger();

    @BeforeEach
    void start() throws Exception {
        cloudflare = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        cloudflare.createContext("/", exchange -> {
            calls.incrementAndGet();
            received = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            try {
                Thread.sleep(delayMillis);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            byte[] body = answer.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        cloudflare.start();
    }

    @AfterEach
    void stop() {
        cloudflare.stop(0);
    }

    private TurnstileVerifier verifier(String secret) {
        return new TurnstileVerifier(new TurnstileProperties(secret,
                "http://127.0.0.1:" + cloudflare.getAddress().getPort() + "/siteverify",
                Duration.ofMillis(500)));
    }

    @Test
    void aGenuineTokenPasses() {
        assertThat(verifier("key").verify("token")).isEqualTo(Result.PASSED);
        assertThat(received).contains("secret=key").contains("response=token");
    }

    @Test
    void aRejectedTokenIsRefusedWhateverTheStatus() {
        answer = "{\"success\":false,\"error-codes\":[\"timeout-or-duplicate\"]}";
        assertThat(verifier("key").verify("token")).isEqualTo(Result.REFUSED);
        status = 400;
        assertThat(verifier("key").verify("token")).isEqualTo(Result.REFUSED);
    }

    /** Or a bot could skip the check by claiming Cloudflare was down. */
    @Test
    void aMissingTokenIsRefusedWhileCloudflareIsUpEvenIfItWouldAcceptAnything() {
        assertThat(verifier("key").verify(null)).isEqualTo(Result.REFUSED);
        assertThat(verifier("key").verify(" ")).isEqualTo(Result.REFUSED);
        assertThat(calls).hasValue(2);
    }

    @Test
    void withCloudflareDownBothAMissingAndAPresentTokenAreUnavailable() {
        TurnstileVerifier verifier = verifier("key");
        cloudflare.stop(0);
        assertThat(verifier.verify(null)).isEqualTo(Result.UNAVAILABLE);
        assertThat(verifier.verify("token")).isEqualTo(Result.UNAVAILABLE);
    }

    @Test
    void aServerErrorOrATimeoutCountsAsDown() {
        status = 503;
        assertThat(verifier("key").verify("token")).isEqualTo(Result.UNAVAILABLE);
        status = 200;
        answer = "{\"success\":false,\"error-codes\":[\"internal-error\"]}";
        assertThat(verifier("key").verify("token")).isEqualTo(Result.UNAVAILABLE);
        answer = "{\"success\":true}";
        delayMillis = 1500;
        assertThat(verifier("key").verify("token")).isEqualTo(Result.UNAVAILABLE);
    }

    @Test
    void aBlankOrRejectedKeyIsAMisconfigurationNotAPass() {
        assertThat(verifier("").verify("token")).isEqualTo(Result.MISCONFIGURED);
        assertThat(calls).hasValue(0);
        answer = "{\"success\":false,\"error-codes\":[\"invalid-input-secret\"]}";
        assertThat(verifier("wrong").verify("token")).isEqualTo(Result.MISCONFIGURED);
    }
}
