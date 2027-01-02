package com.campusvibe.event;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** When registration for an event opens and closes: who may set it, and what it stops. */
class RegistrationDatesIT extends AbstractIntegrationTest {

    private User owner;
    private User uma;

    @BeforeEach
    void arrange() {
        owner = createUser("Olive", "olive@campus.com", RoleName.ROLE_USER);
        uma = createUser("Uma", "uma@campus.com", RoleName.ROLE_USER);
        makeClubOwner(createClub("ski", "Ski Club"), owner);
    }

    @Test
    void aSpotIsOnlyKeptWhileRegistrationIsOpen() throws Exception {
        Event event = onlyEvent(window("2036-01-05T17:00:00Z", "2036-01-08T04:59:00Z"));
        rsvp(event).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("Registration opens Sat Jan 5, 12:00 PM.")));

        reopen(event, Instant.now().minus(Duration.ofDays(1)), Instant.now().plus(Duration.ofDays(1)));
        rsvp(event).andExpect(status().isNoContent());

        reopen(event, null, Instant.now().minus(Duration.ofMinutes(1)));
        // Already in, so asking again changes nothing, and leaving is always allowed.
        rsvp(event).andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/v1/users/me/rsvps/" + event.getId()).header("Authorization", bearer(uma)))
                .andExpect(status().isNoContent());
        rsvp(event).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("Registration is closed.")));
    }

    @Test
    void whoRegisteredOnTheClubsOwnPageCanStillSaySo() throws Exception {
        Map<String, Object> body = window(null, "2036-01-08T04:59:00Z");
        body.put("ticketUrl", "https://forms.gle/ski");
        Event event = onlyEvent(body);
        reopen(event, null, Instant.now().minus(Duration.ofDays(1)));
        rsvp(event).andExpect(status().isNoContent());
    }

    @Test
    void aReminderSavesTheEventAndLeavesWithIt() throws Exception {
        Event event = onlyEvent(window("2036-01-05T17:00:00Z", null));
        remind(event).andExpect(status().isNoContent());
        remind(event).andExpect(status().isNoContent());
        myEvents().andExpect(jsonPath("$[0].saved", is(true)))
                .andExpect(jsonPath("$[0].reminder", is(true)))
                .andExpect(jsonPath("$[0].registrationOpensChangedAt", nullValue()));
        mockMvc.perform(get("/api/v1/clubs/ski/event-counts").header("Authorization", bearer(owner)))
                .andExpect(jsonPath("$[0].reminders", is(1)));

        // A closing date is no news to somebody waiting for the opening. A new opening is.
        edit(event, window("2036-01-05T17:00:00Z", "2036-01-07T17:00:00Z"), owner).andExpect(status().isOk());
        myEvents().andExpect(jsonPath("$[0].registrationOpensChangedAt", nullValue()));
        edit(event, window("2036-01-06T17:00:00Z", null), owner).andExpect(status().isOk());
        myEvents().andExpect(jsonPath("$[0].registrationOpensChangedAt", notNullValue()));

        mockMvc.perform(delete("/api/v1/users/me/registration-reminders/" + event.getId())
                .header("Authorization", bearer(uma))).andExpect(status().isNoContent());
        myEvents().andExpect(jsonPath("$[0].saved", is(true))).andExpect(jsonPath("$[0].reminder", is(false)));

        remind(event);
        mockMvc.perform(delete("/api/v1/users/me/saved-events/" + event.getId())
                .header("Authorization", bearer(uma))).andExpect(status().isNoContent());
        myEvents().andExpect(jsonPath("$", empty()));
    }

    @Test
    void thereIsNothingToWaitForOnceRegistrationIsOpen() throws Exception {
        Event event = onlyEvent(window(null, "2036-01-08T04:59:00Z"));
        remind(event).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("Registration has already opened.")));
    }

    private ResultActions remind(Event event) throws Exception {
        return mockMvc.perform(post("/api/v1/users/me/registration-reminders")
                .header("Authorization", bearer(uma)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"eventId\": " + event.getId() + "}"));
    }

    private ResultActions myEvents() throws Exception {
        return mockMvc.perform(get("/api/v1/users/me/events").header("Authorization", bearer(uma)));
    }

    @Test
    void theClubCanChangeAndRemoveTheDates() throws Exception {
        Event event = onlyEvent(window("2036-01-05T17:00:00Z", "2036-01-08T04:59:00Z"));
        edit(event, window("2036-01-06T17:00:00Z", null), owner).andExpect(status().isOk())
                .andExpect(jsonPath("$.registrationOpensAt", is("2036-01-06T17:00:00Z")))
                .andExpect(jsonPath("$.registrationClosesAt", nullValue()));
        edit(event, window(null, null), owner).andExpect(status().isOk())
                .andExpect(jsonPath("$.registrationOpensAt", nullValue()));
        edit(event, window("2036-01-06T17:00:00Z", null), uma).andExpect(status().isForbidden());
    }

    @Test
    void datesThatMakeNoSenseAreRefused() throws Exception {
        create(window("2036-01-08T00:00:00Z", "2036-01-07T00:00:00Z")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("Registration must close after it opens")));
        create(window(null, "2036-01-11T00:00:00Z")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("Registration must close before the event ends")));
        create(window("2036-01-11T00:00:00Z", null)).andExpect(status().isBadRequest());
        assertThat(eventRepository.count()).isZero();
    }

    @Test
    void everyDateOfARepeatingEventOpensAtOnceOrEachInTurn() throws Exception {
        create(weekly(window("2036-01-05T17:00:00Z", null), false)).andExpect(status().isOk());
        assertThat(opens()).containsOnly("2036-01-05T17:00:00Z");

        // The same number of days before each, from now on.
        Map<String, Object> change = window("2036-01-06T17:00:00Z", null);
        change.put("registrationPerDate", true);
        List<Event> dates = series();
        edit(dates.getFirst(), change, owner, true).andExpect(status().isOk());
        assertThat(opens()).containsExactly(
                "2036-01-06T17:00:00Z", "2036-01-13T17:00:00Z", "2036-01-20T17:00:00Z");

        // An edit that says nothing about them leaves the other dates alone.
        edit(dates.getFirst(), window("2036-01-07T17:00:00Z", null), owner, true).andExpect(status().isOk());
        assertThat(opens()).containsExactly(
                "2036-01-07T17:00:00Z", "2036-01-13T17:00:00Z", "2036-01-20T17:00:00Z");
    }

    @Test
    void aDateAddedLaterGetsRegistrationDatesToo() throws Exception {
        Event event = onlyEvent(window("2036-01-05T17:00:00Z", null));
        mockMvc.perform(json(post("/api/v1/events/" + event.getId() + "/dates"), owner, Map.of(
                "repeats", "CUSTOM", "registrationPerDate", true,
                "customDates", List.of(Map.of("day", "2036-01-12"))))).andExpect(status().isOk());
        assertThat(opens()).containsExactly("2036-01-05T17:00:00Z", "2036-01-08T17:00:00Z");
    }

    // --------------------------------------------------------------- helpers

    private List<Event> series() {
        return eventRepository.findAll().stream()
                .sorted(java.util.Comparator.comparing(Event::getDateTime)).toList();
    }

    private List<String> opens() {
        return series().stream().map(e -> e.getRegistrationOpensAt().toString()).toList();
    }

    private void reopen(Event event, Instant opens, Instant closes) {
        Event stored = eventRepository.findById(event.getId()).orElseThrow();
        stored.setRegistrationOpensAt(opens);
        stored.setRegistrationClosesAt(closes);
        eventRepository.saveAndFlush(stored);
    }

    /** Ski Night on Wednesday January 9, 2036, 7 to 10 PM in Montreal. */
    private static Map<String, Object> window(String opens, String closes) {
        Map<String, Object> body = new HashMap<>();
        body.put("title", "Ski Night");
        body.put("dateTime", "2036-01-10T00:00:00Z");
        body.put("endTime", "2036-01-10T03:00:00Z");
        body.put("organizerId", "ski");
        body.put("registrationOpensAt", opens);
        body.put("registrationClosesAt", closes);
        return body;
    }

    private static Map<String, Object> weekly(Map<String, Object> body, boolean perDate) {
        body.put("repeats", "WEEKLY");
        body.put("repeatUntil", "2036-01-23");
        body.put("registrationPerDate", perDate);
        return body;
    }

    private Event onlyEvent(Map<String, Object> body) throws Exception {
        create(body).andExpect(status().isOk());
        return series().getFirst();
    }

    private ResultActions create(Map<String, Object> body) throws Exception {
        return mockMvc.perform(json(post("/api/v1/events"), owner, body));
    }

    private ResultActions edit(Event event, Map<String, Object> body, User by) throws Exception {
        return edit(event, body, by, false);
    }

    private ResultActions edit(Event event, Map<String, Object> body, User by, boolean following) throws Exception {
        return mockMvc.perform(json(put("/api/v1/events/" + event.getId())
                .param("following", String.valueOf(following)), by, body));
    }

    private ResultActions rsvp(Event event) throws Exception {
        return mockMvc.perform(json(post("/api/v1/users/me/rsvps"), uma, Map.of("eventId", event.getId())));
    }

    private MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, User by, Object body) {
        return request.header("Authorization", bearer(by)).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body));
    }
}
