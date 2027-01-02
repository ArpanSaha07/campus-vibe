package com.campusvibe.event;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.club.Club;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** The events a platform admin chose for the homepage: five at most. */
class HomepageEventsIT extends AbstractIntegrationTest {

    private static final Instant SOON = Instant.parse("2032-01-06T23:00:00Z");

    private User admin;
    private User owner;
    private Club club;

    @BeforeEach
    void arrange() {
        admin = createUser("Ada", "ada@campus.com", RoleName.ROLE_USER, RoleName.ROLE_ADMIN);
        owner = createUser("Olive", "olive@campus.com", RoleName.ROLE_USER);
        club = createClub("chess", "Chess Club");
        makeClubOwner(club, owner);
    }

    @Test
    void onlyAPlatformAdminChooses() throws Exception {
        Event event = event(SOON, null);
        choose(HttpMethod.PUT, event, owner).andExpect(status().isForbidden());
        assertThat(promoted(event)).isFalse();

        choose(HttpMethod.PUT, event, admin).andExpect(status().isOk()).andExpect(jsonPath("$.promoted", is(true)));
        choose(HttpMethod.DELETE, event, owner).andExpect(status().isForbidden());
        assertThat(promoted(event)).isTrue();
    }

    @Test
    void aSixthWaitsForAPlace() throws Exception {
        Event first = event(SOON, null);
        choose(HttpMethod.PUT, first, admin);
        for (int i = 0; i < 4; i++) choose(HttpMethod.PUT, event(SOON, null), admin).andExpect(status().isOk());

        Event sixth = event(SOON, null);
        choose(HttpMethod.PUT, sixth, admin).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", containsString("Take one off first")));
        choose(HttpMethod.PUT, first, admin).andExpect(status().isOk());

        choose(HttpMethod.DELETE, first, admin).andExpect(jsonPath("$.promoted", is(false)));
        choose(HttpMethod.PUT, sixth, admin).andExpect(status().isOk());
    }

    @Test
    void anEventThatIsOverHoldsNoPlace() throws Exception {
        Event old = event(Instant.now().minus(Duration.ofDays(3)), null);
        choose(HttpMethod.PUT, old, admin).andExpect(status().isBadRequest());

        for (int i = 0; i < 5; i++) choose(HttpMethod.PUT, event(SOON, null), admin);
        jdbcTemplate.update("""
                UPDATE events SET date_time = now() - interval '2 days', end_time = now() - interval '1 day'
                WHERE id = (SELECT min(id) FROM events WHERE promoted)""");
        choose(HttpMethod.PUT, event(SOON, null), admin).andExpect(status().isOk());
    }

    @Test
    void theDatesOfARepeatingEventGoTogetherInOnePlace() throws Exception {
        UUID series = UUID.randomUUID();
        Event past = event(Instant.now().minus(Duration.ofDays(3)), series);
        Event next = event(SOON, series);
        Event last = event(SOON.plus(Duration.ofDays(7)), series);
        Event other = event(SOON, null);

        choose(HttpMethod.PUT, past, admin).andExpect(status().isOk());
        assertThat(promoted(next)).isTrue();
        assertThat(promoted(last)).isTrue();
        assertThat(promoted(other)).isFalse();
        for (int i = 0; i < 4; i++) choose(HttpMethod.PUT, event(SOON, null), admin).andExpect(status().isOk());

        choose(HttpMethod.DELETE, last, admin).andExpect(status().isOk());
        assertThat(promoted(next)).isFalse();
    }

    @Test
    void aChosenEventStaysChosenWhenItsClubEditsItOrAddsDates() throws Exception {
        Event event = event(SOON, null);
        choose(HttpMethod.PUT, event, admin);
        mockMvc.perform(put("/api/v1/events/" + event.getId()).header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"title": "Blitz final", "dateTime": "2032-01-06T23:00:00Z",
                         "endTime": "2032-01-07T01:00:00Z", "topics": [], "formats": []}""")).andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/events/" + event.getId() + "/dates").header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"repeats": "WEEKLY", "repeatUntil": "2032-01-20"}""")).andExpect(status().isOk());
        assertThat(eventRepository.findAll()).hasSize(3).allMatch(Event::getPromoted);
    }

    private ResultActions choose(HttpMethod method, Event event, User user) throws Exception {
        return mockMvc.perform(request(method, "/api/v1/events/" + event.getId() + "/homepage")
                .header("Authorization", bearer(user)));
    }

    private boolean promoted(Event event) {
        return eventRepository.findById(event.getId()).orElseThrow().getPromoted();
    }

    private Event event(Instant start, UUID series) {
        Event event = new Event();
        event.setTitle("Blitz night");
        event.setDateTime(start);
        event.setEndTime(start.plus(Duration.ofHours(2)));
        event.setOrganizer(club);
        if (series != null) {
            event.setSeriesId(series);
            event.setRepeats(Repeat.WEEKLY);
        }
        return eventRepository.save(EventFixtures.withSlug(event));
    }
}
