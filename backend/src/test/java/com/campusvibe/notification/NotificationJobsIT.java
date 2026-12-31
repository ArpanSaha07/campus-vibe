package com.campusvibe.notification;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.auth.RecordingMailSender;
import com.campusvibe.club.Club;
import com.campusvibe.event.Event;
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
import org.springframework.test.context.TestPropertySource;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Which emails go out, to whom, and that a switch turned off is honoured. The
 * clock is an argument, so nothing here waits for 17:00.
 */
@Import(NotificationJobsIT.RecordingMail.class)
@TestPropertySource(properties = {
        "campusvibe.notifications.pause=0ms",
        "campusvibe.notifications.mailing-address=1 Test Street, Montreal",
})
class NotificationJobsIT extends AbstractIntegrationTest {

    @TestConfiguration
    static class RecordingMail {
        @Bean
        @Primary
        MailSender recordingMailSender() {
            return new RecordingMailSender();
        }
    }

    private static final ZoneId MONTREAL = ZoneId.of("America/Toronto");
    /** A Wednesday, so no digest is due. */
    private static final ZonedDateTime WEDNESDAY_NOON = ZonedDateTime.of(2027, 1, 13, 12, 0, 0, 0, MONTREAL);
    private static final ZonedDateTime WEDNESDAY_FIVE = WEDNESDAY_NOON.withHour(17);
    private static final ZonedDateTime SUNDAY_FIVE = ZonedDateTime.of(2027, 1, 17, 17, 0, 0, 0, MONTREAL);

    @Autowired private MailSender mailSender;
    @Autowired private NotificationJobs jobs;

    private Club chess;
    private User uma;

    @BeforeEach
    void arrange() {
        mail().clear();
        chess = createClub("chess", "Chess Club");
        uma = person("uma@campus.com");
    }

    // ------------------------------------------------------------- reminders

    @Test
    void someoneGoingIsRemindedOnceTheDayBefore() {
        Event event = event("Blitz night", WEDNESDAY_NOON.plusDays(1));
        going(uma, event);
        person("ben@campus.com");

        run(WEDNESDAY_NOON.minusMinutes(1));
        assertEquals(0, mail().delivered().size(), "more than 24 hours before");

        run(WEDNESDAY_NOON);
        run(WEDNESDAY_NOON.plusMinutes(15));

        OutgoingMail reminder = only();
        assertEquals("uma@campus.com", reminder.to());
        assertEquals("Reminder: Blitz night", reminder.subject());
        assertTrue(reminder.text().contains("Thursday, January 14 at 12:00 PM"), reminder.text());
        assertTrue(reminder.html().contains("/events/" + event.getSlug()));
    }

    @Test
    void anEventThatMovesIsRemindedAgain() {
        Event event = event("Blitz night", WEDNESDAY_NOON.plusHours(20));
        going(uma, event);
        run(WEDNESDAY_NOON);

        event.setDateTime(WEDNESDAY_NOON.plusHours(22).toInstant());
        event.setEndTime(WEDNESDAY_NOON.plusHours(23).toInstant());
        eventRepository.save(com.campusvibe.event.EventFixtures.withSlug(event));
        run(WEDNESDAY_NOON.plusMinutes(15));

        assertEquals(2, mail().delivered().size());
    }

    @Test
    void anEventAboutToStartIsNotRemindedOf() {
        going(uma, event("Blitz night", WEDNESDAY_NOON.plusHours(2)));
        run(WEDNESDAY_NOON);
        assertEquals(List.of(), mail().delivered());
    }

    // ------------------------------------------------- new events from clubs

    @Test
    void aFollowerGetsOneEmailForAllOfTheDaysNewEvents() {
        follows(uma, chess);
        for (int i = 1; i <= 5; i++) {
            addedAt(event("Event " + i, WEDNESDAY_NOON.plusDays(i + 2)), WEDNESDAY_FIVE.minusHours(i));
        }
        addedAt(event("Older event", WEDNESDAY_NOON.plusDays(3)), WEDNESDAY_FIVE.minusDays(2));

        run(WEDNESDAY_FIVE.minusMinutes(15));
        assertEquals(0, mail().delivered().size(), "before 17:00");

        run(WEDNESDAY_FIVE);
        run(WEDNESDAY_FIVE.plusMinutes(15));

        OutgoingMail email = only();
        assertEquals("5 new events from your clubs", email.subject());
        assertFalse(email.text().contains("Older event"));
    }

    @Test
    void anEmailMissedAtFiveStillGoesOutThatEveningButNotThatNight() {
        follows(uma, chess);
        addedAt(event("Blitz night", WEDNESDAY_NOON.plusDays(3)), WEDNESDAY_FIVE.minusHours(1));

        run(WEDNESDAY_FIVE.plusHours(6));
        assertEquals(0, mail().delivered().size());
        run(WEDNESDAY_FIVE.plusHours(2));
        assertEquals("Chess Club: Blitz night", only().subject());
    }

    // ---------------------------------------------------------------- digest

    @Test
    void theDigestPutsFollowedClubsFirstAndLeavesOutWhatTheyAreGoingTo() {
        Club film = createClub("film", "Film Society");
        // Eight fit. Nine popular ones from elsewhere would fill it.
        User fan = person("fan@campus.com");
        for (int i = 1; i <= 9; i++) going(fan, event(film, "Film " + i, SUNDAY_FIVE.plusDays(1).plusHours(i)));
        follows(uma, chess);
        event("Quiet chess", SUNDAY_FIVE.plusDays(6));
        going(uma, event("Joined already", SUNDAY_FIVE.plusDays(3)));
        event("Next month", SUNDAY_FIVE.plusDays(30));

        run(SUNDAY_FIVE);
        run(SUNDAY_FIVE.plusHours(1));

        List<OutgoingMail> toUma = mail().delivered().stream()
                .filter(m -> m.to().equals("uma@campus.com")).toList();
        assertEquals(1, toUma.size());
        String text = toUma.getFirst().text();
        assertTrue(text.contains("Quiet chess"), text);
        assertFalse(text.contains("Joined already"), text);
        assertFalse(text.contains("Next month"), text);
        assertEquals(8, text.split("/events/", -1).length - 1);
        assertTrue(text.contains("1 Test Street"));
    }

    @Test
    void aWeekWithNothingOnSendsNoDigest() {
        run(SUNDAY_FIVE);
        assertEquals(List.of(), mail().delivered());
    }

    // -------------------------------------------------------------- switches

    @Test
    void eachSwitchTurnedOffInSettingsStopsItsOwnEmailAndNoOther() throws Exception {
        // One Sunday at 17:00 on which all three emails are due.
        follows(uma, chess);
        going(uma, event("Tomorrow", SUNDAY_FIVE.plusHours(20)));
        addedAt(event("Brand new", SUNDAY_FIVE.plusDays(3)), SUNDAY_FIVE.minusHours(2));

        Map<String, String> subjectBySwitch = Map.of(
                "eventReminders", "Reminder: Tomorrow",
                "newFollowerEvents", "Chess Club: Brand new",
                "weeklyDigest", "This week on campus: Brand new");

        saveSwitches(uma, null);
        run(SUNDAY_FIVE);
        assertEquals(java.util.Set.copyOf(subjectBySwitch.values()), subjects());

        for (String off : subjectBySwitch.keySet()) {
            jdbcTemplate.update("DELETE FROM email_deliveries");
            mail().clear();
            saveSwitches(uma, off);
            run(SUNDAY_FIVE);
            var expected = new java.util.HashSet<>(subjectBySwitch.values());
            expected.remove(subjectBySwitch.get(off));
            assertEquals(expected, subjects(), off + " is off");
        }
    }

    // ------------------------------------------------------------- the rules

    @Test
    void anUnprovenAddressIsSentNothing() {
        User ben = createUser("Ben", "ben@campus.com", RoleName.ROLE_USER);
        going(ben, event("Blitz night", WEDNESDAY_NOON.plusHours(20)));
        run(WEDNESDAY_NOON);
        assertEquals(List.of(), mail().delivered());
    }

    @Test
    void aFailedEmailIsTriedThreeTimesAndNoMore() {
        going(uma, event("Blitz night", WEDNESDAY_NOON.plusHours(20)));
        mail().failDeliveries(true);
        run(WEDNESDAY_NOON);
        run(WEDNESDAY_NOON.plusMinutes(15));
        mail().failDeliveries(false);
        run(WEDNESDAY_NOON.plusMinutes(30));
        assertEquals("Reminder: Blitz night", only().subject());

        mail().clear();
        going(uma, event("Second", WEDNESDAY_NOON.plusHours(21)));
        mail().failDeliveries(true);
        for (int i = 0; i < 3; i++) run(WEDNESDAY_NOON.plusHours(1));
        mail().failDeliveries(false);
        run(WEDNESDAY_NOON.plusHours(2));
        assertEquals(List.of(), mail().delivered());
    }

    @Test
    void whenTheMailServerIsDownTheRestAreLeftForTheNextRun() {
        Event event = event("Blitz night", WEDNESDAY_NOON.plusHours(20));
        going(uma, event);
        for (int i = 0; i < 9; i++) going(person("p" + i + "@campus.com"), event);
        mail().failDeliveries(true);
        run(WEDNESDAY_NOON);
        assertEquals(5, jdbcTemplate.queryForObject("SELECT COUNT(*) FROM email_deliveries", Integer.class));

        mail().failDeliveries(false);
        run(WEDNESDAY_NOON.plusMinutes(15));
        assertEquals(10, mail().delivered().size());
    }

    @Test
    void twoServersAtOnceSendOneEmailEach() {
        Event event = event("Blitz night", WEDNESDAY_NOON.plusHours(20));
        for (int i = 0; i < 20; i++) going(person("p" + i + "@campus.com"), event);

        CompletableFuture.allOf(
                CompletableFuture.runAsync(() -> run(WEDNESDAY_NOON)),
                CompletableFuture.runAsync(() -> run(WEDNESDAY_NOON))).join();

        assertEquals(20, mail().delivered().size());
        assertEquals(20, mail().delivered().stream().map(OutgoingMail::to).distinct().count());
    }

    @Test
    void whatAClubTypesCannotAddMarkupOrHeaders() {
        going(uma, event("<b>Free</b>\r\nBcc: x@campus.com", WEDNESDAY_NOON.plusHours(20)));
        run(WEDNESDAY_NOON);
        assertFalse(only().html().contains("<b>Free"));
        assertFalse(only().subject().contains("\n"));
    }

    // ----------------------------------------------------------- unsubscribe

    @Test
    void theLinkInTheEmailTurnsOffThatEmailWithoutSigningIn() throws Exception {
        follows(uma, chess);
        going(uma, event("Blitz night", WEDNESDAY_NOON.plusHours(20)));
        run(WEDNESDAY_NOON);
        String header = only().headers().get("List-Unsubscribe");
        assertEquals("List-Unsubscribe=One-Click", only().headers().get("List-Unsubscribe-Post"));
        String token = header.substring(header.indexOf("token=") + 6, header.length() - 1);
        assertTrue(only().text().contains("/unsubscribe?token=" + token));

        // As a mail app sends it: a form body, and no sign-in.
        mockMvc.perform(post("/api/v1/email/unsubscribe?token=" + token)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .content("List-Unsubscribe=One-Click"))
                .andExpect(status().isNoContent());

        mail().clear();
        going(uma, event("Another", WEDNESDAY_NOON.plusHours(21)));
        addedAt(event("Brand new", WEDNESDAY_NOON.plusDays(3)), WEDNESDAY_NOON);
        run(WEDNESDAY_FIVE);
        assertEquals("Chess Club: Brand new", only().subject());
    }

    @Test
    void aChangedLinkIsRefusedAndAGetDoesNothing() throws Exception {
        String token = new UnsubscribeTokens("test-only-secret-0123456789-0123456789-0123456789")
                .issue(uma.getId(), EmailKind.EVENT_REMINDER);
        String forOther = token.replace("." + uma.getId() + ".", "." + (uma.getId() + 1) + ".");

        for (String bad : List.of(forOther, token + "x", "weekly-digest", "a.b.c", "")) {
            mockMvc.perform(post("/api/v1/email/unsubscribe").param("token", bad))
                    .andExpect(status().isBadRequest());
        }
        mockMvc.perform(get("/api/v1/email/unsubscribe").param("token", token))
                .andExpect(status().is4xxClientError());
        assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM user_notification_preferences", Integer.class));
    }

    // --------------------------------------------------------------- helpers

    private RecordingMailSender mail() {
        return (RecordingMailSender) mailSender;
    }

    private OutgoingMail only() {
        assertEquals(1, mail().delivered().size(), () -> subjects().toString());
        return mail().delivered().getFirst();
    }

    private java.util.Set<String> subjects() {
        return mail().delivered().stream().map(OutgoingMail::subject)
                .collect(java.util.stream.Collectors.toSet());
    }

    private void run(ZonedDateTime at) {
        jobs.run(at.toInstant());
    }

    private User person(String email) {
        User user = createUser(email.split("@")[0], email, RoleName.ROLE_USER);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private Event event(String title, ZonedDateTime start) {
        return event(chess, title, start);
    }

    private Event event(Club club, String title, ZonedDateTime start) {
        Event event = new Event();
        event.setTitle(title);
        event.setOrganizer(club);
        event.setDateTime(start.toInstant());
        event.setEndTime(start.toInstant().plus(Duration.ofHours(1)));
        // Long ago, so it is nobody's new event unless a test says so.
        event.setCreatedAt(Instant.parse("2026-01-01T00:00:00Z"));
        return eventRepository.save(com.campusvibe.event.EventFixtures.withSlug(event));
    }

    private void addedAt(Event event, ZonedDateTime when) {
        event.setCreatedAt(when.toInstant());
        eventRepository.save(com.campusvibe.event.EventFixtures.withSlug(event));
    }

    private void going(User user, Event event) {
        jdbcTemplate.update("INSERT INTO user_event_rsvps (user_id, event_id) VALUES (?, ?)",
                user.getId(), event.getId());
    }

    private void follows(User user, Club club) {
        jdbcTemplate.update("INSERT INTO user_followed_clubs (user_id, club_id) VALUES (?, ?)",
                user.getId(), club.getId());
    }

    /** Through the endpoint the settings page uses. */
    private void saveSwitches(User user, String off) throws Exception {
        Map<String, Object> switches = new java.util.HashMap<>();
        for (String name : List.of("eventReminders", "clubAnnouncements", "weeklyDigest",
                "newFollowerEvents", "productNews")) {
            switches.put(name, !name.equals(off));
        }
        mockMvc.perform(put("/api/v1/users/me/notification-preferences")
                        .header("Authorization", bearer(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(switches)))
                .andExpect(status().isOk());
    }
}
