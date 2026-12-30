package com.campusvibe.clubadmin;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.auth.RecordingMailSender;
import com.campusvibe.mail.MailSender;
import com.campusvibe.mail.OutgoingMail;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The person who asked for a club hears the answer (ADR-004). */
@Import(ClubRequestAnswerMailIT.RecordingMail.class)
class ClubRequestAnswerMailIT extends AbstractIntegrationTest {

    @TestConfiguration
    static class RecordingMail {
        @Bean
        @Primary
        MailSender recordingMailSender() {
            return new RecordingMailSender();
        }
    }

    @Autowired private MailSender mailSender;

    private User uma;
    private User admin;

    @BeforeEach
    void arrange() {
        ((RecordingMailSender) mailSender).clear();
        uma = createUser("Uma", "uma@campus.com", RoleName.ROLE_USER);
        admin = createUser("Root", "root@campus.com", RoleName.ROLE_USER, RoleName.ROLE_ADMIN);
    }

    private long ask(String path, Map<String, String> body) throws Exception {
        String response = mockMvc.perform(post(path)
                        .header("Authorization", bearer(uma))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(response).get("id").asLong();
    }

    private OutgoingMail answer(String path, long id, String verdict) throws Exception {
        // Sending the proposal has already mailed the platform admins.
        ((RecordingMailSender) mailSender).clear();
        mockMvc.perform(post(path + "/" + id + "/" + verdict).header("Authorization", bearer(admin)))
                .andExpect(status().isOk());
        var delivered = ((RecordingMailSender) mailSender).delivered();
        assertEquals(1, delivered.size());
        assertEquals("uma@campus.com", delivered.getFirst().to());
        return delivered.getFirst();
    }

    @Test
    void anApprovedProposalLinksToTheNewClubsDashboard() throws Exception {
        String path = "/api/v1/club-creation-requests";
        OutgoingMail mail = answer(path, ask(path, Map.of("id", "chess", "name", "Chess Club")), "approve");
        assertTrue(mail.text().contains("/manage/chess"), mail.text());
    }

    @Test
    void aRejectedProposalSaysSo() throws Exception {
        String path = "/api/v1/club-creation-requests";
        OutgoingMail mail = answer(path, ask(path, Map.of("id", "chess", "name", "Chess Club")), "reject");
        assertTrue(mail.text().contains("Chess Club was not approved"), mail.text());
    }

    @Test
    void aClaimOnAnExistingClubIsAnsweredEitherWay() throws Exception {
        String path = "/api/v1/club-admin-requests";
        createClub("film", "Film Society");
        assertTrue(answer(path, ask(path, Map.of("clubId", "film")), "reject")
                .text().contains("Film Society was not approved"));
        ((RecordingMailSender) mailSender).clear();
        assertTrue(answer(path, ask(path, Map.of("clubId", "film")), "approve")
                .text().contains("/manage/film"));
    }
}
