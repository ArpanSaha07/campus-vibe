package com.campusvibe.ai.feature.planner;

import java.text.Normalizer;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * What a planner prompt asks for, read without the model: the topics, the
 * stretch of time, and which of a few kinds of question it is
 * (specs 2026-11-26-planner-topic-and-date-retrieval and 2026-12-31-planner-answers).
 *
 * <p>Pure, so it is tested without a database. Topics come from the
 * {@code interest_catalogue} labels and slugs plus {@link #SYNONYMS}, and a
 * group expands to its children, so <em>tech</em> reaches an event tagged only
 * {@code software-development}. Time is read by {@link PlannerDates}.
 *
 * <p><b>Only a follow-up inherits.</b> <em>What about tomorrow?</em> keeps the
 * topic before it; <em>give me all the events</em> does not keep the weekend
 * before it, which used to answer that there were none (BUG-080).
 *
 * @param topics         the slugs asked about, groups expanded; empty when none is named
 * @param range          the time asked about, or null when none is named
 * @param rangeInherited the time came from an earlier message, so it may be dropped when it fits nothing
 * @param followUp       the prompt leans on what was said before
 * @param everything     every event is asked for, not a kind of event
 * @param everyOfKind    all of something is asked for, such as all the cultural events
 * @param others         something other than the last answer is asked for
 * @param aboutPrevious  the events of the clubs just recommended are asked for
 * @param aboutFollowed  the events of the clubs the student follows are asked for
 * @param byInterests    the student's own interests are the topic
 * @param byProgram      the student's own program or faculty is the topic
 */
public record PlannerIntent(Set<String> topics, Window range, boolean rangeInherited, boolean followUp,
                            boolean everything, boolean everyOfKind, boolean others, boolean aboutPrevious, boolean aboutFollowed,
                            boolean byInterests, boolean byProgram) {

    /** A half-open stretch of time: events overlapping it count. */
    public record Window(Instant from, Instant to) {

        public boolean isEmpty() {
            return !from.isBefore(to);
        }
    }

    /** One row of the catalogue, as much of it as matching needs. */
    public record Topic(String slug, String label, String parentSlug) {}

    /**
     * Words a student uses for a topic that its label does not contain.
     * Matching ignores a trailing s, so these are singular.
     */
    static final Map<String, String> SYNONYMS = Map.ofEntries(
            Map.entry("tech", "tech"),
            Map.entry("technology", "tech"),
            Map.entry("technologie", "tech"),
            Map.entry("coding", "software-development"),
            Map.entry("programming", "software-development"),
            Map.entry("software", "software-development"),
            Map.entry("dev", "software-development"),
            Map.entry("developer", "software-development"),
            Map.entry("ai", "ai-machine-learning"),
            Map.entry("ml", "ai-machine-learning"),
            Map.entry("machine learning", "ai-machine-learning"),
            Map.entry("data", "data-science"),
            Map.entry("web", "web-development"),
            Map.entry("hackathon", "hackathons"),
            Map.entry("concert", "music"),
            Map.entry("gig", "music"),
            Map.entry("musique", "music"),
            Map.entry("gym", "sports-fitness"),
            Map.entry("workout", "sports-fitness"),
            Map.entry("job", "careers"),
            Map.entry("internship", "careers"),
            Map.entry("recruiting", "careers"),
            Map.entry("emploi", "careers"),
            Map.entry("volunteer", "volunteering"),
            Map.entry("benevolat", "volunteering"),
            Map.entry("startup", "entrepreneurship"),
            Map.entry("outdoor", "outdoors"),
            Map.entry("party", "parties"),
            Map.entry("snack", "food-drink"),
            Map.entry("pizza", "food-drink"),
            Map.entry("nourriture", "food-drink"),
            Map.entry("french", "french-conversation"),
            Map.entry("gaming", "games"));

    /**
     * Label words too common in other senses to name a topic on their own:
     * <em>what's running now</em> is not about running.
     */
    private static final Set<String> AMBIGUOUS = Set.of("running");

    /**
     * Words that say a prompt is a request for events or clubs, or when, and say
     * nothing about what. Left in, an any-word keyword query matches nearly every
     * event on them: on 2026-11-26, 18 of 30. <em>Club</em> is in nearly every
     * club's name.
     */
    private static final Set<String> FILLER = Set.of(
            "event", "events", "happening", "happen", "happens", "today", "tonight", "tomorrow",
            "weekend", "week", "next", "suggest", "suggestion", "suggestions", "recommend",
            "recommendation", "recommendations", "any", "anything", "something", "thing", "things",
            "stuff", "show", "find", "upcoming", "soon", "now", "campus", "mcgill", "montreal",
            "plan", "planner", "go", "going", "attend", "on", "near",
            "club", "clubs", "join", "follow", "following", "student", "students", "society", "people",
            "like", "month", "give", "tell", "available", "platform", "evenement", "evenements",
            "des", "les", "une", "pour", "dans", "soir", "semaine", "fin", "demain");

    private static final String EVENT_WORDS = "(?:events?|happening|evenements?|activities|activites|things to do)";
    private static final String BEFORE = "(?:these|those|them|they|their|it|its|that one|this one)";

    /** Leans on the last answer: opens like a follow-up, or points back at something. */
    private static final Pattern FOLLOW_UP = Pattern.compile(
            "^ (?:(?:what|how) about|and|or|but|also|only|just|make (?:it|them)|ok|okay|yes|sure|et|aussi|plutot) "
                    + "|\\b(?:" + BEFORE + "|instead|others?|another|else|more|similar|same|different|swap|replace|both"
                    + "|calmer|cheaper|closer|quieter|earlier|later|autres?"
                    + "|the (?:first|second|third|fourth|last|other)(?: one)?)\\b");
    private static final Pattern NOUN = Pattern.compile("\\b(?:" + EVENT_WORDS + "|clubs?)\\b");

    private static final Pattern EVERYTHING = Pattern.compile(
            "\\b(?:all|every|each|list|tous|toutes)\\b.*\\b" + EVENT_WORDS + "\\b|\\beverything\\b"
                    + "|\\bhow many " + EVENT_WORDS + "\\b|^ (?:happening|events?|evenements?) $"
                    + "|\\b(?:last|latest|final) event\\b");
    private static final Pattern LAST = Pattern.compile("\\b(?:last|latest|final) event\\b");
    /**
     * The other words of a request for every event. Any word beyond these and
     * {@link #FILLER} says which events: cultural is no topic in the catalogue,
     * so all the cultural events was answered with the total of all events (BUG-084).
     */
    private static final Set<String> ASKING = Set.copyOf(List.of((
            "a an all the that this these are is be s of in at on to for from and or with by every each everything list out "
                    + "how many what whats which where when there here theres you your have has got i im id me my we us "
                    + "can could would will please pls do does see view display get know want wanna need look looking "
                    + "about around currently current right present entire whole full complete ever calendar site website app "
                    + "page campusvibe vibe hi hello hey ok okay just so taking place coming up being held open posted listed "
                    + "activity activities day days evening night morning afternoon year years date dates "
                    + "monday tuesday wednesday thursday friday saturday sunday january february march april may june july "
                    + "august september october november december st nd rd th pm am later until before after between "
                    + "sign rsvp register save bookmark book add follow "
                    + "tous toutes tout sur ce cet cette quels quelles quel quelle sont est il y de la le du au aux donne "
                    + "donnez moi montre montrez liste qu qui que se passe disponibles disponible activites aujourd hui mois "
                    + "lundi mardi mercredi jeudi vendredi samedi dimanche").split(" ")));
    private static final Pattern OTHERS = Pattern.compile(
            "\\b(?:like (?:these|those|this|that|them|it)|similar|more|others?|another|else|different|autres?)\\b");
    /** <em>Tell me more</em> is about the same thing, not another one. */
    private static final Pattern MORE_ABOUT = Pattern.compile(
            "\\b(?:more (?:about|info|information|details?|on)|tell me more|other (?:people|students))\\b");
    /** Turns away from the last answer, so its topic no longer holds; its day still does. */
    private static final Pattern CONTRAST = Pattern.compile(
            "\\b(?:calmer|quieter|less|different|relaxing|chill|plus calme)\\b");
    private static final Pattern FOLLOWED = Pattern.compile(
            "\\b(?:clubs? (?:that )?(?:i|im|ive) (?:am )?(?:already )?(?:follow|following|followed|in)|my clubs|followed clubs)\\b");
    private static final Pattern DOING = Pattern.compile(
            "\\b(?:" + EVENT_WORDS + "|doing|hosting|organi[sz]ing|planning|running|up to|coming up)\\b");
    private static final Pattern OF_PREVIOUS = Pattern.compile("\\b(?:these|those|them|they|their)\\b");
    private static final Pattern INTERESTS = Pattern.compile("\\bmy interests?\\b|\\bmes interets\\b");
    private static final Pattern PROGRAM = Pattern.compile(
            "\\b(?:my|mon|ma) (?:program(?:me)?|major|minor|faculty|degree|field|studies|department|faculte)\\b");

    /** @param earlierPrompts what the student said before, newest first */
    public static PlannerIntent parse(String prompt, List<String> earlierPrompts,
                                      Collection<Topic> catalogue, Instant now) {
        String current = normalise(prompt);
        Set<String> topics = topicsIn(current, catalogue);
        Window range = PlannerDates.rangeIn(current, now).orElse(null);
        boolean everything = EVERYTHING.matcher(current).find() && !OF_PREVIOUS.matcher(current).find();
        boolean followUp = !everything && isFollowUp(current);
        boolean ofKind = !topics.isEmpty() || !LAST.matcher(current).find() && namesAKind(current);

        boolean rangeInherited = false;
        boolean keepsTopic = !CONTRAST.matcher(current).find();
        // Clubs like these, twice: walk back while each message leaned on the one before it.
        if (followUp) {
            for (String earlier : earlierPrompts) {
                String text = normalise(earlier);
                if (topics.isEmpty() && keepsTopic) {
                    topics = topicsIn(text, catalogue);
                }
                if (range == null) {
                    range = PlannerDates.rangeIn(text, now).orElse(null);
                    rangeInherited = range != null;
                }
                if (!isFollowUp(text)) {
                    break;
                }
            }
        }
        boolean aboutFollowed = FOLLOWED.matcher(current).find() && DOING.matcher(current).find();
        return new PlannerIntent(Set.copyOf(topics), range, rangeInherited, followUp,
                everything && !ofKind, everything && ofKind,
                OTHERS.matcher(current).find() && !MORE_ABOUT.matcher(current).find(),
                OF_PREVIOUS.matcher(current).find() && DOING.matcher(current).find(),
                aboutFollowed,
                INTERESTS.matcher(current).find(),
                PROGRAM.matcher(current).find());
    }

    private static boolean namesAKind(String text) {
        return Stream.of(text.strip().split(" "))
                .anyMatch(word -> !word.matches("\\d+(?:am|pm|st|nd|rd|th|h)?") && !FILLER.contains(word)
                        && !ASKING.contains(word));
    }

    /** Points back, or is too short to stand alone: <em>tomorrow?</em>, <em>with food</em>. */
    private static boolean isFollowUp(String text) {
        return FOLLOW_UP.matcher(text).find()
                || !text.isBlank() && text.strip().split(" ").length <= 3 && !NOUN.matcher(text).find();
    }

    /** The same question without a time an earlier message named. */
    PlannerIntent withoutRange() {
        return new PlannerIntent(topics, null, false, followUp, everything, everyOfKind, others, aboutPrevious, aboutFollowed,
                byInterests, byProgram);
    }

    /**
     * The window every event source applies: still attendable (ADR-020),
     * starting within {@link PlannerLimits#WINDOW}, and inside the range when
     * one was named.
     */
    public Window window(Instant now) {
        Instant to = now.plus(PlannerLimits.WINDOW);
        if (range == null) {
            return new Window(now, to);
        }
        Instant from = range.from().isAfter(now) ? range.from() : now;
        return new Window(from, range.to().isBefore(to) ? range.to() : to);
    }

    /** The prompt without the words that say nothing about what, for the keyword leg. */
    public static String keywordText(String text) {
        if (text == null) {
            return "";
        }
        return Pattern.compile("\\s+").splitAsStream(text.strip())
                .filter(word -> !FILLER.contains(normalise(word).strip()))
                .collect(Collectors.joining(" "));
    }

    static Set<String> topicsIn(String text, Collection<Topic> catalogue) {
        if (text.isBlank()) {
            return Set.of();
        }
        Map<String, Topic> bySlug = new HashMap<>();
        Map<String, List<String>> children = new HashMap<>();
        for (Topic topic : catalogue) {
            bySlug.put(topic.slug(), topic);
            if (topic.parentSlug() != null) {
                children.computeIfAbsent(topic.parentSlug(), parent -> new ArrayList<>()).add(topic.slug());
            }
        }

        Set<String> named = new LinkedHashSet<>();
        for (Topic topic : catalogue) {
            for (String phrase : phrasesOf(topic)) {
                if (!AMBIGUOUS.contains(phrase) && mentions(text, phrase)) {
                    named.add(topic.slug());
                }
            }
        }
        SYNONYMS.forEach((phrase, slug) -> {
            if (bySlug.containsKey(slug) && mentions(text, phrase)) {
                named.add(slug);
            }
        });

        Set<String> expanded = new LinkedHashSet<>(named);
        for (String slug : named) {
            expanded.addAll(children.getOrDefault(slug, List.of()));
        }
        return expanded;
    }

    /** The label, each side of an ampersand in it, and the slug as words. */
    private static Set<String> phrasesOf(Topic topic) {
        Set<String> phrases = new LinkedHashSet<>();
        String label = topic.label().toLowerCase(Locale.ROOT);
        phrases.add(normalise(label).strip());
        for (String part : label.split("&")) {
            phrases.add(normalise(part).strip());
        }
        phrases.add(normalise(topic.slug()).strip());
        phrases.removeIf(String::isBlank);
        return phrases;
    }

    /**
     * Whole words only, with or without a final s, either way round:
     * hackathons names the synonym hackathon, and career names the label Careers.
     */
    private static boolean mentions(String text, String phrase) {
        String stem = phrase.endsWith("s") && !phrase.endsWith("ss") ? phrase.substring(0, phrase.length() - 1) : phrase;
        return Pattern.compile("(?<![a-z0-9])" + Pattern.quote(stem) + "s?(?![a-z0-9])").matcher(text).find();
    }

    /** Lower case without accents, every run of anything but a letter or digit one space, padded. */
    static String normalise(String text) {
        if (text == null) {
            return "";
        }
        String plain = Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return " " + plain.toLowerCase(Locale.ROOT).replaceAll("(?<=[a-z])['’](?=(?:s|m|re|ve|d|ll|t)\\b)", "")
                .replaceAll("[^a-z0-9]+", " ").strip() + " ";
    }
}
