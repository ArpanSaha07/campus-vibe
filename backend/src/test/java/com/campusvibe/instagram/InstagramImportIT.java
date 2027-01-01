package com.campusvibe.instagram;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.event.Event;
import com.campusvibe.s3.MediaBucket;
import com.campusvibe.s3.S3Service;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** What becomes of a story once Claude has read it: an event, or a draft with somebody to finish it. */
class InstagramImportIT extends AbstractIntegrationTest {

    private static final byte[] JPG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 2};
    private static final LocalDate DAY = LocalDate.now(ZoneId.of("America/Toronto")).plusDays(10);

    @MockitoBean
    private StoryEventExtractor extractor;
    @Autowired private InstagramImportService importService;
    @Autowired private InstagramSourceRepository sources;
    @Autowired private InstagramStoryRepository stories;
    @Autowired private S3Service s3;
    @Autowired private MediaBucket bucket;

    private User admin;
    private User owner;
    private int posted;

    @BeforeEach
    void arrange() {
        jdbcTemplate.execute("DELETE FROM event_drafts");
        jdbcTemplate.execute("DELETE FROM instagram_sources");
        admin = createUser("Ada", "ada@campus.com", RoleName.ROLE_ADMIN);
        owner = createUser("Olive", "olive@campus.com", RoleName.ROLE_USER);
        makeClubOwner(createClub("chess", "Chess Club"), owner);
        jdbcTemplate.update("""
                UPDATE clubs SET social_links = '{"instagram":"https://instagram.com/chessmcgill"}' WHERE id = 'chess'
                """);
        when(extractor.isConfigured()).thenReturn(true);
    }

    @Test
    void aCompleteEventGoesUpOnTheClubThatUsesTheAccount() {
        read("chessmcgill", new Post("Blitz Night"));

        Event event = eventRepository.findAll().getFirst();
        assertThat(event.getOrganizer().getId()).isEqualTo("chess");
        assertThat(event.getPrice()).isNull();
        assertThat(event.getSourceUrl()).startsWith("https://www.instagram.com/");
        assertThat(jdbcTemplate.queryForList("SELECT title || ': ' || body FROM event_good_to_know", String.class))
                .containsExactly("Bring: A board");
        assertThat(drafts()).isZero();
        assertThat(jdbcTemplate.queryForList("SELECT image_count FROM (SELECT COUNT(*) image_count FROM event_images) x",
                Integer.class)).containsExactly(1);
    }

    @Test
    void aPlaceStillToBeAnnouncedDoesNotHoldItBack() {
        read("chessmcgill", new Post("Blitz Night").at("19:00", "TBA"));
        assertThat(eventRepository.findAll()).extracting(Event::getLocation).containsExactly("TBD");
    }

    @Test
    void anIncompleteEventWaitsInItsClubsDraftsUntilSomebodyFinishesIt() throws Exception {
        read("chessmcgill", new Post("Blitz Night").at("", ""));
        assertThat(eventRepository.count()).isZero();

        String list = mockMvc.perform(as(owner, get("/api/v1/clubs/chess/event-drafts")))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].importedFrom", is("chessmcgill")))
                .andExpect(jsonPath("$[0].reviewReasons", contains("The start time is missing", "The place is missing")))
                .andExpect(jsonPath("$[0].fields.startDay", is(DAY.toString())))
                .andExpect(jsonPath("$[0].fields.dateTime", nullValue()))
                .andExpect(jsonPath("$[0].fields.price", nullValue()))
                .andExpect(jsonPath("$[0].imageCount", is(1)))
                .andReturn().getResponse().getContentAsString();
        // Its owner can finish it, so it is not the platform admins' to do.
        mockMvc.perform(as(admin, get("/api/v1/admin/event-drafts"))).andExpect(jsonPath("$", hasSize(0)));

        int id = JsonPath.read(list, "$[0].id");
        finish(owner, id);
        mockMvc.perform(as(owner, post("/api/v1/event-drafts/" + id + "/publish"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.sourceUrl", startsWith("https://www.instagram.com/")))
                .andExpect(jsonPath("$.images", hasSize(1)));
        assertThat(statuses()).containsExactly("PUBLISHED");

        read("chessmcgill", new Post("Blitz Night"));
        assertThat(eventRepository.count()).isOne();
    }

    @Test
    void anEventOfAnAccountWithoutAClubPageIsForThePlatformAdmins() throws Exception {
        long clubs = clubRepository.count();
        read("somefaculty", new Post("Open House"));
        assertThat(clubRepository.count()).isEqualTo(clubs);
        assertThat(eventRepository.count()).isZero();

        String list = mockMvc.perform(as(admin, get("/api/v1/admin/event-drafts")))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].clubId", nullValue()))
                .andExpect(jsonPath("$[0].reviewReasons", contains("@somefaculty has no club page here")))
                .andReturn().getResponse().getContentAsString();
        int id = JsonPath.read(list, "$[0].id");
        String club = "{\"clubId\": \"chess\"}";
        mockMvc.perform(as(owner, get("/api/v1/admin/event-drafts"))).andExpect(status().isForbidden());
        mockMvc.perform(as(owner, get("/api/v1/event-drafts/" + id))).andExpect(status().isForbidden());
        mockMvc.perform(as(owner, put("/api/v1/event-drafts/" + id + "/club")).content(club))
                .andExpect(status().isForbidden());

        mockMvc.perform(as(admin, post("/api/v1/event-drafts/" + id + "/publish"))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("Pick the club that runs it")));
        mockMvc.perform(as(admin, put("/api/v1/event-drafts/" + id + "/club")).content("{\"clubId\": \"nope\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(as(admin, put("/api/v1/event-drafts/" + id + "/club")).content(club))
                .andExpect(jsonPath("$.clubId", is("chess")));
        finish(admin, id);
        mockMvc.perform(as(admin, post("/api/v1/event-drafts/" + id + "/publish"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.organizerId", is("chess")));
    }

    @Test
    void aClubsOwnDraftCannotBeGivenToAnother() throws Exception {
        String draft = mockMvc.perform(as(owner, post("/api/v1/clubs/chess/event-drafts")).content("{}"))
                .andReturn().getResponse().getContentAsString();
        createClub("rowing", "Rowing");
        int id = JsonPath.read(draft, "$.id");
        mockMvc.perform(as(admin, put("/api/v1/event-drafts/" + id + "/club")).content("{\"clubId\": \"rowing\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void aSharedEventGoesToItsHostOrToAPersonWhoKnows() throws Exception {
        createClub("rowing", "Rowing");
        jdbcTemplate.update("""
                UPDATE clubs SET social_links = '{"instagram":"https://instagram.com/rowingmcgill"}' WHERE id = 'rowing'
                """);
        read("rowingmcgill", new Post("Blitz Night").sharedFrom("Chess Club", "chessmcgill"));
        assertThat(eventRepository.findAll()).extracting(e -> e.getOrganizer().getId()).containsExactly("chess");

        read("rowingmcgill", new Post("Bake Sale").sharedFrom("The Bakers", ""));
        mockMvc.perform(as(admin, get("/api/v1/admin/event-drafts")))
                .andExpect(jsonPath("$[*].reviewReasons[0]",
                        contains("@rowingmcgill shared this event by The Bakers. Check which club that is")));
    }

    @Test
    void aClearPostTakesThePlaceOfADraftNobodyHasTouched() throws Exception {
        read("chessmcgill", new Post("Blitz Night").at("", ""));
        read("chessmcgill", new Post("Blitz Night"));
        assertThat(eventRepository.count()).isOne();
        assertThat(drafts()).isZero();
        assertThat(statuses()).containsExactly("DUPLICATE", "PUBLISHED");

        read("chessmcgill", new Post("Simul").at("", ""));
        finish(owner, jdbcTemplate.queryForObject("SELECT id FROM event_drafts", Integer.class));
        read("chessmcgill", new Post("Simul"));
        assertThat(eventRepository.count()).isOne();
        assertThat(drafts()).isOne();
    }

    @Test
    void aDeletedDraftDoesNotComeBackAndAnOldOneLeavesByItself() throws Exception {
        read("chessmcgill", new Post("Blitz Night").at("", ""));
        int id = jdbcTemplate.queryForObject("SELECT id FROM event_drafts", Integer.class);
        mockMvc.perform(as(owner, delete("/api/v1/event-drafts/" + id))).andExpect(status().isOk());
        read("chessmcgill", new Post("Blitz Night"));
        assertThat(eventRepository.count()).isZero();
        assertThat(drafts()).isZero();

        read("chessmcgill", new Post("Simul").at("", ""));
        assertThat(staleDrafts()).isZero();
        jdbcTemplate.update("UPDATE instagram_event_candidates SET end_time = NOW() - interval '1 hour'");
        assertThat(staleDrafts()).isOne();
    }

    @Test
    void twoClubsWithSomethingOnAtOnceKeepBothEvents() {
        createClub("rowing", "Rowing");
        jdbcTemplate.update("""
                UPDATE clubs SET social_links = '{"instagram":"https://instagram.com/rowingmcgill"}' WHERE id = 'rowing'
                """);
        read("chessmcgill", new Post("Trivia Night"));
        read("rowingmcgill", new Post("Trivia Evening"));
        assertThat(eventRepository.count()).isEqualTo(2);
    }

    // --------------------------------------------------------------- helpers

    /** An event as Claude would read it, complete unless a test says otherwise. */
    private record Post(String title, String time, String place, String host, String hostHandle) {
        Post(String title) {
            this(title, "19:00", "Shatner Building", "", "");
        }

        Post at(String time, String place) {
            return new Post(title, time, place, host, hostHandle);
        }

        Post sharedFrom(String host, String handle) {
            return new Post(title, time, place, host, handle);
        }

        StoryExtraction extraction() {
            return new StoryExtraction(title + " " + hostHandle, StoryExtraction.Classification.UPCOMING_EVENT,
                    List.of(new StoryExtraction.ExtractedEvent(title, "Come along.", "",
                            List.of(new StoryExtraction.Note("Bring", "A board")), "", List.of(), DAY.toString(), time,
                            "", "", place, "", "", "", host, hostHandle, !host.isEmpty(), List.of(), List.of(), 0.95,
                            List.of(), List.of())));
        }
    }

    private void read(String handle, Post post) {
        InstagramSource source = sources.findByHandle(handle).orElseGet(() -> {
            InstagramSource s = new InstagramSource();
            s.setHandle(handle);
            s.setPriority(1);
            return sources.save(s);
        });
        InstagramStory story = new InstagramStory();
        story.setSource(source);
        story.setExternalId("story-" + ++posted);
        story.setKind(InstagramStory.Kind.STORY);
        story.setMediaType(InstagramStory.MediaType.IMAGE);
        story.setImageKey("instagram-imports/" + handle + "/" + posted + ".jpg");
        s3.putObject(bucket.name(), story.getImageKey(), JPG);
        story = stories.save(story);
        when(extractor.extract(any(), any(), any())).thenReturn(post.extraction());

        assertThat(importService.process(new InstagramImportService.Work(story.getId(), source.getId(), null)).failed())
                .isFalse();
    }

    private void finish(User user, int id) throws Exception {
        mockMvc.perform(as(user, put("/api/v1/event-drafts/" + id)).content("""
                {"title": "Blitz Night", "description": "Fast games.", "location": "Library",
                 "dateTime": "%1$sT23:00:00Z", "endTime": "%1$sT23:30:00Z"}
                """.formatted(DAY))).andExpect(status().isOk());
    }

    private int drafts() {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM event_drafts", Integer.class);
    }

    private int staleDrafts() {
        return draftRepository.findStaleImports().size();
    }

    @Autowired private com.campusvibe.event.EventDraftRepository draftRepository;

    private List<String> statuses() {
        return jdbcTemplate.queryForList("SELECT status FROM instagram_event_candidates ORDER BY id", String.class);
    }

    private MockHttpServletRequestBuilder as(User user, MockHttpServletRequestBuilder request) {
        return request.header("Authorization", bearer(user)).contentType(MediaType.APPLICATION_JSON);
    }
}
