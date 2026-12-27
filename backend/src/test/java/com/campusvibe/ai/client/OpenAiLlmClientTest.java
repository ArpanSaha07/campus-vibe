package com.campusvibe.ai.client;

import com.campusvibe.ai.config.OpenAiProperties;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

/** The client against a real HTTP server on this machine, never the provider. */
class OpenAiLlmClientTest {

    private HttpServer server;
    private OpenAiLlmClient client;
    private volatile String answer;

    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/v1/chat/completions", exchange -> {
            exchange.getRequestBody().readAllBytes();
            byte[] bytes = answer.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "text/event-stream");
            exchange.sendResponseHeaders(200, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort();
        client = new OpenAiLlmClient(RestClient.create(baseUrl),
                new OpenAiProperties("test-key", "embed", baseUrl, Duration.ofSeconds(2), Duration.ofSeconds(5),
                        0, "chat", 100, Duration.ofSeconds(5)),
                new JsonMapper());
    }

    @AfterEach
    void stop() {
        client.shutdown();
        server.stop(0);
    }

    private static LlmRequest request() {
        return new LlmRequest("test", List.of(new LlmRequest.Message(LlmRequest.Role.USER, "hi")), "answer", Map.of("type", "object"));
    }

    @Test
    void readsAStreamedAnswer() {
        answer = """
                data: {"choices":[{"delta":{"content":"Hel"}}]}

                data: {"choices":[{"delta":{"content":"lo"},"finish_reason":"stop"}]}

                data: [DONE]

                """;
        List<String> fragments = new ArrayList<>();

        assertThat(client.streamTurn(request(), fragments::add).text()).isEqualTo("Hello");
        assertThat(fragments).containsExactly("Hel", "lo");
    }

    /** Jackson 3 throws this unchecked, so a catch of IOException alone lets it through. */
    @Test
    void aChunkThatIsNotJsonIsTheProviderBeingUnavailable() {
        answer = "data: {\"choices\": [broken\n\n";

        LlmException failure = catchThrowableOfType(LlmException.class, () -> client.streamTurn(request(), text -> {}));

        assertThat(failure).isNotNull();
        assertThat(failure.reason()).isEqualTo(LlmException.Reason.UNAVAILABLE);
    }
}
