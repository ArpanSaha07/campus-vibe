package com.campusvibe.user;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.club.Club;
import com.campusvibe.clubadmin.AssignmentStatus;
import com.campusvibe.clubadmin.ClubAdminAssignment;
import com.campusvibe.clubadmin.ClubRole;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Closing an account: who may not yet, and that nothing about the person stays. */
class AccountClosureIT extends AbstractIntegrationTest {

	private static final String ME = "/api/v1/users/me";

	private User someone(String name, String email) {
		User user = createUser(name, email, RoleName.ROLE_USER);
		user.setEmailVerified(true);
		return userRepository.save(user);
	}

	private ResultActions close(User user) throws Exception {
		return mockMvc.perform(delete(ME).header("Authorization", bearer(user)));
	}

	@Test
	void aPlatformAdminIsToldToTransferThePlatform() throws Exception {
		User admin = createUser("Ada", "ada@campus.com", RoleName.ROLE_USER, RoleName.ROLE_ADMIN);

		close(admin).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message", is("Transfer platform ownership to another person.")));

		assertTrue(userRepository.existsById(admin.getId()));
	}

	@Test
	void aClubOwnerIsToldToTransferTheirClubs() throws Exception {
		User owner = someone("Uma", "uma@campus.com");
		makeClubOwner(createClub("chess", "Chess Club"), owner);

		close(owner).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message", is("Transfer club/s ownership to another person.")));
	}

	@Test
	void aClubAdminIsToldToLeaveAndCanThenClose() throws Exception {
		Club chess = createClub("chess", "Chess Club");
		User admin = someone("Uma", "uma@campus.com");
		makeClubOwner(chess, someone("Omar", "omar@campus.com"));
		makeClubAdmin(chess, admin);

		close(admin).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message", is("Leave the club/s you are admin of.")));

		mockMvc.perform(delete(ME + "/managed-clubs/chess").header("Authorization", bearer(admin)))
				.andExpect(status().isNoContent());

		close(admin).andExpect(status().isNoContent());
		assertFalse(userRepository.existsById(admin.getId()));
	}

	@Test
	void someoneWithTwoReasonsIsToldBoth() throws Exception {
		User uma = someone("Uma", "uma@campus.com");
		makeClubOwner(createClub("chess", "Chess Club"), uma);
		makeClubAdmin(createClub("improv", "Improv"), uma);

		close(uma).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message", containsString("Transfer club/s ownership")))
				.andExpect(jsonPath("$.message", containsString("Leave the club/s")));
	}

	@Test
	void anOwnerCannotLeaveAndAStrangerHasNothingToLeave() throws Exception {
		User owner = someone("Uma", "uma@campus.com");
		makeClubOwner(createClub("chess", "Chess Club"), owner);

		mockMvc.perform(delete(ME + "/managed-clubs/chess").header("Authorization", bearer(owner)))
				.andExpect(status().isBadRequest());
		mockMvc.perform(delete(ME + "/managed-clubs/chess")
						.header("Authorization", bearer(someone("Sam", "sam@campus.com"))))
				.andExpect(status().isNotFound());
	}

	@Test
	void nobodyClosesAnAccountSignedOut() throws Exception {
		mockMvc.perform(delete(ME)).andExpect(status().is4xxClientError());
	}

	@Test
	void theFollowerCountGoesDownAndOldTokensStopWorking() throws Exception {
		createClub("chess", "Chess Club");
		User uma = someone("Uma", "uma@campus.com");
		mockMvc.perform(post(ME + "/followed-clubs").header("Authorization", bearer(uma))
						.contentType(MediaType.APPLICATION_JSON).content("{\"clubId\":\"chess\"}"))
				.andExpect(status().is2xxSuccessful());
		assertEquals(1, followers("chess"));

		close(uma).andExpect(status().isNoContent());

		assertEquals(0, followers("chess"));
		mockMvc.perform(get(ME).header("Authorization", bearer(uma)))
				.andExpect(status().is4xxClientError());
	}

	/**
	 * Reads every text column in the database rather than the tables this feature
	 * knows about, so a new table that copies a name or an address fails here.
	 */
	@Test
	void nothingInTheDatabaseNamesThemAfterwardsAndNobodyElseIsTouched() throws Exception {
		Club chess = createClub("chess", "Chess Club");
		User owner = someone("Omar", "omar@campus.com");
		User other = someone("Zephyrine Quill", "namesake@campus.com");
		User leaving = someone("Zephyrine Quill", "zephyrine@campus.com");
		makeClubOwner(chess, owner);

		// Every action below writes a name or an address into the activity log.
		for (User invited : List.of(leaving, other)) {
			mockMvc.perform(post("/api/v1/clubs/chess/admins/invitations")
							.header("Authorization", bearer(owner))
							.contentType(MediaType.APPLICATION_JSON)
							.content(objectMapper.writeValueAsString(Map.of("email", invited.getEmail()))))
					.andExpect(status().is2xxSuccessful());
			Long invitation = clubAdminAssignmentRepository
					.findInvitationsFor(invited.getId(), invited.getEmail(), AssignmentStatus.PENDING)
					.getFirst().getId();
			mockMvc.perform(post(ME + "/club-invitations/" + invitation + "/accept")
							.header("Authorization", bearer(invited)))
					.andExpect(status().isOk());
		}
		mockMvc.perform(delete(ME + "/managed-clubs/chess").header("Authorization", bearer(leaving)))
				.andExpect(status().isNoContent());

		// An invitation sent to the address, never tied to the account.
		ClubAdminAssignment waiting = new ClubAdminAssignment();
		waiting.setClub(createClub("improv", "Improv"));
		waiting.setInvitedEmail("Zephyrine@campus.com");
		waiting.setRole(ClubRole.CLUB_ADMIN);
		clubAdminAssignmentRepository.save(waiting);

		int entries = count("SELECT count(*) FROM club_audit_logs");
		assertTrue(cellsContaining("zephyrine@campus.com") > 1);

		close(leaving).andExpect(status().isNoContent());

		assertEquals(0, cellsContaining("zephyrine@campus.com"));
		assertEquals(entries, count("SELECT count(*) FROM club_audit_logs"), "the club keeps its history");
		assertEquals(0, count("SELECT count(*) FROM club_audit_logs WHERE actor_user_id = " + leaving.getId()));
		assertTrue(count("SELECT count(*) FROM club_audit_logs WHERE actor_name = 'Deleted account'") > 0);

		// The student with the same name keeps theirs everywhere, and only them.
		assertEquals(0, count("""
				SELECT count(*) FROM club_audit_logs
				WHERE metadata ->> 'targetName' = 'Zephyrine Quill'
				  AND metadata ->> 'targetEmail' IS DISTINCT FROM 'namesake@campus.com'
				  AND entity_id NOT IN (SELECT id::text FROM club_admin_assignments WHERE user_id = %d)
				""".formatted(other.getId())));
		assertTrue(count("SELECT count(*) FROM club_audit_logs WHERE actor_user_id = " + other.getId()
				+ " AND actor_name = 'Zephyrine Quill'") > 0);
	}

	private int followers(String clubId) {
		return count("SELECT followers FROM clubs WHERE id = '" + clubId + "'");
	}

	private int count(String sql) {
		return jdbcTemplate.queryForObject(sql, Integer.class);
	}

	private int cellsContaining(String text) {
		List<Map<String, Object>> columns = jdbcTemplate.queryForList("""
				SELECT c.table_name, c.column_name FROM information_schema.columns c
				JOIN information_schema.tables t USING (table_schema, table_name)
				WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
				  AND c.data_type IN ('text', 'character varying', 'jsonb')
				""");
		int found = 0;
		for (Map<String, Object> column : columns) {
			found += count("SELECT count(*) FROM \"%s\" WHERE position('%s' in lower(\"%s\"::text)) > 0"
					.formatted(column.get("table_name"), text, column.get("column_name")));
		}
		return found;
	}
}
