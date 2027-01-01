package com.campusvibe.ai.feature.planner;

import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.OptionalInt;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What a message asks for beyond finding something: an action, the student's
 * own events, a different pick. Pure, like {@link PlannerIntent}.
 *
 * <p><b>The tools are offered only when the words ask for them.</b> Given every
 * tool on every message, the real model followed a club when asked about one,
 * and said yes to an event when asked to swap a suggestion (BUG-082). A prompt
 * rule did not stop it, so a message that asks for no action carries no tools.
 */
final class PlannerAsks {

    /** Which of their own events a message is about. */
    enum Own { NONE, ALL, GOING, SAVED, NEXT, PAST }

    /** What can stand before a verb that is a request: not <em>clubs I follow</em>, not <em>a book club</em>. */
    private static final String REQUEST = "(?:^ |\\b(?:please|pls|and|then|also|actually|just|now|can you|could you|can u"
            + "|will you|would you|want you to|want to|wanna|would like to|id like to|id love to|need to|lets|help me"
            + "|go ahead and|but|yes|ok|okay|sure|no|svp|peux tu|pouvez vous|veux|voudrais) )";
    /** Wanting to go to a party is a search; wanting to go to the party is an RSVP. */
    private static final String NAMED = "(?! (?:to |in |with )?(?:a|an|some|any|something|more|new|other|un|une|des)\\b)";

    private static final Map<String, Pattern> ACTIONS = new LinkedHashMap<>();

    static {
        ACTIONS.put(PlannerTools.FOLLOW_CLUB, Pattern.compile(
                REQUEST + "(?:(?:re)?follow|suis|suivre|join" + NAMED + ")\\b"));
        ACTIONS.put(PlannerTools.UNFOLLOW_CLUB, Pattern.compile(
                REQUEST + "(?:unfollow|stop following|leave|quit|remove)\\b"));
        ACTIONS.put(PlannerTools.RSVP_EVENT, Pattern.compile(
                REQUEST + "(?:rsvp|register|reserve|enrol|enroll|participate|take part|sign (?:me|us) up|put me down"
                        + "|count me in|inscris moi|(?:attend|go)" + NAMED
                        + "|book(?! (?:club|event|launch|fair|swap|exchange|sale|talk|reading|lover)s?\\b))\\b"
                        + "|^ (?:im|i am|ill|i will|ill be|i will be) (?:going|go|attending|attend|coming)\\b" + NAMED));
        ACTIONS.put(PlannerTools.CANCEL_RSVP, Pattern.compile(
                REQUEST + "(?:cancel|un ?rsvp|withdraw|drop|remove|take me off|annule)\\b"
                        + "|\\bi (?:cant|cannot|wont|can t|am not|m not) (?:go|going|make it|attend|be going)\\b|^ im not going\\b"));
        ACTIONS.put(PlannerTools.SAVE_EVENT, Pattern.compile(
                REQUEST + "(?:save|bookmark|keep|enregistre|sauvegarde)\\b"));
        ACTIONS.put(PlannerTools.UNSAVE_EVENT, Pattern.compile(
                REQUEST + "(?:unsave|un ?bookmark|remove|delete|cancel)\\b"));
        ACTIONS.put(PlannerTools.OFFER_CALENDAR_LINK, Pattern.compile(
                "\\b(?:add|put|export|send|sync|save|include|ajoute|mets)\\b.*\\b(?:calendar|calendrier|gcal)\\b"));
    }

    /** Agrees to, or takes back, whatever was just said. */
    private static final Pattern CONFIRMS = Pattern.compile(
            "^ (?:(?:yes|yeah|yep|sure|ok|okay|please|do|it|that|this|go|ahead|both|all|of|them|undo|revert|oui|daccord) )+$");
    private static final Pattern ADDS_TO = Pattern.compile(
            "^ (?:and|also|now|too|both|all|the|that|this)\\b|\\b(?:too|as well)\\b");
    private static final Pattern ASKS = Pattern.compile(
            "\\b(?:what|which|when|who|whos|how|where|why|is|are|any|show|find|suggest|recommend|like|others?|more)\\b");

    private static final Pattern PAST = Pattern.compile(
            "\\b(?:did i (?:go|attend)|(?:events?|ones) i (?:went|attended|have been)|have i (?:been|attended)|my past events?)\\b");
    private static final Pattern SAVED = Pattern.compile(
            "\\b(?:(?:i|ive|i have|have i) (?:saved|bookmarked)|did i (?:save|bookmark)|my (?:saved|bookmarked|bookmarks?)"
                    + "|saved events|in my saves)\\b");
    private static final Pattern GOING = Pattern.compile(
            "\\b(?:am i (?:going|attending|signed|registered)"
                    + "|(?:i|ive|i have|have i|did i) (?:signed up|sign up|rsvp|rsvpd|rsvped|registered|register)|my rsvps?)\\b");
    private static final Pattern NEXT = Pattern.compile("\\bmy next (?:event|thing|plan)\\b");
    private static final Pattern ALL = Pattern.compile(
            "\\b(?:my (?:own |upcoming )?(?:events|schedule|plans|agenda|calendar)|what do i have|what have i got"
                    + "|mes evenements)\\b");
    /** Something new to go to, with their own events only in the way. */
    private static final Pattern SEARCHES = Pattern.compile(
            "\\b(?:find|suggest|recommend|something|anything|else|fits?|around|between|besides)\\b");
    private static final Pattern WHAT_ABOUT = Pattern.compile("^ (?:(?:what|how) about|and)\\b");

    private static final Pattern WHO_GOES = Pattern.compile(
            "\\b(?:who|whos|who s|whose)\\b.*\\b(?:going|attending|coming|rsvp|rsvpd|signed up)\\b|\\bare my friends\\b");
    private static final Pattern FRENCH = Pattern.compile(
            "\\b(?:des|les|une|est ce|qu est|quels?|quelles?|je|mes|mon|moi|pour|avec|dans|cette|ce soir|demain"
                    + "|evenements?|semaine|aujourd hui|y a t il|il y a|trouve|cherche|bonjour|salut|merci)\\b");
    private static final Pattern ENGLISH = Pattern.compile(
            "\\b(?:the|what|whats|which|is|are|any|find|show|suggest|events?|i|im|me|my|this|for|with|about)\\b");

    private static final List<String> PLACES = List.of("first", "second", "third", "fourth", "fifth", "sixth");
    private static final Pattern SWAP = Pattern.compile(
            "\\b(?:swap|replace|change|switch)\\b.*\\b(first|second|third|fourth|fifth|sixth|last)\\b");

    /** Both of them, with nothing named after it: <em>follow both McHacks and GDG</em> is clear. */
    private static final Pattern BOTH = Pattern.compile(
            "\\bboth(?: (?:of|them|these|those|clubs|events|please|pls|too|thanks))* $");
    private static final Pattern CLASH = Pattern.compile("\\b(?:clash|overlap|conflict)(?:e?s|ing)?\\b");
    private static final Pattern CLUBS = Pattern.compile("\\b(?:clubs?|society|societies|groups?|join)\\b");

    private PlannerAsks() {}

    /**
     * The names of the tools this message asks for.
     *
     * @param earlierPrompts what the student said before, newest first
     */
    static Set<String> tools(String prompt, List<String> earlierPrompts) {
        String text = PlannerIntent.normalise(prompt);
        Set<String> tools = new LinkedHashSet<>();
        ACTIONS.forEach((tool, asked) -> {
            if (asked.matcher(text).find()) tools.add(tool);
        });
        if (!tools.isEmpty()) {
            return tools;
        }
        if (CONFIRMS.matcher(text).matches() && !earlierPrompts.isEmpty()) {
            return ACTIONS.keySet();
        }
        // Follow McHacks, then: and the boxing club too.
        if (!earlierPrompts.isEmpty() && ADDS_TO.matcher(text).find() && !ASKS.matcher(text).find()) {
            return tools(earlierPrompts.get(0), List.of());
        }
        return tools;
    }

    /** @param earlierPrompts what the student said before, newest first */
    static Own own(String prompt, List<String> earlierPrompts) {
        if (!tools(prompt, earlierPrompts).isEmpty()) {
            return Own.NONE;
        }
        String text = PlannerIntent.normalise(prompt);
        Own own = ownIn(text);
        // What am I going to this week, then: what about next week?
        return own == Own.NONE && WHAT_ABOUT.matcher(text).find() && !earlierPrompts.isEmpty()
                ? ownIn(PlannerIntent.normalise(earlierPrompts.get(0))) : own;
    }

    private static Own ownIn(String text) {
        if (PAST.matcher(text).find()) return Own.PAST;
        if (NEXT.matcher(text).find()) return Own.NEXT;
        if (SAVED.matcher(text).find()) return Own.SAVED;
        if (GOING.matcher(text).find()) return Own.GOING;
        return ALL.matcher(text).find() && !SEARCHES.matcher(text).find() ? Own.ALL : Own.NONE;
    }

    /**
     * An action on both, when the last answer showed more than two. The real
     * model followed all six, so the reply asks which two and carries no tools (BUG-082).
     */
    static boolean unclearBoth(String prompt, int lastPicks) {
        return lastPicks > 2 && BOTH.matcher(PlannerIntent.normalise(prompt)).find();
    }

    static boolean clashes(String prompt) {
        return CLASH.matcher(PlannerIntent.normalise(prompt)).find();
    }

    static boolean aboutClubs(String prompt) {
        return CLUBS.matcher(PlannerIntent.normalise(prompt)).find();
    }

    static boolean whoIsGoing(String prompt) {
        return WHO_GOES.matcher(PlannerIntent.normalise(prompt)).find();
    }

    static boolean inFrench(String prompt) {
        String text = PlannerIntent.normalise(prompt);
        return FRENCH.matcher(text).find() && !ENGLISH.matcher(text).find();
    }

    /** Which of the last {@code size} picks is to be replaced, from 0. */
    static OptionalInt swapped(String prompt, int size) {
        Matcher swap = SWAP.matcher(PlannerIntent.normalise(prompt));
        if (!swap.find() || size == 0) {
            return OptionalInt.empty();
        }
        int place = swap.group(1).equals("last") ? size - 1 : PLACES.indexOf(swap.group(1));
        return place < size ? OptionalInt.of(place) : OptionalInt.empty();
    }
}
