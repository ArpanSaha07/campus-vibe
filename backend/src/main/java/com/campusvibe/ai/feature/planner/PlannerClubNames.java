package com.campusvibe.ai.feature.planner;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Finds the clubs a prompt calls by name: <em>what is McHacks organizing?</em>,
 * <em>tell me about MAIS</em>.
 *
 * <p>Pure. A club is known by its name without <em>McGill</em> and by the short
 * name in its brackets. A short name in capitals must be typed in capitals, and
 * a one-word name that is also an English word (<em>Compete</em>) must be
 * capitalised inside the sentence, or <em>I want to compete</em> would name it.
 */
final class PlannerClubNames {

    record Named(String id, String name) {}

    private static final Pattern IN_BRACKETS = Pattern.compile("\\(([^)]+)\\)");
    private static final Pattern INNER_CAPITAL = Pattern.compile("[a-z][A-Z]");
    private static final int SHORTEST = 3;

    private PlannerClubNames() {}

    static Set<String> in(String prompt, Collection<Named> clubs) {
        Set<String> found = new LinkedHashSet<>();
        String text = PlannerIntent.normalise(prompt);
        for (Named club : clubs) {
            if (names(prompt, text, club.name())) {
                found.add(club.id());
            }
        }
        return found;
    }

    private static boolean names(String prompt, String text, String name) {
        Matcher brackets = IN_BRACKETS.matcher(name);
        while (brackets.find()) {
            String shortName = brackets.group(1).strip();
            if (shortName.length() >= SHORTEST && word(prompt, text, shortName)) {
                return true;
            }
        }
        String core = brackets.replaceAll(" ").replaceAll("(?i)\\b(?:(?:at|of|de) )?mcgill(?: university)?\\b", " ").strip();
        if (core.length() < SHORTEST) {
            return false;
        }
        String plain = PlannerIntent.normalise(core);
        return plain.strip().contains(" ") ? text.contains(plain) : word(prompt, text, core);
    }

    /** One word: any case when its capitals make it a name (McHacks), else exactly as written. */
    private static boolean word(String prompt, String text, String word) {
        if (INNER_CAPITAL.matcher(word).find()) {
            return text.contains(PlannerIntent.normalise(word));
        }
        Matcher exact = Pattern.compile("(?<![\\p{L}\\d])" + Pattern.quote(word) + "(?![\\p{L}\\d])").matcher(prompt);
        // The first word of a sentence is capitalised anyway, so it proves nothing.
        return exact.find() && (word.equals(word.toUpperCase()) || !prompt.substring(0, exact.start()).isBlank());
    }
}
