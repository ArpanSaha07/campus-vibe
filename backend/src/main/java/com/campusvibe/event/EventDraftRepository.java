package com.campusvibe.event;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

/** {@code event_drafts} and their photos (V60). */
@Repository
public class EventDraftRepository {

    private static final String SELECT = """
            SELECT d.id, d.club_id, d.fields::text AS fields, d.updated_at, d.source_handle, d.source_url,
                   d.source_story_url, d.source_story_expires_at, d.review_reasons::text AS review_reasons,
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
                rs.getInt("image_count"), rs.getObject("updated_at", OffsetDateTime.class).toInstant(),
                rs.getString("source_handle"), sourceOf(rs).currentUrl(),
                List.of(objectMapper.readValue(rs.getString("review_reasons"), String[].class)));
    }

    private static EventSource sourceOf(ResultSet rs) throws SQLException {
        OffsetDateTime expires = rs.getObject("source_story_expires_at", OffsetDateTime.class);
        return new EventSource(rs.getString("source_handle"), rs.getString("source_url"),
                rs.getString("source_story_url"), expires == null ? null : expires.toInstant());
    }

    /** The last one worked on first. */
    public List<EventDraftDTO> findByClub(String clubId) {
        return jdbc.query(SELECT + "WHERE d.club_id = ? ORDER BY d.updated_at DESC, d.id DESC", rows, clubId);
    }

    /** Of every club this person owns or helps run, in the same order. */
    public List<EventDraftDTO> findForTeamMember(Long userId) {
        return jdbc.query(SELECT + """
                WHERE d.club_id IN (
                    SELECT a.club_id FROM club_admin_assignments a WHERE a.user_id = ? AND a.status = 'ACTIVE')
                ORDER BY d.updated_at DESC, d.id DESC
                """, rows, userId);
    }

    /**
     * Imported drafts that only a platform admin can finish: no club was matched,
     * or nobody but a platform admin runs the club.
     */
    public List<EventDraftDTO> findForPlatformAdmins() {
        return jdbc.query(SELECT + """
                WHERE d.source_handle IS NOT NULL AND NOT EXISTS (
                    SELECT 1 FROM club_admin_assignments a
                    WHERE a.club_id = d.club_id AND a.status = 'ACTIVE' AND NOT EXISTS (
                        SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                        WHERE ur.user_id = a.user_id AND r.name = 'ROLE_ADMIN'))
                ORDER BY d.created_at DESC, d.id DESC
                """, rows);
    }

    /** Where an imported draft was read, or empty for one a person started. */
    public Optional<EventSource> findSource(long id) {
        return jdbc.query("SELECT * FROM event_drafts WHERE id = ? AND source_handle IS NOT NULL",
                (rs, n) -> sourceOf(rs), id).stream().findFirst();
    }

    /** True while nobody has changed an imported draft. */
    public boolean isUntouchedImport(long id) {
        return !jdbc.queryForList("""
                SELECT id FROM event_drafts
                WHERE id = ? AND source_handle IS NOT NULL AND updated_at = created_at
                """, Long.class, id).isEmpty();
    }

    /** Imported drafts nobody touched whose event is over, or that had no date for a month. */
    public List<Long> findStaleImports() {
        return jdbc.queryForList("""
                SELECT d.id FROM event_drafts d
                JOIN instagram_event_candidates c ON c.draft_id = d.id
                WHERE d.updated_at = d.created_at
                  AND COALESCE(c.end_time, d.created_at + interval '30 days') < NOW()
                ORDER BY d.id
                """, Long.class);
    }

    /**
     * Records what became of an import, before its draft goes. A deleted one is
     * remembered, so that the next story about the event does not bring it back.
     */
    public void settleImport(long id, Long eventId, Long reviewerId) {
        jdbc.update("""
                UPDATE instagram_event_candidates
                SET status = ?, event_id = ?, reviewed_by = ?, reviewed_at = NOW(), updated_at = NOW()
                WHERE draft_id = ? AND status = 'DRAFTED'
                """, eventId == null ? "REJECTED" : "PUBLISHED", eventId, reviewerId, id);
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

    public long insertImported(String clubId, EventDraftFields fields, EventSource source, List<String> reasons) {
        return jdbc.queryForObject("""
                INSERT INTO event_drafts (club_id, fields, source_handle, source_url, source_story_url,
                                          source_story_expires_at, review_reasons)
                VALUES (?, CAST(? AS jsonb), ?, ?, ?, ?, CAST(? AS jsonb)) RETURNING id
                """, Long.class, clubId, objectMapper.writeValueAsString(fields), source.handle(), source.url(),
                source.storyUrl(),
                source.storyExpiresAt() == null ? null : source.storyExpiresAt().atOffset(ZoneOffset.UTC),
                objectMapper.writeValueAsString(reasons));
    }

    public void setClub(long id, String clubId) {
        jdbc.update("UPDATE event_drafts SET club_id = ?, updated_at = NOW() WHERE id = ?", clubId, id);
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
