package com.campusvibe.event;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Events a club is still working on: its team's alone until they are published. */
class EventDraftsIT extends AbstractIntegrationTest {

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1};
    private static final byte[] JPG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 2};

    private static final String READY = """
            {"title": "Blitz night", "description": "Fast games.", "location": "Library", "price": "Free",
             "dateTime": "2032-01-06T23:00:00Z", "endTime": "2032-01-07T01:00:00Z", "topics": [], "formats": [],
             "goodToKnow": [{"title": "Boards", "text": "We bring them"}]%s}
            """;

    @Autowired
    private EventRepository events;

    private User owner;

    @BeforeEach
    void arrange() {
        owner = createUser("Olive", "olive@campus.com", RoleName.ROLE_USER);
        makeClubOwner(createClub("chess", "Chess Club"), owner);
    }

    @Test
    void aDraftKeepsWhateverWasTypedAndNobodyElseSeesIt() throws Exception {
        int id = draft("{\"title\": \"Blitz\", \"goodToKnow\": [{\"title\": \"Boards\", \"text\": \"\"}]}");
        mockMvc.perform(as(owner, get("/api/v1/clubs/chess/event-drafts")))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].fields.title", is("Blitz")))
                .andExpect(jsonPath("$[0].fields.dateTime", nullValue()));

        User outsider = createUser("Sam", "sam@campus.com", RoleName.ROLE_USER);
        makeClubOwner(createClub("rowing", "Rowing"), outsider);
        upload(id, PNG);
        for (String path : List.of("/api/v1/clubs/chess/event-drafts", "/api/v1/event-drafts/" + id,
                "/api/v1/event-drafts/" + id + "/images/0")) {
            mockMvc.perform(as(outsider, get(path))).andExpect(status().isForbidden());
            mockMvc.perform(get(path)).andExpect(status().is4xxClientError());
        }
        mockMvc.perform(as(outsider, post("/api/v1/event-drafts/" + id + "/publish")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/events")).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/v1/events/search").param("q", "blitz")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void theDraftsOfEveryClubAPersonRunsAreInOneList() throws Exception {
        User admin = createUser("Ada", "ada@campus.com", RoleName.ROLE_ADMIN);
        makeClubOwner(createClub("rowing", "Rowing"), admin);
        makeClubAdmin(createClub("film", "Film Society"), admin);
        for (String club : List.of("rowing", "film", "chess")) {
            mockMvc.perform(as(admin, post("/api/v1/clubs/" + club + "/event-drafts"))
                    .content("{\"title\": \"At %s\"}".formatted(club))).andExpect(status().isOk());
        }

        // Chess is not theirs, though a platform admin could open it.
        mockMvc.perform(as(admin, get("/api/v1/users/me/event-drafts")))
                .andExpect(jsonPath("$[*].clubId", contains("film", "rowing")));
        mockMvc.perform(as(owner, get("/api/v1/users/me/event-drafts")))
                .andExpect(jsonPath("$[*].clubId", contains("chess")));
        mockMvc.perform(as(createUser("Sam", "sam@campus.com", RoleName.ROLE_USER), get("/api/v1/users/me/event-drafts")))
                .andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/v1/users/me/event-drafts")).andExpect(status().is4xxClientError());
    }

    @Test
    void publishingAsksForWhatIsMissingAndKeepsTheDraft() throws Exception {
        int id = draft("{\"title\": \"Blitz\"}");
        mockMvc.perform(as(owner, post("/api/v1/event-drafts/" + id + "/publish")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("An event needs a start date and time")));
        mockMvc.perform(as(owner, get("/api/v1/event-drafts/" + id))).andExpect(status().isOk());
    }

    @Test
    void publishingPutsTheEventUpWithItsPhotosInOrder() throws Exception {
        int id = draft("{}");
        upload(id, PNG);
        upload(id, JPG);
        mockMvc.perform(as(owner, put("/api/v1/event-drafts/" + id + "/images/1/banner")))
                .andExpect(jsonPath("$.imageCount", is(2)));
        mockMvc.perform(as(owner, put("/api/v1/event-drafts/" + id)).content(READY.formatted("")))
                .andExpect(status().isOk());

        String event = mockMvc.perform(as(owner, post("/api/v1/event-drafts/" + id + "/publish")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.goodToKnow[0].title", is("Boards")))
                .andExpect(jsonPath("$.images", hasSize(2)))
                .andReturn().getResponse().getContentAsString();
        int eventId = JsonPath.read(event, "$.id");
        List<String> images = JsonPath.read(event, "$.images");
        assertThat(images).allMatch(key -> key.startsWith("events/" + eventId + "/images/"));
        mockMvc.perform(get("/api/v1/events/" + eventId + "/images/0"))
                .andExpect(content().contentType(MediaType.IMAGE_JPEG)).andExpect(content().bytes(JPG));
        mockMvc.perform(as(owner, get("/api/v1/clubs/chess/event-drafts"))).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(as(owner, post("/api/v1/event-drafts/" + id + "/publish"))).andExpect(status().isForbidden());
    }

    @Test
    void theDatesOfASeriesShareItsPhotosUntilEachLosesThem() throws Exception {
        int id = draft(READY.formatted(", \"repeats\": \"WEEKLY\", \"repeatUntil\": \"2032-01-13\""));
        upload(id, PNG);
        mockMvc.perform(as(owner, post("/api/v1/event-drafts/" + id + "/publish"))).andExpect(status().isOk());
        List<Long> ids = jdbcTemplate.queryForList("SELECT id FROM events ORDER BY date_time", Long.class);
        assertThat(ids).hasSize(2);

        mockMvc.perform(as(owner, delete("/api/v1/events/" + ids.getFirst() + "/images/0")))
                .andExpect(jsonPath("$.images", hasSize(0)));
        mockMvc.perform(get("/api/v1/events/" + ids.getLast() + "/images/0")).andExpect(status().isOk());
    }

    @Test
    void aDraftCanBeDeleted() throws Exception {
        int id = draft("{}");
        upload(id, PNG);
        mockMvc.perform(as(owner, delete("/api/v1/event-drafts/" + id))).andExpect(status().isOk());
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM event_draft_images", Integer.class)).isZero();
    }

    // --------------------------------------------------------------- helpers

    private int draft(String fields) throws Exception {
        return JsonPath.read(mockMvc.perform(as(owner, post("/api/v1/clubs/chess/event-drafts")).content(fields))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.id");
    }

    private void upload(int id, byte[] photo) throws Exception {
        mockMvc.perform(multipart("/api/v1/event-drafts/" + id + "/images")
                        .file(new MockMultipartFile("files", "photo", "image/png", photo))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk());
    }

    private MockHttpServletRequestBuilder as(User user, MockHttpServletRequestBuilder request) {
        return request.header("Authorization", bearer(user)).contentType(MediaType.APPLICATION_JSON);
    }
}
