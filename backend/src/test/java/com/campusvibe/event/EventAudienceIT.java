package com.campusvibe.event;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.club.Club;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Who is going: the count, the limit, who may read the names, and where tickets are sold. */
class EventAudienceIT extends AbstractIntegrationTest {

    private Club club;
    private User owner;

    @BeforeEach
    void arrange() {
        club = createClub("salsa", "Salsa Club");
        owner = createUser("Olive", "olive@campus.com", RoleName.ROLE_USER);
        makeClubOwner(club, owner);
    }

    @Test
    void theCountFollowsWhoIsGoing() throws Exception {
        Event event = event(null, Instant.now().plus(Duration.ofDays(3)));
        User uma = student("Uma");
        rsvp(uma, event).andExpect(status().isNoContent());
        rsvp(uma, event).andExpect(status().isNoContent());
        rsvp(student("Ben"), event).andExpect(status().isNoContent());

        for (String path : List.of("/api/v1/events/" + event.getId(), "/api/v1/events/by-slug/" + event.getSlug())) {
            mockMvc.perform(get(path)).andExpect(jsonPath("$.registered", is(2)));
        }
        mockMvc.perform(delete("/api/v1/users/me/rsvps/" + event.getId()).header("Authorization", bearer(uma)))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/events").param("organizerId", "salsa"))
                .andExpect(jsonPath("$[0].registered", is(1)));
    }

    @Test
    void theTeamSeesNamesAndCountsAndNobodyElseDoes() throws Exception {
        Event event = event(null, Instant.now().plus(Duration.ofDays(3)));
        rsvp(student("Uma"), event);
        rsvp(student("ben"), event);
        User sam = student("Sam");
        mockMvc.perform(post("/api/v1/users/me/saved-events").header("Authorization", bearer(sam))
                .contentType(MediaType.APPLICATION_JSON).content("{\"eventId\":" + event.getId() + "}"));
        String participants = "/api/v1/events/" + event.getId() + "/participants";
        String counts = "/api/v1/clubs/salsa/event-counts";

        String body = mockMvc.perform(get(participants).header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.going", is(2)))
                .andExpect(jsonPath("$.saved", is(1)))
                .andExpect(jsonPath("$.names", contains("ben", "Uma")))
                .andReturn().getResponse().getContentAsString();
        assertThat(body).doesNotContain("@");
        mockMvc.perform(get(counts).header("Authorization", bearer(owner)))
                .andExpect(jsonPath("$[0].going", is(2)))
                .andExpect(jsonPath("$[0].newGoing", is(2)))
                .andExpect(jsonPath("$[0].saved", is(1)));

        User rival = student("Rival");
        makeClubOwner(createClub("tango", "Tango Club"), rival);
        for (String path : List.of(participants, counts)) {
            mockMvc.perform(get(path).header("Authorization", bearer(sam))).andExpect(status().isForbidden());
            mockMvc.perform(get(path).header("Authorization", bearer(rival))).andExpect(status().isForbidden());
            assertThat(mockMvc.perform(get(path)).andReturn().getResponse().getStatus()).isIn(401, 403);
        }
    }

    @Test
    void theLastSpotGoesToOnePerson() {
        Event event = event(1, Instant.now().plus(Duration.ofDays(3)));
        List<User> students = IntStream.range(0, 6).mapToObj(i -> student("Student" + i)).toList();
        List<Integer> answers = students.stream()
                .map(s -> CompletableFuture.supplyAsync(() -> statusOf(s, event))).toList()
                .stream().map(CompletableFuture::join).sorted().toList();
        assertThat(answers).containsExactly(204, 400, 400, 400, 400, 400);
    }

    @Test
    void aFullEventSaysSoAndSomeoneInItCanStillLeave() throws Exception {
        Event event = event(1, Instant.now().plus(Duration.ofDays(3)));
        User uma = student("Uma");
        User ben = student("Ben");
        rsvp(uma, event).andExpect(status().isNoContent());
        rsvp(ben, event).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("This event is full.")));
        rsvp(uma, event).andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/v1/users/me/rsvps/" + event.getId()).header("Authorization", bearer(uma)));
        rsvp(ben, event).andExpect(status().isNoContent());
    }

    @Test
    void anEventThatIsOverTakesNobody() throws Exception {
        rsvp(student("Uma"), event(null, Instant.now().minus(Duration.ofDays(1))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("This event is over.")));
    }

    @Test
    void aTicketLinkIsKeptAndItsTicketHoldersAreNeverTurnedAway() throws Exception {
        long id = create("showpass.com/salsa-night", 1).andExpect(status().isOk())
                .andExpect(jsonPath("$.ticketUrl", is("https://showpass.com/salsa-night")))
                .andReturn().getResponse().getContentAsString().transform(this::idOf);
        Event event = eventRepository.findById(id).orElseThrow();
        rsvp(student("Uma"), event).andExpect(status().isNoContent());
        rsvp(student("Ben"), event).andExpect(status().isNoContent());
    }

    @Test
    void aTicketLinkThatIsNotAWebAddressIsRefused() throws Exception {
        create("javascript:alert(1)", null).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("The ticket link")));
    }

    @Test
    void movingAnEventIsNewsOnlyToWhoAlreadyHadIt() throws Exception {
        long id = create(null, null).andReturn().getResponse().getContentAsString().transform(this::idOf);
        Event event = eventRepository.findById(id).orElseThrow();
        User uma = student("Uma");
        rsvp(uma, event);

        Map<String, Object> edit = body(null, null);
        edit.put("description", "Bring shoes.");
        save(id, edit);
        mine(uma).andExpect(jsonPath("$[0].timeChangedAt", nullValue()))
                .andExpect(jsonPath("$[0].placeChangedAt", nullValue()));

        edit.put("room", "132");
        save(id, edit);
        User late = student("Late");
        rsvp(late, event);
        mine(uma).andExpect(jsonPath("$[0].timeChangedAt", nullValue()))
                .andExpect(jsonPath("$[0].placeChangedAt", notNullValue()));
        mine(late).andExpect(jsonPath("$[0].placeChangedAt", nullValue()));
    }

    // --------------------------------------------------------------- helpers

    private long idOf(String json) {
        return objectMapper.readTree(json).path("id").asLong();
    }

    private ResultActions mine(User user) throws Exception {
        return mockMvc.perform(get("/api/v1/users/me/events").header("Authorization", bearer(user)));
    }

    private Map<String, Object> body(String ticketUrl, Integer capacity) {
        Map<String, Object> body = new HashMap<>();
        body.put("title", "Salsa Night");
        body.put("location", "SSMU");
        body.put("dateTime", "2036-01-10T00:00:00Z");
        body.put("endTime", "2036-01-10T03:00:00Z");
        body.put("organizerId", "salsa");
        body.put("capacity", capacity);
        body.put("ticketUrl", ticketUrl);
        return body;
    }

    private ResultActions create(String ticketUrl, Integer capacity) throws Exception {
        return mockMvc.perform(post("/api/v1/events").header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body(ticketUrl, capacity))));
    }

    private void save(long id, Map<String, Object> body) throws Exception {
        mockMvc.perform(put("/api/v1/events/" + id).header("Authorization", bearer(owner))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body))).andExpect(status().isOk());
    }

    private User student(String name) {
        return createUser(name, name.toLowerCase() + "@campus.com", RoleName.ROLE_USER);
    }

    private Event event(Integer capacity, Instant start) {
        Event event = new Event();
        event.setTitle("Salsa Night");
        event.setOrganizer(club);
        event.setDateTime(start);
        event.setEndTime(start.plus(Duration.ofHours(2)));
        event.setCapacity(capacity);
        return eventRepository.save(EventFixtures.withSlug(event));
    }

    private int statusOf(User user, Event event) {
        try {
            return rsvp(user, event).andReturn().getResponse().getStatus();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private ResultActions rsvp(User user, Event event) throws Exception {
        return mockMvc.perform(post("/api/v1/users/me/rsvps").header("Authorization", bearer(user))
                .contentType(MediaType.APPLICATION_JSON).content("{\"eventId\":" + event.getId() + "}"));
    }
}
