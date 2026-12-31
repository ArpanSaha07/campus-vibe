package com.campusvibe.event;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Reserves a candidate until the enclosing event creation transaction commits. */
@Repository
public class EventSlugRepository {
    private final JdbcTemplate jdbc;

    public EventSlugRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public boolean reserve(String slug) {
        // Separate statements: after waiting for a concurrent creator, READ COMMITTED
        // must take a fresh snapshot before checking its newly committed slug.
        // A hash collision only serializes unrelated creators; it cannot mix events.
        jdbc.query("SELECT pg_advisory_xact_lock(54, hashtext(?))", rs -> { }, slug);
        return !Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM events WHERE slug = ?)", Boolean.class, slug));
    }
}
