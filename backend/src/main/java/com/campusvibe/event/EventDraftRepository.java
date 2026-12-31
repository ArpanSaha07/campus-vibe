package com.campusvibe.event;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

/** {@code event_drafts} and their photos (V60). */
@Repository
public class EventDraftRepository {

    private static final String SELECT = """
            SELECT d.id, d.club_id, d.fields::text AS fields, d.updated_at,
                   (SELECT COUNT(*) FROM event_draft_images i WHERE i.draft_id = d.id) AS image_count
            FROM event_drafts d
            """;

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;
    private final RowMapper<EventDraftDTO> rows;

    public EventDraftRepository(JdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
        this.rows = (rs, n) -> new EventDraftDTO(rs.getLong("id"), rs.getString("club_id"),
                objectMapper.readValue(rs.getString("fields"), EventDraftFields.class),
                rs.getInt("image_count"), rs.getObject("updated_at", OffsetDateTime.class).toInstant());
    }

    /** The last one worked on first. */
    public List<EventDraftDTO> findByClub(String clubId) {
        return jdbc.query(SELECT + "WHERE d.club_id = ? ORDER BY d.updated_at DESC, d.id DESC", rows, clubId);
    }

    public Optional<EventDraftDTO> find(long id) {
        return jdbc.query(SELECT + "WHERE d.id = ?", rows, id).stream().findFirst();
    }

    /** Holds the draft until the transaction ends, so that it is published once and its photos stay in order. */
    public boolean lock(long id) {
        return !jdbc.queryForList("SELECT id FROM event_drafts WHERE id = ? FOR UPDATE", Long.class, id).isEmpty();
    }

    public int count(String clubId) {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM event_drafts WHERE club_id = ?", Integer.class, clubId);
        return count == null ? 0 : count;
    }

    public long insert(String clubId, EventDraftFields fields) {
        return jdbc.queryForObject(
                "INSERT INTO event_drafts (club_id, fields) VALUES (?, CAST(? AS jsonb)) RETURNING id",
                Long.class, clubId, objectMapper.writeValueAsString(fields));
    }

    public void update(long id, EventDraftFields fields) {
        jdbc.update("UPDATE event_drafts SET fields = CAST(? AS jsonb), updated_at = NOW() WHERE id = ?",
                objectMapper.writeValueAsString(fields), id);
    }

    public void delete(long id) {
        jdbc.update("DELETE FROM event_drafts WHERE id = ?", id);
    }

    /** The stored keys, the banner first. */
    public List<String> images(long id) {
        return jdbc.queryForList("SELECT url FROM event_draft_images WHERE draft_id = ? ORDER BY sort_order",
                String.class, id);
    }

    public void replaceImages(long id, List<String> keys) {
        jdbc.update("DELETE FROM event_draft_images WHERE draft_id = ?", id);
        for (int i = 0; i < keys.size(); i++) {
            jdbc.update("INSERT INTO event_draft_images (draft_id, sort_order, url) VALUES (?, ?, ?)",
                    id, i, keys.get(i));
        }
    }
}
