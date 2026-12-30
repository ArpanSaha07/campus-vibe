package com.campusvibe.clubadmin;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.auth.RecordingMailSender;
import com.campusvibe.exception.ResourceNotFoundException;
import com.campusvibe.mail.MailSender;
import com.campusvibe.mail.OutgoingMail;
import com.campusvibe.s3.MediaBucket;
import com.campusvibe.s3.S3Service;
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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** What a proposal carries besides its text, and who hears about it. */
@Import(ClubProposalMediaIT.RecordingMail.class)
class ClubProposalMediaIT extends AbstractIntegrationTest {

    @TestConfiguration
    static class RecordingMail {
        @Bean
        @Primary
        MailSender recordingMailSender() {
            return new RecordingMailSender();
        }
    }

    private static final String PATH = "/api/v1/club-creation-requests";

    @Autowired private MailSender mailSender;
    @Autowired private S3Service s3Service;
    @Autowired private MediaBucket mediaBucket;

    private User student;
    private User admin;

    @BeforeEach
    void people() {
        student = createUser("Uma", "uma@campus.com", RoleName.ROLE_USER);
        admin = createUser("Root", "root@campus.com", RoleName.ROLE_USER, RoleName.ROLE_ADMIN);
        mail().clear();
    }

    private RecordingMailSender mail() {
        return (RecordingMailSender) mailSender;
    }

    /** A PNG that can be told from another. */
    private static byte[] png(int mark) {
        return new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, (byte) mark};
    }

    private long propose() throws Exception {
        String response = mockMvc.perform(post(PATH)
                        .header("Authorization", bearer(student))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "id", "robotics", "name", "Robotics", "featured", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.featured", is(true)))
                .andExpect(jsonPath("$.hasLogo", is(false)))
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(response).get("id").asLong();
    }

    private ResultActions sendLogo(User user, long id, byte[] bytes) throws Exception {
        return mockMvc.perform(multipart(PATH + "/" + id + "/logo")
                .file(new MockMultipartFile("file", "logo.png", "image/png", bytes))
                .header("Authorization", bearer(user)));
    }

    private ResultActions sendPhoto(User user, long id, byte[] bytes) throws Exception {
        return mockMvc.perform(multipart(PATH + "/" + id + "/images")
                .file(new MockMultipartFile("files", "photo.png", "image/png", bytes))
                .header("Authorization", bearer(user)));
    }

    private ResultActions as(User user, String path) throws Exception {
        return mockMvc.perform(get(path).header("Authorization", bearer(user)));
    }

    private ResultActions answer(long id, String answer) throws Exception {
        return mockMvc.perform(post(PATH + "/" + id + "/" + answer).header("Authorization", bearer(admin)));
    }

    private List<String> storedKeys() {
        return jdbcTemplate.queryForList("""
                SELECT logo FROM club_creation_requests WHERE logo IS NOT NULL
                UNION ALL SELECT url FROM club_creation_request_images
                """, String.class);
    }

    private void assertGone(List<String> keys) {
        assertThat(keys).isNotEmpty().allSatisfy(key ->
                assertThatThrownBy(() -> s3Service.getObject(mediaBucket.name(), key))
                        .isInstanceOf(ResourceNotFoundException.class));
    }

    @Test
    void everyPlatformAdminIsEmailedOnceAndNobodyElse() throws Exception {
        createUser("Second", "second@campus.com", RoleName.ROLE_USER, RoleName.ROLE_ADMIN);
        propose();

        assertThat(mail().delivered()).extracting(OutgoingMail::to)
                .containsExactly("root@campus.com", "second@campus.com");
        assertThat(mail().delivered()).allSatisfy(sent -> {
            assertThat(sent.subject()).isEqualTo("Robotics is waiting for review");
            assertThat(sent.text()).contains("Uma (uma@campus.com)").contains("/admin");
        });
    }

    @Test
    void approvingGivesTheClubItsPicturesInOrderButNotThePromotion() throws Exception {
        long id = propose();
        sendLogo(student, id, png(1)).andExpect(status().isOk());
        sendPhoto(student, id, png(2)).andExpect(status().isOk());
        sendPhoto(student, id, png(3)).andExpect(status().isOk());

        as(admin, PATH + "?status=PENDING")
                .andExpect(jsonPath("$[0].hasLogo", is(true)))
                .andExpect(jsonPath("$[0].imageCount", is(2)))
                .andExpect(jsonPath("$[0].featured", is(true)));
        as(admin, PATH + "/" + id + "/images/1").andExpect(status().isOk())
                .andExpect(content().bytes(png(3)))
                .andExpect(header().string("Cache-Control", "no-store"));

        answer(id, "approve").andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/clubs/robotics"))
                .andExpect(jsonPath("$.images", hasSize(2)))
                .andExpect(jsonPath("$.featured", is(false)));
        mockMvc.perform(get("/api/v1/clubs/robotics/logo")).andExpect(content().bytes(png(1)));
        mockMvc.perform(get("/api/v1/clubs/robotics/images/0")).andExpect(content().bytes(png(2)));
        assertThat(storedKeys()).isEmpty();
    }

    @Test
    void rejectingDeletesThePictures() throws Exception {
        long id = propose();
        sendLogo(student, id, png(1)).andExpect(status().isOk());
        sendPhoto(student, id, png(2)).andExpect(status().isOk());
        List<String> keys = storedKeys();

        answer(id, "reject").andExpect(status().isOk());

        assertGone(keys);
        sendPhoto(student, id, png(3)).andExpect(status().isBadRequest());
    }

    @Test
    void closingTheAccountDeletesThePictures() throws Exception {
        long id = propose();
        sendLogo(student, id, png(1)).andExpect(status().isOk());
        sendPhoto(student, id, png(2)).andExpect(status().isOk());
        List<String> keys = storedKeys();

        mockMvc.perform(delete("/api/v1/users/me").header("Authorization", bearer(student)))
                .andExpect(status().isNoContent());

        assertGone(keys);
    }

    @Test
    void onlyTheRequesterAddsPicturesAndOnlyAnAdminSeesThem() throws Exception {
        long id = propose();
        User other = createUser("Sam", "sam@campus.com", RoleName.ROLE_USER);

        sendLogo(other, id, png(1)).andExpect(status().isNotFound());
        sendPhoto(other, id, png(1)).andExpect(status().isNotFound());
        sendLogo(student, id, png(1)).andExpect(status().isOk());

        as(student, PATH + "/" + id + "/logo").andExpect(status().isForbidden());
        mockMvc.perform(get(PATH + "/" + id + "/logo")).andExpect(status().is4xxClientError());
        as(admin, PATH + "/" + id + "/logo").andExpect(status().isOk());
        as(admin, PATH + "/" + id + "/images/0").andExpect(status().isNotFound());
    }

    @Test
    void refusesASixthPhotoAndAnythingThatIsNotAnImage() throws Exception {
        long id = propose();
        for (int i = 0; i < ClubCreationRequestService.MAX_IMAGES; i++) {
            sendPhoto(student, id, png(i)).andExpect(status().isOk());
        }
        sendPhoto(student, id, png(9)).andExpect(status().isBadRequest());
        sendLogo(student, id, "<svg/>".getBytes()).andExpect(status().isBadRequest());
    }
}
