package com.campusvibe.club;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.auth.RecordingMailSender;
import com.campusvibe.clubadmin.AssignmentStatus;
import com.campusvibe.clubadmin.ClubAdminAssignment;
import com.campusvibe.clubadmin.ClubRole;
import com.campusvibe.event.Event;
import com.campusvibe.exception.RequestValidationException;
import com.campusvibe.exception.ResourceNotFoundException;
import com.campusvibe.instagram.InstagramEventCandidate;
import com.campusvibe.instagram.InstagramEventCandidateRepository;
import com.campusvibe.instagram.InstagramPublishService;
import com.campusvibe.instagram.InstagramSource;
import com.campusvibe.instagram.InstagramSourceRepository;
import com.campusvibe.instagram.InstagramStory;
import com.campusvibe.instagram.InstagramStoryRepository;
import com.campusvibe.mail.MailSender;
import com.campusvibe.mail.OutgoingMail;
import com.campusvibe.s3.MediaBucket;
import com.campusvibe.s3.S3Service;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.data.domain.Limit;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** A platform admin deleting a club (ADR-036): who may, what goes, what stays gone. */
@Import(ClubDeletionIT.RecordingMail.class)
class ClubDeletionIT extends AbstractIntegrationTest {

    @TestConfiguration
    static class RecordingMail {
        @Bean
        @Primary
        MailSender recordingMailSender() {
            return new RecordingMailSender();
        }
    }

    @Autowired private MailSender mailSender;

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
    private static final String CHESS = "/api/v1/clubs/chess";

    @Autowired private S3Service s3Service;
    @Autowired private MediaBucket mediaBucket;
    @Autowired private InstagramSourceRepository sources;
    @Autowired private InstagramStoryRepository stories;
    @Autowired private InstagramEventCandidateRepository candidates;
    @Autowired private InstagramPublishService publishService;

    private User admin;
    private Club chess;

    @BeforeEach
    void seed() {
        ((RecordingMailSender) mailSender).clear();
        admin = createUser("Ada", "ada@campus.com", RoleName.ROLE_USER, RoleName.ROLE_ADMIN);
        chess = createClub("chess", "Chess Club");
    }

    @AfterEach
    void removeInstagramRows() {
        // Cascades to stories and candidates; the base class does not know them.
        jdbcTemplate.update("DELETE FROM instagram_sources WHERE handle LIKE 'del\\_%'");
    }

    private User someone(String name, String email) {
        User user = createUser(name, email, RoleName.ROLE_USER);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private ResultActions deleteChess(User user) throws Exception {
        return mockMvc.perform(delete(CHESS).header("Authorization", bearer(user)));
    }

    private Event event(Club club, String title) {
        Event e = new Event();
        e.setTitle(title);
        e.setOrganizer(club);
        e.setDateTime(Instant.now().plus(2, ChronoUnit.DAYS));
        e.setEndTime(Instant.now().plus(3, ChronoUnit.DAYS));
        return eventRepository.save(com.campusvibe.event.EventFixtures.withSlug(e));
    }

    private String stored(String key) {
        s3Service.putObject(mediaBucket.name(), key, PNG);
        return key;
    }

    private int count(String sql) {
        return jdbcTemplate.queryForObject(sql, Integer.class);
    }

    // --- who may -------------------------------------------------------------

    @Test
    void onlyAPlatformAdminMay() throws Exception {
        User owner = someone("Omar", "omar@campus.com");
        makeClubOwner(chess, owner);

        deleteChess(owner).andExpect(status().isForbidden());
        deleteChess(someone("Sam", "sam@campus.com")).andExpect(status().isForbidden());
        mockMvc.perform(delete(CHESS)).andExpect(status().is4xxClientError());
        assertThat(clubRepository.existsById("chess")).isTrue();

        deleteChess(admin).andExpect(status().isNoContent());
        assertThat(clubRepository.existsById("chess")).isFalse();
        deleteChess(admin).andExpect(status().isNotFound());
    }

    // --- what goes -----------------------------------------------------------

    @Test
    void itsEventsFollowersTeamAndPicturesGoAndOtherClubsKeepTheirs() throws Exception {
        User student = someone("Sam", "sam@campus.com");
        makeClubOwner(chess, someone("Omar", "omar@campus.com"));
        Club improv = createClub("improv", "Improv");
        Event blitz = event(chess, "Blitz night");
        Event show = event(improv, "Improv show");

        String logo = stored("clubs/chess/logos/a.png");
        String photo = stored("clubs/chess/images/b.png");
        String poster = stored("events/" + blitz.getId() + "/images/c.png");
        String otherPoster = stored("events/" + show.getId() + "/images/d.png");
        jdbcTemplate.update("UPDATE clubs SET logo = ? WHERE id = 'chess'", logo);
        jdbcTemplate.update("INSERT INTO club_images (club_id, sort_order, url) VALUES ('chess', 0, ?)", photo);
        jdbcTemplate.update("INSERT INTO event_images (event_id, url, sort_order) VALUES (?, ?, 0)", blitz.getId(), poster);
        jdbcTemplate.update("INSERT INTO event_images (event_id, url, sort_order) VALUES (?, ?, 0)", show.getId(), otherPoster);
        mockMvc.perform(post("/api/v1/users/me/followed-clubs").header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"clubId\":\"chess\"}"))
                .andExpect(status().is2xxSuccessful());
        jdbcTemplate.update("INSERT INTO user_event_rsvps (user_id, event_id) VALUES (?, ?)", student.getId(), blitz.getId());

        deleteChess(admin).andExpect(status().isNoContent());

        mockMvc.perform(get(CHESS)).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/events")).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].title", is("Improv show")));
        mockMvc.perform(get("/api/v1/users/me/clubs").header("Authorization", bearer(student)))
                .andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        assertThat(count("SELECT count(*) FROM user_event_rsvps")).isZero();
        assertThat(count("SELECT count(*) FROM club_admin_assignments")).isZero();
        for (String gone : List.of(logo, photo, poster)) {
            assertThatThrownBy(() -> s3Service.getObject(mediaBucket.name(), gone))
                    .isInstanceOf(ResourceNotFoundException.class);
        }
        assertThat(s3Service.getObject(mediaBucket.name(), otherPoster)).isEqualTo(PNG);
    }

    // --- who is told ---------------------------------------------------------

    @Test
    void theOwnerAndAdminsAreEmailedAndNobodyElse() throws Exception {
        makeClubOwner(chess, someone("Omar", "omar@campus.com"));
        makeClubAdmin(chess, someone("Uma", "uma@campus.com"));
        ClubAdminAssignment left = makeClubAdmin(chess, someone("Lea", "lea@campus.com"));
        left.setStatus(AssignmentStatus.REVOKED);
        clubAdminAssignmentRepository.save(left);
        ClubAdminAssignment invited = new ClubAdminAssignment();
        invited.setClub(chess);
        invited.setInvitedEmail("invited@campus.com");
        invited.setRole(ClubRole.CLUB_ADMIN);
        clubAdminAssignmentRepository.save(invited);
        makeClubOwner(createClub("improv", "Improv"), someone("Ines", "ines@campus.com"));
        event(chess, "Blitz night");
        event(chess, "Openings");

        deleteChess(someone("Sam", "sam@campus.com")).andExpect(status().isForbidden());
        assertThat(((RecordingMailSender) mailSender).delivered()).isEmpty();
        deleteChess(admin).andExpect(status().isNoContent());

        List<OutgoingMail> mail = ((RecordingMailSender) mailSender).delivered();
        assertThat(mail).extracting(OutgoingMail::to)
                .containsExactlyInAnyOrder("omar@campus.com", "uma@campus.com");
        assertThat(mail.getFirst().subject()).isEqualTo("Chess Club was deleted from CampusVibe");
        assertThat(mail.getFirst().text()).contains("Its page and its 2 events are gone");
    }

    @Test
    void aMailServerThatIsDownDoesNotStopTheDelete() throws Exception {
        makeClubOwner(chess, someone("Omar", "omar@campus.com"));
        ((RecordingMailSender) mailSender).failDeliveries(true);

        deleteChess(admin).andExpect(status().isNoContent());
        assertThat(clubRepository.existsById("chess")).isFalse();
    }

    // --- the activity log ----------------------------------------------------

    @Test
    void theLogSurvivesAndANewClubAtTheSameAddressDoesNotShowIt() throws Exception {
        event(chess, "Blitz night");
        deleteChess(admin).andExpect(status().isNoContent());

        assertThat(jdbcTemplate.queryForMap("""
                SELECT actor_name, metadata ->> 'clubName' AS club, metadata ->> 'eventsDeleted' AS events
                FROM club_audit_logs WHERE action = 'CLUB_DELETED'
                """)).containsExactlyInAnyOrderEntriesOf(
                Map.of("actor_name", "Ada", "club", "Chess Club", "events", "1"));

        mockMvc.perform(post("/api/v1/clubs").header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"id\":\"chess\",\"name\":\"Chess Again\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(get(CHESS + "/audit-logs").header("Authorization", bearer(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].action", org.hamcrest.Matchers.not(
                        org.hamcrest.Matchers.hasItem("CLUB_DELETED"))))
                .andExpect(jsonPath("$[*].action", org.hamcrest.Matchers.hasItem("CLUB_CREATED")));
    }

    /** ADR-035: closing an account takes the name out of a deleted club's log too. */
    @Test
    void aNameInADeletedClubsLogStillGoesWithTheAccount() throws Exception {
        User owner = someone("Omar Original", "omar@campus.com");
        User next = someone("Zephyrine Quill", "zephyrine@campus.com");
        makeClubOwner(chess, owner);

        mockMvc.perform(post(CHESS + "/admins/invitations").header("Authorization", bearer(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"zephyrine@campus.com\"}"))
                .andExpect(status().is2xxSuccessful());
        Long invitation = clubAdminAssignmentRepository
                .findInvitationsFor(next.getId(), next.getEmail(), AssignmentStatus.PENDING).getFirst().getId();
        mockMvc.perform(post("/api/v1/users/me/club-invitations/" + invitation + "/accept")
                .header("Authorization", bearer(next))).andExpect(status().isOk());
        mockMvc.perform(post(CHESS + "/ownership-transfer").header("Authorization", bearer(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("toUserId", next.getId(), "outgoingBecomes", "CLUB_ADMIN"))))
                .andExpect(status().is2xxSuccessful());
        assertThat(namesInLog("Zephyrine Quill")).isGreaterThan(1);

        deleteChess(admin).andExpect(status().isNoContent());
        assertThat(namesInLog("Zephyrine Quill")).as("the history still names them").isGreaterThan(1);

        mockMvc.perform(delete("/api/v1/users/me").header("Authorization", bearer(next)))
                .andExpect(status().isNoContent());
        assertThat(namesInLog("Zephyrine Quill")).isZero();
        assertThat(namesInLog("Omar Original")).isPositive();
    }

    private int namesInLog(String name) {
        return count("SELECT count(*) FROM club_audit_logs WHERE actor_name = '%1$s' OR metadata::text LIKE '%%%1$s%%'"
                .formatted(name));
    }

    // --- Instagram -----------------------------------------------------------

    private InstagramSource source(String handle, Club club) {
        InstagramSource s = new InstagramSource();
        s.setHandle(handle);
        s.setClub(club);
        s.setPriority(sources.maxPriority() + 1);
        return sources.save(s);
    }

    private boolean watched(String handle) {
        return sources.findRanked(Limit.of(5000)).stream().anyMatch(s -> s.getHandle().equals(handle));
    }

    @Test
    void theImportDoesNotBringTheClubBack() throws Exception {
        InstagramSource source = source("del_chess", chess);
        InstagramStory story = new InstagramStory();
        story.setSource(source);
        story.setExternalId("1");
        story.setKind(InstagramStory.Kind.STORY);
        story.setMediaType(InstagramStory.MediaType.IMAGE);
        InstagramEventCandidate candidate = new InstagramEventCandidate();
        candidate.setStory(stories.save(story));
        candidate.setSource(source);
        candidate.setTitle("Blitz night");
        candidate.setDateTime(Instant.now().plus(2, ChronoUnit.DAYS));
        candidate.setEndTime(Instant.now().plus(3, ChronoUnit.DAYS));
        candidate.setClassification("EVENT");
        Long candidateId = candidates.save(candidate).getId();
        assertThat(watched("del_chess")).isTrue();

        deleteChess(admin).andExpect(status().isNoContent());

        assertThat(watched("del_chess")).isFalse();
        assertThatThrownBy(() -> publishService.publish(candidateId))
                .isInstanceOf(RequestValidationException.class);
        assertThat(clubRepository.count()).isZero();
    }

    @Test
    void connectingTheAccountToAClubStartsItAgain() throws Exception {
        source("del_chess", chess);
        deleteChess(admin).andExpect(status().isNoContent());
        createClub("chess-two", "Chess Two");

        mockMvc.perform(put("/api/v1/clubs/chess-two/instagram").header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"handle\":\"del_chess\"}"))
                .andExpect(status().isOk());

        assertThat(watched("del_chess")).isTrue();
    }

    /** Deleting the copy of a club must not stop imports for the real one. */
    @Test
    void anAccountAnotherClubNamesIsLeftForThatClub() throws Exception {
        source("del_chess", chess);
        Club real = createClub("mcgill-chess", "McGill Chess");
        real.setSocialLinks(ClubSocialLinks.normalise("{\"instagram\":\"del_chess\"}"));
        clubRepository.save(real);

        deleteChess(admin).andExpect(status().isNoContent());

        assertThat(watched("del_chess")).isTrue();
    }
}
