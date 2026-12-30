package com.campusvibe.user;

import com.campusvibe.clubadmin.AssignmentStatus;
import com.campusvibe.clubadmin.ClubAdminAssignmentRepository;
import com.campusvibe.clubadmin.ClubRole;
import com.campusvibe.exception.RequestValidationException;
import com.campusvibe.exception.ResourceNotFoundException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Deletes an account and everything about the person (ADR-035).
 *
 * <p>Almost all of it goes with the {@code users} row, because every table that
 * belongs to a person cascades from it. What is written out here is the rest:
 * rows that name someone by address or by a copied name, and the stored
 * follower counts. <strong>A new table that identifies a person must either
 * cascade from {@code users} or be added here.</strong>
 */
@Service
public class AccountClosureService {

	/** The three refusals, in Arpan's words. Also in lib/account-closure.ts. */
	static final String TRANSFER_PLATFORM = "Transfer platform ownership to another person.";
	static final String TRANSFER_CLUBS = "Transfer club/s ownership to another person.";
	static final String LEAVE_CLUBS = "Leave the club/s you are admin of.";

	private static final String GONE = "Deleted account";

	private final UserRepository userRepository;
	private final ClubAdminAssignmentRepository assignmentRepository;
	private final JdbcTemplate jdbc;

	public AccountClosureService(UserRepository userRepository,
	                             ClubAdminAssignmentRepository assignmentRepository,
	                             JdbcTemplate jdbc) {
		this.userRepository = userRepository;
		this.assignmentRepository = assignmentRepository;
		this.jdbc = jdbc;
	}

	/**
	 * @return stored pictures of a club proposal still waiting, which goes with
	 *         the account, to delete once this has committed
	 */
	@Transactional
	public List<String> close(Long userId) {
		// Locked first, so an invitation accepted at the same moment waits
		// rather than giving a club an administrator who is about to vanish.
		if (jdbc.queryForList("SELECT id FROM users WHERE id = ? FOR UPDATE", userId).isEmpty()) {
			throw new ResourceNotFoundException("Account not found");
		}
		User user = userRepository.findById(userId).orElseThrow();

		List<String> blockers = blockersFor(user);
		if (!blockers.isEmpty()) {
			throw new RequestValidationException(String.join(" ", blockers));
		}

		String email = user.getEmail().toLowerCase(Locale.ROOT);
		// Before the assignments and transfers go: they are how an entry that
		// holds only a name is known to be about this person.
		eraseFromAuditLog(userId, email);

		jdbc.update("""
				UPDATE clubs SET followers = GREATEST(0, followers - 1)
				WHERE id IN (SELECT club_id FROM user_followed_clubs WHERE user_id = ?)
				""", userId);
		jdbc.update("DELETE FROM club_admin_assignments WHERE lower(invited_email) = ?", email);
		jdbc.update("DELETE FROM login_codes WHERE lower(email) = ?", email);
		List<String> media = jdbc.queryForList("""
				SELECT logo FROM club_creation_requests WHERE user_id = ? AND logo IS NOT NULL
				UNION ALL
				SELECT i.url FROM club_creation_request_images i
				JOIN club_creation_requests r ON r.id = i.request_id WHERE r.user_id = ?
				""", String.class, userId, userId);
		jdbc.update("DELETE FROM users WHERE id = ?", userId);
		return media;
	}

	private List<String> blockersFor(User user) {
		Set<ClubRole> clubRoles = assignmentRepository
				.findByUserIdAndStatus(user.getId(), AssignmentStatus.ACTIVE).stream()
				.map(assignment -> assignment.getRole())
				.collect(Collectors.toSet());

		List<String> blockers = new ArrayList<>();
		if (user.hasRole(RoleName.ROLE_ADMIN)) blockers.add(TRANSFER_PLATFORM);
		if (clubRoles.contains(ClubRole.CLUB_OWNER)) blockers.add(TRANSFER_CLUBS);
		if (clubRoles.contains(ClubRole.CLUB_ADMIN)) blockers.add(LEAVE_CLUBS);
		return blockers;
	}

	/**
	 * Keeps each club's history and takes the person out of it.
	 *
	 * <p>Names are matched through the row an entry is about, never by comparing
	 * them: two students can share one.
	 */
	private void eraseFromAuditLog(Long userId, String email) {
		// Local to this transaction. See V50.
		jdbc.queryForObject(
				"SELECT set_config('campusvibe.erasing_account', 'on', TRUE)", String.class);

		jdbc.update("""
				UPDATE club_audit_logs SET actor_name = ?, actor_user_id = NULL
				WHERE actor_user_id = ?
				""", GONE, userId);

		for (String key : List.of("ownerEmail", "targetEmail", "invitedEmail", "requestedBy")) {
			jdbc.update("""
					UPDATE club_audit_logs SET metadata = jsonb_set(metadata, ARRAY[?::text], to_jsonb(?::text))
					WHERE lower(metadata ->> ?) = ?
					""", key, GONE, key, email);
		}

		eraseName("targetName", "CLUB_ADMIN_ASSIGNMENT", """
				SELECT id::text FROM club_admin_assignments
				WHERE user_id = ? OR (user_id IS NULL AND lower(invited_email) = ?)
				""", userId, email);
		for (String key : List.of("targetName", "toName")) {
			eraseName(key, "CLUB_OWNERSHIP_TRANSFER",
					"SELECT id::text FROM club_ownership_transfers WHERE to_user_id = ?", userId);
		}
		eraseName("fromName", "CLUB_OWNERSHIP_TRANSFER",
				"SELECT id::text FROM club_ownership_transfers WHERE from_user_id = ?", userId);

		// A deleted club's assignments and transfers are gone, so
		// ClubDeletionService left the account's id beside each name.
		for (String who : List.of("target", "to", "from")) {
			jdbc.update("""
					UPDATE club_audit_logs SET metadata = jsonb_set(metadata, ARRAY[?::text], to_jsonb(?::text)) - ?::text
					WHERE metadata ->> ? = ?
					""", who + "Name", GONE, who + "UserId", who + "UserId", String.valueOf(userId));
		}
	}

	private void eraseName(String key, String entityType, String entityIds, Object... idArguments) {
		List<Object> arguments = new ArrayList<>(List.of(key, GONE, key, entityType));
		arguments.addAll(List.of(idArguments));
		jdbc.update("""
				UPDATE club_audit_logs SET metadata = jsonb_set(metadata, ARRAY[?::text], to_jsonb(?::text))
				WHERE metadata ->> ? IS NOT NULL AND entity_type = ? AND entity_id IN (%s)
				""".formatted(entityIds), arguments.toArray());
	}
}
