package com.campusvibe.event;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Who saved an event and who is going, read from the event's side. */
@Repository
public class EventAudience {

    private static final Duration NEW = Duration.ofDays(7);

    private final JdbcTemplate jdbc;

    public EventAudience(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Every event of the club, soonest first. */
    public List<EventCountsDTO> countsFor(String clubId, Instant now) {
        return jdbc.query("""
                SELECT e.id, e.slug, e.title, e.date_time, e.end_time,
                       (SELECT COUNT(*) FROM user_event_rsvps r WHERE r.event_id = e.id) AS going,
                       (SELECT COUNT(*) FROM user_saved_events s WHERE s.event_id = e.id) AS saved,
                       (SELECT COUNT(*) FROM user_event_rsvps r
                        WHERE r.event_id = e.id AND r.created_at > ?) AS new_going,
                       (SELECT COUNT(*) FROM user_registration_reminders m WHERE m.event_id = e.id) AS reminders
                FROM events e
                WHERE e.organizer_id = ?
                ORDER BY e.date_time, e.id
                """,
                (rs, row) -> new EventCountsDTO(rs.getLong("id"), rs.getString("slug"), rs.getString("title"),
                        rs.getObject("date_time", OffsetDateTime.class).toInstant(),
                        rs.getObject("end_time", OffsetDateTime.class).toInstant(),
                        rs.getInt("going"), rs.getInt("saved"), rs.getInt("new_going"),
                        rs.getInt("reminders")),
                now.minus(NEW).atOffset(ZoneOffset.UTC), clubId);
    }

    public EventParticipantsDTO participantsOf(long eventId) {
        List<String> names = jdbc.queryForList("""
                SELECT u.name FROM user_event_rsvps r
                JOIN users u ON u.id = r.user_id
                WHERE r.event_id = ?
                ORDER BY LOWER(u.name), u.id
                """, String.class, eventId);
        Integer saved = jdbc.queryForObject(
                "SELECT COUNT(*) FROM user_saved_events WHERE event_id = ?", Integer.class, eventId);
        return new EventParticipantsDTO(names.size(), saved == null ? 0 : saved, names);
    }

    /**
     * When this person first saved or joined each of their events. One from
     * before V56 has no time and is left out.
     */
    public Map<Long, Instant> sinceWhen(long userId) {
        Map<Long, Instant> since = new HashMap<>();
        jdbc.query("""
                SELECT event_id, MIN(created_at) AS since FROM (
                    SELECT event_id, created_at FROM user_event_rsvps WHERE user_id = ?
                    UNION ALL
                    SELECT event_id, created_at FROM user_saved_events WHERE user_id = ?
                ) mine
                GROUP BY event_id
                HAVING COUNT(*) = COUNT(created_at)
                """,
                rs -> {
                    since.put(rs.getLong("event_id"), rs.getObject("since", OffsetDateTime.class).toInstant());
                }, userId, userId);
        return since;
    }
}
