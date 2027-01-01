package com.campusvibe.event;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Events that repeat: one event per date, that can be changed alone or together. */
class EventSeriesIT extends AbstractIntegrationTest {

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1};

    @Autowired
    private EventRepository events;

    private User owner;

    @BeforeEach
    void arrange() {
        owner = createUser("Olive", "olive@campus.com", RoleName.ROLE_USER);
        makeClubOwner(createClub("chess", "Chess Club"), owner);
    }

    @Test
    void aWeeklyEventBecomesOneEventPerDateAtTheSameClockTime() throws Exception {
        // Daylight saving starts on 14 March 2032, so 18:00 moves from 23:00Z to 22:00Z.
        create("2032-03-02T23:00:00Z", "2032-03-03T01:00:00Z", "WEEKLY", "2032-03-16").andExpect(status().isOk())
                .andExpect(jsonPath("$.repeats", is("WEEKLY")))
                .andExpect(jsonPath("$.dateTime", is("2032-03-02T23:00:00Z")));

        List<Event> dates = series();
        assertThat(dates).extracting(e -> e.getDateTime().toString())
                .containsExactly("2032-03-02T23:00:00Z", "2032-03-09T23:00:00Z", "2032-03-16T22:00:00Z");
        assertThat(dates).extracting(Event::getSlug).doesNotHaveDuplicates();
        mockMvc.perform(get("/api/v1/events").param("seriesId", dates.getFirst().getSeriesId().toString()))
                .andExpect(jsonPath("$", hasSize(3)));
    }

    @Test
    void searchAnswersWithTheNextDateOnly() throws Exception {
        create("2032-03-02T23:00:00Z", "2032-03-03T01:00:00Z", "WEEKLY", "2032-04-27").andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/events/search").param("q", "blitz"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].dateTime", is("2032-03-02T23:00:00Z")));
    }

    @Test
    void aRepeatThatMakesNoSenseIsRefused() throws Exception {
        for (String until : new String[]{null, "2032-03-05", "2034-03-05"}) {
            create("2032-03-02T23:00:00Z", "2032-03-03T01:00:00Z", "WEEKLY", until).andExpect(status().isBadRequest());
        }
        assertThat(events.count()).isZero();
    }

    @Test
    void oneDateOrAllLaterOnesCanChange() throws Exception {
        create("2032-01-06T23:00:00Z", "2032-01-07T01:00:00Z", "WEEKLY", "2032-01-27").andExpect(status().isOk());
        List<Event> dates = series();

        // Only the first, to a different place.
        update(dates.getFirst(), "2032-01-06T23:00:00Z", "2032-01-07T01:00:00Z", "Room 5", false);
        assertThat(series()).extracting(Event::getLocation).containsExactly("Room 5", "Library", "Library", "Library");

        // The second and later, one day on and an hour earlier.
        update(dates.get(1), "2032-01-14T22:00:00Z", "2032-01-14T23:00:00Z", "Gym", true);
        assertThat(series()).extracting(e -> e.getDateTime().toString()).containsExactly(
                "2032-01-06T23:00:00Z", "2032-01-14T22:00:00Z", "2032-01-21T22:00:00Z", "2032-01-28T22:00:00Z");
        assertThat(series()).extracting(Event::getLocation).containsExactly("Room 5", "Gym", "Gym", "Gym");
        assertThat(series().getLast().getEndTime()).hasToString("2032-01-28T23:00:00Z");
        assertThat(series().getLast().getTimeChangedAt()).isEqualTo(series().get(1).getTimeChangedAt()).isNotNull();
    }

    @Test
    void oneDateOrAllLaterOnesCanGo() throws Exception {
        create("2032-01-06T23:00:00Z", "2032-01-07T01:00:00Z", "BIWEEKLY", "2032-03-02").andExpect(status().isOk());
        List<Event> dates = series();
        assertThat(dates).hasSize(5);
        mockMvc.perform(as(delete("/api/v1/events/" + dates.getFirst().getId()))).andExpect(status().isOk());
        assertThat(series()).hasSize(4);
        mockMvc.perform(as(delete("/api/v1/events/" + dates.get(2).getId()).param("following", "true")))
                .andExpect(status().isOk());
        assertThat(series()).extracting(Event::getId).containsExactly(dates.get(1).getId());
    }

    /** The event in Arpan's screenshot: six evenings, and a Sunday in the afternoon. */
    @Test
    void customDatesEachKeepTheirOwnTime() throws Exception {
        createCustom("""
                {"day": "2032-02-06", "endTime": "01:00"}, {"day": "2032-01-31", "startTime": "14:00"}, {"day": "2032-03-16"}
                """).andExpect(status().isOk()).andExpect(jsonPath("$.repeats", is("CUSTOM")));
        List<Event> dates = series();
        // The last is after the clocks change, still at 19:30.
        assertThat(dates).extracting(e -> e.getDateTime().toString()).containsExactly(
                "2032-01-30T00:30:00Z", "2032-01-31T19:00:00Z", "2032-02-07T00:30:00Z", "2032-03-16T23:30:00Z");
        // As long as the first one, and past midnight.
        assertThat(dates.get(1).getEndTime()).hasToString("2032-01-31T21:00:00Z");
        assertThat(dates.get(2).getEndTime()).hasToString("2032-02-07T06:00:00Z");

        // All of them half an hour later and longer: the afternoon stays as it is.
        update(dates.getFirst(), "2032-01-30T01:00:00Z", "2032-01-30T04:00:00Z", "Gym", true);
        assertThat(series()).extracting(e -> e.getDateTime().toString()).containsExactly(
                "2032-01-30T01:00:00Z", "2032-01-31T19:00:00Z", "2032-02-07T01:00:00Z", "2032-03-17T00:00:00Z");
        assertThat(series()).extracting(e -> e.getEndTime().toString()).containsExactly(
                "2032-01-30T04:00:00Z", "2032-01-31T21:00:00Z", "2032-02-07T06:30:00Z", "2032-03-17T03:00:00Z");
        assertThat(series()).extracting(Event::getLocation).containsOnly("Gym");
    }

    @Test
    void customDatesThatMakeNoSenseAreRefused() throws Exception {
        for (String dates : new String[]{"", "{\"day\": null}", "{\"day\": \"2032-01-29\"}",
                "{\"day\": \"2032-01-28\"}", "{\"day\": \"2034-01-28\"}",
                "{\"day\": \"2032-02-01\"}, {\"day\": \"2032-02-01\", \"startTime\": \"19:30\"}"}) {
            createCustom(dates).andExpect(status().isBadRequest());
        }
        assertThat(events.count()).isZero();
    }

    @Test
    void anEventThatIsUpCanGetMoreDates() throws Exception {
        create("2032-01-06T23:00:00Z", "2032-01-07T01:00:00Z", null, null).andExpect(status().isOk());
        Event only = events.findAll().getFirst();
        mockMvc.perform(multipart("/api/v1/events/" + only.getId() + "/images")
                .file(new org.springframework.mock.web.MockMultipartFile("files", "a.png", "image/png", PNG))
                .header("Authorization", bearer(owner))).andExpect(status().isOk());

        addDates(only, "WEEKLY", "\"2032-01-20\"", "").andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is(only.getId().intValue())))
                .andExpect(jsonPath("$.repeats", is("WEEKLY")));
        assertThat(series()).hasSize(3);

        // A second pattern would double the dates, and one date can not be there twice.
        addDates(only, "WEEKLY", "\"2032-01-20\"", "").andExpect(status().isBadRequest());
        addDates(only, "CUSTOM", "null", "{\"day\": \"2032-01-13\"}").andExpect(status().isBadRequest());

        addDates(only, "CUSTOM", "null", "{\"day\": \"2032-01-15\"}").andExpect(status().isOk());
        assertThat(series()).extracting(e -> e.getDateTime().toString()).containsExactly("2032-01-06T23:00:00Z",
                "2032-01-13T23:00:00Z", "2032-01-15T23:00:00Z", "2032-01-20T23:00:00Z");
        assertThat(series()).extracting(Event::getRepeats).containsOnly(Repeat.CUSTOM);
        for (Event date : series()) {
            mockMvc.perform(get("/api/v1/events/" + date.getId())).andExpect(jsonPath("$.images", hasSize(1)));
        }

        User stranger = createUser("Sam", "sam@campus.com", RoleName.ROLE_USER);
        mockMvc.perform(post("/api/v1/events/" + only.getId() + "/dates").header("Authorization", bearer(stranger))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"repeats\": \"CUSTOM\"}"))
                .andExpect(status().isForbidden());
    }

    // --------------------------------------------------------------- helpers

    private ResultActions createCustom(String dates) throws Exception {
        return mockMvc.perform(as(post("/api/v1/events")).content("""
                {"title": "Opera", "organizerId": "chess", "dateTime": "2032-01-30T00:30:00Z",
                 "endTime": "2032-01-30T02:30:00Z", "location": "Library", "topics": [], "formats": [],
                 "repeats": "CUSTOM", "customDates": [%s]}
                """.formatted(dates)));
    }

    private ResultActions addDates(Event event, String repeats, String until, String dates) throws Exception {
        return mockMvc.perform(as(post("/api/v1/events/" + event.getId() + "/dates")).content("""
                {"repeats": "%s", "repeatUntil": %s, "customDates": [%s]}
                """.formatted(repeats, until, dates)));
    }

    private List<Event> series() {
        UUID id = events.findAll().stream().map(Event::getSeriesId).findFirst().orElseThrow();
        return events.findBySeriesIdAndEndTimeAfterOrderByDateTimeAsc(id, java.time.Instant.EPOCH);
    }

    private ResultActions create(String start, String end, String repeats, String until) throws Exception {
        return mockMvc.perform(as(post("/api/v1/events")).content("""
                {"title": "Blitz night", "organizerId": "chess", "dateTime": "%s", "endTime": "%s",
                 "location": "Library", "topics": [], "formats": [], "repeats": %s, "repeatUntil": %s}
                """.formatted(start, end, repeats == null ? "null" : '"' + repeats + '"', until == null ? "null" : '"' + until + '"')));
    }

    private void update(Event event, String start, String end, String place, boolean following) throws Exception {
        mockMvc.perform(as(put("/api/v1/events/" + event.getId())).param("following", String.valueOf(following))
                .content("""
                        {"title": "Blitz night", "dateTime": "%s", "endTime": "%s", "location": "%s",
                         "topics": [], "formats": []}
                        """.formatted(start, end, place))).andExpect(status().isOk());
    }

    private MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder request) {
        return request.header("Authorization", bearer(owner)).contentType(MediaType.APPLICATION_JSON);
    }
}
