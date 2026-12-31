package com.campusvibe.places;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

/** Google Places. The key is optional: without one nothing is suggested. */
@ConfigurationProperties(prefix = "campusvibe.places")
public record GooglePlacesProperties(
        @DefaultValue("") String apiKey,
        @DefaultValue("https://places.googleapis.com") String baseUrl,
        // Somebody is typing. A late suggestion is worth less than none.
        @DefaultValue("3s") Duration timeout
) {
    public boolean isConfigured() {
        return !apiKey.isBlank();
    }

    /** Without the key, so it cannot reach a log. */
    @Override
    public String toString() {
        return "GooglePlacesProperties[apiKey=%s, baseUrl=%s, timeout=%s]"
                .formatted(isConfigured() ? "***redacted***" : "<not set>", baseUrl, timeout);
    }
}
