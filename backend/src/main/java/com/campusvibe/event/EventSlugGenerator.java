package com.campusvibe.event;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.text.Normalizer;
import java.util.Locale;

/** Public URL names, independent of database ids. ADR-037. */
@Component
public class EventSlugGenerator {
    private static final String ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
    private final SecureRandom random = new SecureRandom();

    public String generate(String title) {
        StringBuilder slug = new StringBuilder(prefix(title)).append('-');
        for (int i = 0; i < 6; i++) {
            slug.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        return slug.toString();
    }

    static String prefix(String title) {
        String value = Normalizer.normalize(title, Normalizer.Form.NFKD)
                .replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT)
                .replaceAll("['’]", "").replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-|-$", "");
        if (value.length() > 40) {
            int boundary = value.lastIndexOf('-', 40);
            value = value.substring(0, boundary > 0 ? boundary : 40);
        }
        return value.isEmpty() ? "event" : value;
    }
}
