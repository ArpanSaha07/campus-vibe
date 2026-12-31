package com.campusvibe.ai.feature.planner;

import com.campusvibe.search.SearchRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;

/**
 * The planner's retrieval sources other than search: what this user saved,
 * is going to and follows, and what is simply on soonest.
 *
 * <p>Every event query here applies the same {@link PlannerIntent.Window} as
 * the search leg: still running at its start, which is never before now
 * (ADR-020's {@code end_time > now()}), and starting before its end. So no
 * source can offer an event that has ended, and when the prompt names a day,
 * none can offer another day's (spec 2026-11-26-planner-topic-and-date-retrieval).
 */
@Repository
public class PlannerCandidateRepository {

    private static final String IN_WINDOW =
            "e.end_time > :windowFrom AND e.date_time < :windowTo";

    /** One date of each repeating event: its first in the window. */
    private static final String NEXT_IN_WINDOW =
            IN_WINDOW + " AND " + SearchRepository.NEXT_OF_SERIES.formatted(":windowFrom");

    private final NamedParameterJdbcTemplate jdbc;

    public PlannerCandidateRepository(JdbcTemplate jdbcTemplate) {
        this.jdbc = new NamedParameterJdbcTemplate(jdbcTemplate);
    }

    /** Events this user saved or said they are going to. */
    public List<Long> savedOrGoing(long userId, PlannerIntent.Window window) {
        return jdbc.queryForList("""
                SELECT e.id FROM events e
                WHERE e.id IN (SELECT event_id FROM user_saved_events WHERE user_id = :userId
                               UNION
                               SELECT event_id FROM user_event_rsvps WHERE user_id = :userId)
                  AND %s
                ORDER BY e.date_time
                """.formatted(IN_WINDOW),
                params(window).addValue("userId", userId), Long.class);
    }

    /** Events run by the clubs this user follows, soonest first. */
    public List<Long> fromFollowedClubs(long userId, PlannerIntent.Window window, int limit) {
        return jdbc.queryForList("""
                SELECT e.id FROM events e
                JOIN user_followed_clubs f ON f.club_id = e.organizer_id
                WHERE f.user_id = :userId AND %s
                ORDER BY e.date_time
                LIMIT :limit
                """.formatted(NEXT_IN_WINDOW),
                params(window).addValue("userId", userId).addValue("limit", limit), Long.class);
    }

    /** Events run by these clubs, soonest first: the follow-up to a clubs answer. */
    public List<Long> fromClubs(Collection<String> clubIds, PlannerIntent.Window window, int limit) {
        if (clubIds.isEmpty()) {
            return List.of();
        }
        return jdbc.queryForList("""
                SELECT e.id FROM events e
                WHERE e.organizer_id IN (:clubIds) AND %s
                ORDER BY e.date_time
                LIMIT :limit
                """.formatted(NEXT_IN_WINDOW),
                params(window).addValue("clubIds", clubIds).addValue("limit", limit), Long.class);
    }

    /**
     * Running now or starting soonest, whatever they are about. The only
     * source that can answer a prompt like <em>what's on right now?</em>, which
     * names nothing search could match.
     */
    public List<Long> soonest(PlannerIntent.Window window, int limit) {
        return jdbc.queryForList("""
                SELECT e.id FROM events e
                WHERE %s
                ORDER BY e.date_time
                LIMIT :limit
                """.formatted(NEXT_IN_WINDOW),
                params(window).addValue("limit", limit), Long.class);
    }

    /** The end of the calendar, last first, for a prompt that asks for the last event. */
    public List<Long> last(PlannerIntent.Window window, int limit) {
        return jdbc.queryForList("""
                SELECT e.id FROM events e
                WHERE %s
                ORDER BY e.date_time DESC
                LIMIT :limit
                """.formatted(NEXT_IN_WINDOW),
                params(window).addValue("limit", limit), Long.class);
    }

    /** Every event this user is going to, ended or not: what the agent may cancel (ADR-023). */
    public List<Long> goingEventIds(long userId) {
        return jdbc.queryForList("SELECT event_id FROM user_event_rsvps WHERE user_id = :userId",
                new MapSqlParameterSource("userId", userId), Long.class);
    }

    /** Every event this user saved, ended or not: what the agent may unsave (ADR-023). */
    public List<Long> savedEventIds(long userId) {
        return jdbc.queryForList("SELECT event_id FROM user_saved_events WHERE user_id = :userId",
                new MapSqlParameterSource("userId", userId), Long.class);
    }

    public List<String> followedClubIds(long userId) {
        return jdbc.queryForList("SELECT club_id FROM user_followed_clubs WHERE user_id = :userId",
                new MapSqlParameterSource("userId", userId), String.class);
    }

    /** The user's own interests (V20), the vocabulary event topics share (ADR-001). */
    public List<String> interestSlugs(long userId) {
        return jdbc.queryForList("SELECT interest_slug FROM user_interests WHERE user_id = :userId",
                new MapSqlParameterSource("userId", userId), String.class);
    }

    /** Events tagged with any of these topics, soonest first: the source a named topic filters to. */
    public List<Long> withTopics(Collection<String> topics, PlannerIntent.Window window, int limit) {
        if (topics.isEmpty()) {
            return List.of();
        }
        return jdbc.queryForList("""
                SELECT e.id FROM events e
                WHERE e.id IN (SELECT event_id FROM event_topic_assignments WHERE interest_slug IN (:topics))
                  AND %s
                ORDER BY e.date_time
                LIMIT :limit
                """.formatted(NEXT_IN_WINDOW),
                params(window).addValue("topics", topics).addValue("limit", limit), Long.class);
    }

    /** How many events are in the window, a repeating one counted once. */
    public int count(PlannerIntent.Window window) {
        Integer count = jdbc.queryForObject("SELECT count(*) FROM events e WHERE " + NEXT_IN_WINDOW,
                params(window), Integer.class);
        return count == null ? 0 : count;
    }

    /** One of the student's own events: going, saved or both. */
    public record OwnEvent(long id, String title, Instant start, Instant end, String location, String organizer,
                           boolean going, boolean saved, boolean ended) {}

    /** The student's own events that have not ended, soonest first. */
    public List<OwnEvent> ownUpcoming(long userId, Instant now, int limit) {
        return own(userId, now, limit, false, "e.end_time > :now ORDER BY e.date_time, e.id");
    }

    /** The student's own events that are over, latest first. */
    public List<OwnEvent> ownPast(long userId, Instant now, int limit) {
        return own(userId, now, limit, true, "e.end_time <= :now ORDER BY e.date_time DESC, e.id");
    }

    private List<OwnEvent> own(long userId, Instant now, int limit, boolean ended, String which) {
        return jdbc.query("""
                SELECT e.id, e.title, e.date_time, e.end_time, e.location, c.name AS organizer,
                       r.event_id IS NOT NULL AS going, s.event_id IS NOT NULL AS saved
                FROM events e
                JOIN clubs c ON c.id = e.organizer_id
                LEFT JOIN user_event_rsvps r ON r.event_id = e.id AND r.user_id = :userId
                LEFT JOIN user_saved_events s ON s.event_id = e.id AND s.user_id = :userId
                WHERE (r.event_id IS NOT NULL OR s.event_id IS NOT NULL) AND %s
                LIMIT :limit
                """.formatted(which),
                new MapSqlParameterSource("userId", userId).addValue("now", utc(now)).addValue("limit", limit),
                (rs, n) -> new OwnEvent(rs.getLong("id"), rs.getString("title"),
                        rs.getObject("date_time", OffsetDateTime.class).toInstant(),
                        rs.getObject("end_time", OffsetDateTime.class).toInstant(),
                        rs.getString("location"), rs.getString("organizer"),
                        rs.getBoolean("going"), rs.getBoolean("saved"), ended));
    }

    /** What the student chose to say about their studies. Every part may be missing. */
    public record Studies(String faculty, String degree, List<String> subjects) {

        static final Studies NONE = new Studies(null, null, List.of());
    }

    public Studies studies(long userId) {
        MapSqlParameterSource user = new MapSqlParameterSource("userId", userId);
        List<String> subjects = jdbc.queryForList(
                "SELECT subject FROM user_profile_subjects WHERE user_id = :userId ORDER BY subject", user, String.class);
        return jdbc.query("SELECT faculty, degree FROM user_profiles WHERE user_id = :userId", user,
                        (rs, n) -> new Studies(rs.getString("faculty"), rs.getString("degree"), subjects))
                .stream().findFirst().orElse(Studies.NONE);
    }

    /** Clubs about any of these topics, or in the category of the same kind. */
    public List<String> clubsWithTopics(Collection<String> topics, Collection<String> categories) {
        if (topics.isEmpty()) {
            return List.of();
        }
        return jdbc.queryForList("""
                SELECT c.id FROM clubs c
                WHERE c.category_slug IN (:categories)
                   OR EXISTS (SELECT 1 FROM club_interests i WHERE i.club_id = c.id AND i.interest_slug IN (:topics))
                ORDER BY c.id
                """,
                new MapSqlParameterSource("topics", topics)
                        .addValue("categories", categories.isEmpty() ? List.of("") : categories), String.class);
    }

    /** Clubs for a prompt that names no kind: most shared interests first, then most followed. */
    public List<String> clubsFor(long userId, int limit) {
        return jdbc.queryForList("""
                SELECT c.id FROM clubs c
                ORDER BY (SELECT count(*) FROM club_interests i JOIN user_interests u ON u.interest_slug = i.interest_slug
                          WHERE i.club_id = c.id AND u.user_id = :userId) DESC,
                         c.followers DESC, c.id
                LIMIT :limit
                """,
                new MapSqlParameterSource("userId", userId).addValue("limit", limit), String.class);
    }

    /** Every club's id and name, to find the ones a prompt names. */
    public List<PlannerClubNames.Named> clubNames() {
        return jdbc.query("SELECT id, name FROM clubs ORDER BY name",
                (rs, n) -> new PlannerClubNames.Named(rs.getString("id"), rs.getString("name")));
    }

    private static MapSqlParameterSource params(PlannerIntent.Window window) {
        return new MapSqlParameterSource("windowFrom", utc(window.from())).addValue("windowTo", utc(window.to()));
    }

    static OffsetDateTime utc(Instant instant) {
        return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
    }
}
