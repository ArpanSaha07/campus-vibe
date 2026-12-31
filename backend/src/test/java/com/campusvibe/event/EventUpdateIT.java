package com.campusvibe.event;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.club.Club;
import com.campusvibe.user.RoleName;
import com.campusvibe.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Editing an event, {@code PUT /api/v1/events/{id}} (CEM-10).
 *
 * <p>There was no update path at all before 2026-09-15: a typo in a title was
 * permanent, and changing a room meant deleting the event and every RSVP on it.
 */
class EventUpdateIT extends AbstractIntegrationTest {

    private Club club;
    private Event event;

    private Event existingEvent() {
        club = createClub("robotics-club", "Robotics Club");
        Event e = new Event();
        e.setTitle("Intro to Robotics");
        e.setDescription("Bring a laptop.");
        e.setLocation("Trottier 1080");
        e.setPrice("$5");
        e.setCapacity(30);
        e.setOrganizer(club);
        e.setDateTime(Instant.parse("2026-10-01T18:00:00Z"));
        e.setEndTime(Instant.parse("2026-10-01T20:00:00Z"));
        e.getTopicSlugs().add("robotics");
        e.getFormatSlugs().add("workshop");
        event = eventRepository.save(com.campusvibe.event.EventFixtures.withSlug(e));
        return event;
    }

    private Map<String, Object> body(String title, List<String> topics, List<String> formats) {
        Map<String, Object> request = new HashMap<>();
        request.put("title", title);
        request.put("description", "Now with pizza.");
        request.put("dateTime", "2026-10-08T19:30:00Z");
        request.put("endTime", "2026-10-08T21:30:00Z");
        request.put("location", null);
        request.put("price", null);
        request.put("capacity", null);
        request.put("topics", topics);
        request.put("formats", formats);
        return request;
    }

    private String json(Object body) throws Exception {
        return objectMapper.writeValueAsString(body);
    }

    @Test
    void theOwnerReplacesEveryFieldAndTheTags() throws Exception {
        Event e = existingEvent();
        User owner = createUser("Owner", "owner@campus.com", RoleName.ROLE_USER);
        makeClubOwner(club, owner);

        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(body("Robotics, week two", List.of("music"), List.of())))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Robotics, week two"));

        // Read back rather than trusting the response: the tags are element
        // collections, and a reassigned set is the classic write that is lost.
        mockMvc.perform(get("/api/v1/events/" + e.getId()))
                .andExpect(jsonPath("$.title").value("Robotics, week two"))
                .andExpect(jsonPath("$.description").value("Now with pizza."))
                .andExpect(jsonPath("$.dateTime").value("2026-10-08T19:30:00Z"))
                .andExpect(jsonPath("$.endTime").value("2026-10-08T21:30:00Z"))
                // Full replacement: a null clears.
                .andExpect(jsonPath("$.location").value(nullValue()))
                .andExpect(jsonPath("$.price").value(nullValue()))
                .andExpect(jsonPath("$.capacity").value(nullValue()))
                .andExpect(jsonPath("$.topics", containsInAnyOrder("music")))
                .andExpect(jsonPath("$.formats").isEmpty())
                // Still the same club -- the request has no way to move it.
                .andExpect(jsonPath("$.organizerId").value("robotics-club"));
    }

    @Test
    void aClubAdminMayEdit() throws Exception {
        Event e = existingEvent();
        User admin = createUser("Admin", "admin@campus.com", RoleName.ROLE_USER);
        makeClubAdmin(club, admin);

        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(body("Edited by an admin", List.of("robotics"), List.of("workshop"))))
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk());
    }

    @Test
    void aPlatformAdminWithNoAssignmentMayEdit() throws Exception {
        Event e = existingEvent();
        User staff = createUser("Staff", "staff@campus.com",
                RoleName.ROLE_USER, RoleName.ROLE_ADMIN);

        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(body("Edited by staff", List.of(), List.of())))
                        .header("Authorization", bearer(staff)))
                .andExpect(status().isOk());
    }

    @Test
    void someoneWhoDoesNotRunTheClubIsRefusedAndNothingChanges() throws Exception {
        Event e = existingEvent();
        User outsider = createUser("Outsider", "outsider@campus.com", RoleName.ROLE_USER);

        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(body("Hijacked", List.of(), List.of())))
                        .header("Authorization", bearer(outsider)))
                .andExpect(status().isForbidden());

        int anonymous = mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(body("Hijacked", List.of(), List.of()))))
                .andReturn().getResponse().getStatus();
        assertThat(anonymous).isIn(401, 403);

        mockMvc.perform(get("/api/v1/events/" + e.getId()))
                .andExpect(jsonPath("$.title").value("Intro to Robotics"));
    }

    @Test
    void anUnknownTagIsABadRequestNamingIt() throws Exception {
        Event e = existingEvent();
        User owner = createUser("Owner", "owner@campus.com", RoleName.ROLE_USER);
        makeClubOwner(club, owner);

        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(body("Fine title", List.of("not-a-topic"), List.of())))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("not-a-topic")));
    }

    @Test
    void aBlankTitleOrMissingDateIsABadRequestNotA500() throws Exception {
        Event e = existingEvent();
        User owner = createUser("Owner", "owner@campus.com", RoleName.ROLE_USER);
        makeClubOwner(club, owner);

        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(body("   ", List.of(), List.of())))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isBadRequest());

        Map<String, Object> noDate = body("Fine title", List.of(), List.of());
        noDate.put("dateTime", null);
        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(noDate))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isBadRequest());
    }

    /**
     * An end is required, after the start, and at most 14 days later (V35).
     * Each is a 400 with a sentence; the CHECK constraints behind them would
     * otherwise surface as a 500. Nothing is written on a refusal.
     */
    @Test
    void aMissingInvertedOrOverlongEndIsABadRequestAndNothingChanges() throws Exception {
        Event e = existingEvent();
        User owner = createUser("Owner", "owner@campus.com", RoleName.ROLE_USER);
        makeClubOwner(club, owner);

        Map<String, Object> noEnd = body("Fine title", List.of(), List.of());
        noEnd.put("endTime", null);
        Map<String, Object> inverted = body("Fine title", List.of(), List.of());
        inverted.put("endTime", "2026-10-08T19:00:00Z");
        Map<String, Object> sameInstant = body("Fine title", List.of(), List.of());
        sameInstant.put("endTime", "2026-10-08T19:30:00Z");
        Map<String, Object> fifteenDays = body("Fine title", List.of(), List.of());
        fifteenDays.put("endTime", "2026-10-23T19:30:01Z");

        for (Map<String, Object> refused : List.of(noEnd, inverted, sameInstant, fifteenDays)) {
            mockMvc.perform(put("/api/v1/events/" + e.getId())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json(refused))
                            .header("Authorization", bearer(owner)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message", containsString("end")));
        }

        mockMvc.perform(get("/api/v1/events/" + e.getId()))
                .andExpect(jsonPath("$.title").value("Intro to Robotics"))
                .andExpect(jsonPath("$.endTime").value("2026-10-01T20:00:00Z"));
    }

    @Test
    void exactlyFourteenDaysIsAllowed() throws Exception {
        Event e = existingEvent();
        User owner = createUser("Owner", "owner@campus.com", RoleName.ROLE_USER);
        makeClubOwner(club, owner);

        Map<String, Object> festival = body("Two-week festival", List.of(), List.of());
        festival.put("endTime", "2026-10-22T19:30:00Z");
        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(festival))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.endTime").value("2026-10-22T19:30:00Z"));
    }

    @Test
    void anEventThatDoesNotExistIsNotFoundForStaff() throws Exception {
        User staff = createUser("Staff", "staff@campus.com",
                RoleName.ROLE_USER, RoleName.ROLE_ADMIN);

        mockMvc.perform(put("/api/v1/events/999999")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(body("Anything", List.of(), List.of())))
                        .header("Authorization", bearer(staff)))
                .andExpect(status().isNotFound());
    }

    @Test
    void placeDetailsAndGoodToKnowAreStoredInOrderAndClearedAgain() throws Exception {
        Event e = existingEvent();
        User owner = createUser("Owner", "owner@campus.com", RoleName.ROLE_USER);
        makeClubOwner(club, owner);
        Map<String, Object> request = body("Robotics", List.of(), List.of());
        request.put("room", " Main tent ");
        request.put("address", "333 Rue de la Commune O");
        request.put("directions", "Side door, next to the skating rink.");
        request.put("goodToKnow", List.of(
                Map.of("title", "What to wear", "text", "Something warm"),
                Map.of("title", "  ", "text", ""),
                Map.of("title", "Age", "text", "18 and over")));

        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON).content(json(request))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/events/" + e.getId()))
                .andExpect(jsonPath("$.room").value("Main tent"))
                .andExpect(jsonPath("$.address").value("333 Rue de la Commune O"))
                .andExpect(jsonPath("$.directions").value("Side door, next to the skating rink."))
                // The empty row is dropped, and the club's order is kept.
                .andExpect(jsonPath("$.goodToKnow.length()").value(2))
                .andExpect(jsonPath("$.goodToKnow[0].title").value("What to wear"))
                .andExpect(jsonPath("$.goodToKnow[1].text").value("18 and over"));

        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(body("Robotics", List.of(), List.of())))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/events/" + e.getId()))
                .andExpect(jsonPath("$.room").value(nullValue()))
                .andExpect(jsonPath("$.address").value(nullValue()))
                .andExpect(jsonPath("$.goodToKnow").isEmpty());
    }

    @Test
    void theGooglePlaceIsKeptClearedAndRefusedWhenItIsNotOne() throws Exception {
        Event e = existingEvent();
        User owner = createUser("Owner", "owner@campus.com", RoleName.ROLE_USER);
        makeClubOwner(club, owner);
        Map<String, Object> request = body("Robotics", List.of(), List.of());

        request.put("placeId", "ChIJ_a-1");
        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON).content(json(request))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/events/" + e.getId())).andExpect(jsonPath("$.placeId").value("ChIJ_a-1"));

        request.put("placeId", "x&query=elsewhere");
        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON).content(json(request))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isBadRequest());

        request.remove("placeId");
        mockMvc.perform(put("/api/v1/events/" + e.getId())
                        .contentType(MediaType.APPLICATION_JSON).content(json(request))
                        .header("Authorization", bearer(owner)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/events/" + e.getId())).andExpect(jsonPath("$.placeId").value(nullValue()));
    }

    @Test
    void tooManyOrHalfWrittenFactsAreABadRequest() throws Exception {
        Event e = existingEvent();
        User owner = createUser("Owner", "owner@campus.com", RoleName.ROLE_USER);
        makeClubOwner(club, owner);
        Map<String, String> fact = Map.of("title", "Age", "text", "18 and over");

        for (List<Map<String, String>> facts : List.of(
                List.of(fact, fact, fact, fact, fact),
                List.of(Map.of("title", "Age", "text", " ")))) {
            Map<String, Object> request = body("Robotics", List.of(), List.of());
            request.put("goodToKnow", facts);
            mockMvc.perform(put("/api/v1/events/" + e.getId())
                            .contentType(MediaType.APPLICATION_JSON).content(json(request))
                            .header("Authorization", bearer(owner)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message", containsString("Good to know")));
        }
    }
}
