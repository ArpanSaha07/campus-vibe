package com.campusvibe.event;

import org.junit.jupiter.api.Test;

import java.util.Locale;

import static org.assertj.core.api.Assertions.assertThat;

class EventSlugGeneratorTest {
    @Test
    void normalizesAccentsPunctuationAndWhitespace() {
        assertThat(EventSlugGenerator.prefix("  McGill’s CAFÉ — Trivia & Games!  "))
                .isEqualTo("mcgills-cafe-trivia-games");
        assertThat(EventSlugGenerator.prefix("🎉 !!!")).isEqualTo("event");
        assertThat(EventSlugGenerator.prefix("東京")).isEqualTo("event");
    }

    @Test
    void truncatesAtAWordBoundaryWithASingleWordFallback() {
        assertThat(EventSlugGenerator.prefix("a".repeat(35) + " extra words"))
                .isEqualTo("a".repeat(35));
        assertThat(EventSlugGenerator.prefix("a".repeat(40) + " more"))
                .isEqualTo("a".repeat(40));
        assertThat(EventSlugGenerator.prefix("a".repeat(50))).hasSize(40);
    }

    @Test
    void isLocaleIndependentAndAppendsSixRandomCharacters() {
        Locale previous = Locale.getDefault();
        try {
            Locale.setDefault(Locale.forLanguageTag("tr-TR"));
            assertThat(new EventSlugGenerator().generate("INTRO TO AI"))
                    .matches("intro-to-ai-[a-z0-9]{6}");
        } finally {
            Locale.setDefault(previous);
        }
    }
}
