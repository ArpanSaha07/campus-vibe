package com.campusvibe.ai.feature.planner;

import java.time.Duration;

/**
 * The planner's bounds, all decided by Arpan (AI planner plan, 2026-09-15, and
 * spec 2026-09-16-planner-backend). The page states several of them too, in
 * {@code frontend/app/lib/planner.ts}; change both or neither.
 */
public final class PlannerLimits {

    /** Saved chats per user. Creating one more deletes the least recently active. */
    public static final int MAX_CONVERSATIONS = 15;

    /** Messages per user per America/Toronto day, across every chat. */
    public static final int DAILY_MESSAGES = 15;

    /** Longest message, in characters. The page's MAX_PROMPT_LENGTH. */
    public static final int MAX_PROMPT_LENGTH = 1000;

    /** Messages a chat holds; a send that would pass it is refused with an error frame. */
    public static final int MAX_MESSAGES_PER_CONVERSATION = 40;

    /** Earlier messages sent to the model with each new one. */
    public static final int HISTORY_MESSAGES = 10;

    /** Candidates offered to the model per message. */
    public static final int MAX_CANDIDATE_EVENTS = 15;
    public static final int MAX_CANDIDATE_CLUBS = 12;

    /** The student's own events told to the model: still to come, and already over. */
    public static final int MAX_OWN_EVENTS = 30;
    public static final int MAX_PAST_EVENTS = 10;

    /** Followed clubs named to the model. */
    public static final int MAX_FOLLOWED_CLUBS = 40;

    /** Picks kept in one answer: one card row. */
    public static final int MAX_PICKS = 6;

    /**
     * Tool rounds per turn before the model must answer (ADR-023). A turn costs
     * one message however many it uses (Arpan, 2026-11-16).
     */
    public static final int MAX_TOOL_ROUNDS = 4;

    /** Ids one tool call may act on; the same bound as one card row. */
    public static final int MAX_IDS_PER_TOOL_CALL = 6;

    /**
     * How far ahead retrieval looks. A year, because clubs announce galas and
     * hackathons months ahead and a student asking for every event means those
     * too (BUG-080). It was 30 days. Running events are always in.
     */
    public static final Duration WINDOW = Duration.ofDays(365);

    /** A chat's title is its first message cut to this many characters. */
    public static final int TITLE_LENGTH = 60;

    private PlannerLimits() {}
}
