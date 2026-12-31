package com.campusvibe.places;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;

/** Against a local stand-in for Google, over real HTTP. */
class PlaceSuggestionServiceTest {

    private HttpServer google;
    private volatile int status = 200;
    private volatile String answer = "{}";
    private volatile String path;
    private volatile String key;
    private volatile String sent;

    @BeforeEach
    void start() throws Exception {
        google = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        google.createContext("/", exchange -> {
            path = exchange.getRequestURI().getPath();
            key = exchange.getRequestHeaders().getFirst("X-Goog-Api-Key");
            sent = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            byte[] body = answer.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        google.start();
    }

    @AfterEach
    void stop() {
        google.stop(0);
    }

    private PlaceSuggestionService service(String apiKey) {
        return new PlaceSuggestionService(new GooglePlacesProperties(apiKey,
                "http://127.0.0.1:" + google.getAddress().getPort(), Duration.ofSeconds(5)));
    }

    @Test
    void asksAroundMontrealAndShortensTheAddress() {
        answer = """
                {"suggestions":[
                  {"placePrediction":{"placeId":"ChIJ_a-1","structuredFormat":{
                    "mainText":{"text":"Trottier Building"},
                    "secondaryText":{"text":"Rue University, Montréal, QC, Canada"}}}},
                  {"placePrediction":{"placeId":"b2","structuredFormat":{
                    "mainText":{"text":"Trottier"},"secondaryText":{"text":"QC, Canada"}}}},
                  {"placePrediction":{"placeId":"c3","structuredFormat":{"mainText":{"text":"Mont Tremblant"}}}},
                  {"queryPrediction":{"text":{"text":"trottier near me"}}}
                ]}""";

        assertThat(service("key").suggest(" trottier ")).containsExactly(
                new PlaceSuggestionDTO("ChIJ_a-1", "Trottier Building", "Rue University, Montréal"),
                new PlaceSuggestionDTO("b2", "Trottier", ""),
                new PlaceSuggestionDTO("c3", "Mont Tremblant", ""));
        assertThat(path).isEqualTo("/v1/places:autocomplete");
        assertThat(key).isEqualTo("key");
        assertThat(sent).contains("\"input\":\"trottier\"", "locationBias", "45.5048", "-73.5772");
    }

    @Test
    void aGoogleErrorOrNoAnswerSuggestsNothing() {
        assertThat(service("key").suggest("trottier")).isEmpty();
        status = 429;
        assertThat(service("key").suggest("trottier")).isEmpty();
    }

    @Test
    void withoutAKeyOrAnyWordsGoogleIsNotAsked() {
        assertThat(service("").suggest("trottier")).isEmpty();
        assertThat(service("key").suggest("  ")).isEmpty();
        assertThat(path).isNull();
    }
}
