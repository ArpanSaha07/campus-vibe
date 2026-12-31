package com.campusvibe.club;

import com.campusvibe.clubadmin.AuditEntityType;
import com.campusvibe.clubadmin.ClubAuditAction;
import com.campusvibe.clubadmin.ClubAuditService;
import com.campusvibe.exception.ResourceNotFoundException;
import com.campusvibe.instagram.InstagramPublishService;
import com.campusvibe.s3.MediaKeys;
import com.campusvibe.user.User;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Deletes a club for good, with its events (ADR-036). Platform admins only,
 * which {@code ClubController} enforces.
 *
 * <p>Follows, the team, events, RSVPs and saves all cascade from the
 * {@code clubs} row. What is written out here is the rest: the activity log,
 * which outlives the club on purpose (V17), and the Instagram account, which
 * would otherwise bring the club back at the next import.
 */
@Service
public class ClubDeletionService {

    private final JdbcTemplate jdbc;
    private final ClubAuditService auditService;

    public ClubDeletionService(JdbcTemplate jdbc, ClubAuditService auditService) {
        this.jdbc = jdbc;
        this.auditService = auditService;
    }

    /**
     * What is left to do once the delete has committed.
     *
     * @param media stored objects of the club and its events. Deleted inside the
     *              transaction, a rollback would leave a club without pictures
     * @param team  addresses of the owner and admins, to be told
     */
    public record DeletedClub(String name, int events, List<String> media, List<String> team) {}

    @Transactional
    public DeletedClub delete(String clubId, User admin) {
        // Locked first, so an event published at this moment waits and is refused.
        Map<String, Object> club = jdbc.queryForList(
                        "SELECT name, logo, social_links FROM clubs WHERE id = ? FOR UPDATE", clubId)
                .stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Club with id [%s] not found".formatted(clubId)));

        List<String> media = ownedMedia(clubId, (String) club.get("logo"));
        int events = jdbc.queryForObject(
                "SELECT count(*) FROM events WHERE organizer_id = ?", Integer.class, clubId);

        // Read before the rows go. ACTIVE only: someone invited, or who has left,
        // does not run the club.
        List<String> team = jdbc.queryForList("""
                SELECT u.email FROM club_admin_assignments a JOIN users u ON u.id = a.user_id
                WHERE a.club_id = ? AND a.status = 'ACTIVE' ORDER BY u.email
                """, String.class, clubId);

        keepLogErasable(clubId);
        retireInstagramAccount(clubId, (String) club.get("social_links"));
        auditService.record(clubId, admin, ClubAuditAction.CLUB_DELETED, AuditEntityType.CLUB, clubId,
                ClubAuditService.metadata(
                        "clubName", (String) club.get("name"),
                        "eventsDeleted", String.valueOf(events)));
        jdbc.update("DELETE FROM clubs WHERE id = ?", clubId);
        return new DeletedClub((String) club.get("name"), events, media, team);
    }

    /** Only keys under the club's and its events' own prefixes, never a seeded URL. */
    private List<String> ownedMedia(String clubId, String logo) {
        List<String> clubKeys = new ArrayList<>(jdbc.queryForList(
                "SELECT url FROM club_images WHERE club_id = ?", String.class, clubId));
        clubKeys.add(logo);
        List<String> owned = new ArrayList<>(
                clubKeys.stream().filter(key -> MediaKeys.belongsToClub(key, clubId)).toList());
        jdbc.query("""
                SELECT i.event_id, i.url FROM event_images i
                JOIN events e ON e.id = i.event_id WHERE e.organizer_id = ?
                """, row -> {
            if (MediaKeys.belongsToEvent(row.getString("url"), row.getLong("event_id"))) {
                owned.add(row.getString("url"));
            }
        }, clubId);
        owned.addAll(jdbc.queryForList("""
                SELECT i.url FROM event_draft_images i
                JOIN event_drafts d ON d.id = i.draft_id WHERE d.club_id = ?
                """, String.class, clubId));
        return owned;
    }

    /**
     * Writes the account id beside each name in the club's log.
     *
     * <p>Closing an account takes the person's name out of every entry (ADR-035)
     * and finds those entries through the assignment or transfer they are about.
     * Both go with the club, so without this the name would stay for good.
     */
    private void keepLogErasable(String clubId) {
        // Local to this transaction. The trigger then allows a change to who an
        // entry names, and nothing else (V50).
        jdbc.queryForObject("SELECT set_config('campusvibe.erasing_account', 'on', TRUE)", String.class);

        jdbc.update("""
                UPDATE club_audit_logs l
                SET metadata = l.metadata || jsonb_build_object('targetUserId', u.id::text)
                FROM club_admin_assignments a
                JOIN users u ON u.id = a.user_id
                             OR (a.user_id IS NULL AND lower(u.email) = lower(a.invited_email))
                WHERE l.club_id = ? AND l.entity_type = 'CLUB_ADMIN_ASSIGNMENT' AND l.entity_id = a.id::text
                  AND l.metadata ->> 'targetName' IS NOT NULL
                """, clubId);
        for (String[] person : new String[][]{
                {"targetName", "targetUserId", "to_user_id"},
                {"toName", "toUserId", "to_user_id"},
                {"fromName", "fromUserId", "from_user_id"}}) {
            jdbc.update("""
                    UPDATE club_audit_logs l
                    SET metadata = l.metadata || jsonb_build_object(?::text, t.%s::text)
                    FROM club_ownership_transfers t
                    WHERE l.club_id = ? AND l.entity_type = 'CLUB_OWNERSHIP_TRANSFER' AND l.entity_id = t.id::text
                      AND l.metadata ->> ? IS NOT NULL
                    """.formatted(person[2]), person[1], clubId, person[0]);
        }
    }

    /**
     * Stops imports from the club's Instagram account, unless another club names
     * the same one: then it is unlinked, and the next import finds that club.
     */
    private void retireInstagramAccount(String clubId, String socialLinks) {
        jdbc.update("""
                UPDATE instagram_sources s
                SET club_id = NULL, enabled = TRUE, club_opted_in = FALSE,
                    club_deleted_at = CASE WHEN EXISTS (
                        SELECT 1 FROM clubs c WHERE c.id <> ?
                          AND position('instagram.com/' || s.handle || '"' IN lower(c.social_links)) > 0
                    ) THEN NULL ELSE now() END
                WHERE s.club_id = ? OR (s.club_id IS NULL AND s.handle = ?)
                """, clubId, clubId, InstagramPublishService.instagramHandleOf(socialLinks));
    }
}
