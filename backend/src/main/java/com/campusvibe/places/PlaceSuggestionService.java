package com.campusvibe.places;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.JsonNode;

import java.net.http.HttpClient;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Suggests places as a club types, through Google's Autocomplete (New).
 *
 * <p>Called from here and not from the browser, so the key stays on the server
 * (ADR-040). Suggestions are a help, never a condition: with no key, or when
 * Google fails, the answer is an empty list and the club types the place itself.
 */
@Service
@EnableConfigurationProperties(GooglePlacesProperties.class)
public class PlaceSuggestionService {

    private static final Logger log = LoggerFactory.getLogger(PlaceSuggestionService.class);

    /** Only these are read, and Google asks for the list. */
    private static final String FIELDS =
            "suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat";

    /**
     * Montreal, centred on McGill. It must be said: without it Google goes by the
     * caller's address, which is our server's. A preference and not a limit, so a
     * ski trip can still find its hill.
     */
    private static final Map<String, Object> AROUND_MONTREAL = Map.of("circle", Map.of(
            "center", Map.of("latitude", 45.5048, "longitude", -73.5772),
            "radius", 30_000.0));

    private final GooglePlacesProperties properties;
    private final RestClient client;

    public PlaceSuggestionService(GooglePlacesProperties properties) {
        this.properties = properties;
        if (!properties.isConfigured()) {
            log.info("GOOGLE_PLACES_API_KEY is not set; the event form suggests no places");
        }
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(properties.timeout()).build());
        factory.setReadTimeout(properties.timeout());
        this.client = RestClient.builder().baseUrl(properties.baseUrl()).requestFactory(factory).build();
    }

    public List<PlaceSuggestionDTO> suggest(String typed) {
        if (!properties.isConfigured() || typed.isBlank()) return List.of();
        JsonNode answer;
        try {
            answer = client.post()
                    .uri("/v1/places:autocomplete")
                    .header("X-Goog-Api-Key", properties.apiKey())
                    .header("X-Goog-FieldMask", FIELDS)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "input", typed.trim(),
                            "languageCode", "en",
                            "regionCode", "ca",
                            "includedRegionCodes", List.of("ca"),
                            "locationBias", AROUND_MONTREAL))
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientException e) {
            // Also how a used-up daily quota or a wrong key shows.
            log.warn("Google Places suggested nothing: {}", e.getMessage());
            return List.of();
        }

        List<PlaceSuggestionDTO> places = new ArrayList<>();
        if (answer == null) return places;
        for (JsonNode suggestion : answer.path("suggestions")) {
            JsonNode place = suggestion.path("placePrediction");
            JsonNode words = place.path("structuredFormat");
            String id = place.path("placeId").asString("");
            String name = words.path("mainText").path("text").asString("");
            if (id.isEmpty() || name.isEmpty()) continue;
            places.add(new PlaceSuggestionDTO(id, name,
                    shortAddress(words.path("secondaryText").path("text").asString(""))));
        }
        return places;
    }

    /** `Rue University, Montréal, QC, Canada` without the part everyone here knows. */
    private static String shortAddress(String address) {
        return address.replaceFirst("(^|, )Canada$", "").replaceFirst("(^|, )QC$", "");
    }
}
