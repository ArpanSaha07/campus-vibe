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

    // ---------------------------------------------------------- registration

    @Test
    void whoeverAskedHearsAboutAnHourBeforeRegistrationOpens() {
        Event event = event("Ski day", WEDNESDAY_NOON.plusDays(10));
        registration(event, WEDNESDAY_NOON, WEDNESDAY_NOON.plusDays(5));
        reminded(uma, event);
        User registered = person("ben@campus.com");
        reminded(registered, event);
        going(registered, event);
        saved(person("sam@campus.com"), event);

        run(WEDNESDAY_NOON.minusMinutes(61));
        assertEquals(List.of(), mail().delivered());
        for (int minutes : List.of(-45, -30, 0, 15)) run(WEDNESDAY_NOON.plusMinutes(minutes));

        assertEquals("uma@campus.com", only().to());
        assertEquals("Registration opens at 12:00 PM: Ski day", only().subject());
        assertTrue(only().text().contains("It closes Mon, Jan 18 at 12:00 PM."), only().text());
    }

    @Test
    void registrationOpenedEarlyOrWithoutADateIsSaidAtOnce() {
        Event early = event("Ski day", WEDNESDAY_NOON.plusDays(10));
        registration(early, WEDNESDAY_NOON.plusHours(4), null);
        Event cleared = event("Trip", WEDNESDAY_NOON.plusDays(11));
        cleared.setTicketUrl("https://showpass.com/trip");
        cleared.setPrice("$20");
        registration(cleared, WEDNESDAY_NOON.plusHours(4), null);
        reminded(uma, early);
        reminded(uma, cleared);
        opensChanged(early, WEDNESDAY_NOON.minusDays(1), WEDNESDAY_NOON);
        opensChanged(cleared, null, WEDNESDAY_NOON);

        run(WEDNESDAY_NOON.plusMinutes(2));
        assertEquals(List.of(), mail().delivered(), "the club may still be editing");
        run(WEDNESDAY_NOON.plusMinutes(15));
        run(WEDNESDAY_NOON.plusMinutes(30));
        assertEquals(2, mail().delivered().size());
        assertEquals(java.util.Set.of("Registration is open: Ski day", "Tickets are on sale: Trip"), subjects());
    }

    @Test
    void aNewOpeningIsToldOnceToPeopleWhoHadTheOldOne() {
        Event event = event("Ski day", WEDNESDAY_NOON.plusDays(10));
        registration(event, WEDNESDAY_NOON.plusDays(1), null);
        reminded(uma, event);
        opensChanged(event, WEDNESDAY_NOON.plusDays(2), WEDNESDAY_NOON);
        User late = person("late@campus.com");
        reminded(late, event);
        jdbcTemplate.update("UPDATE user_registration_reminders SET created_at = ? WHERE user_id = ?",
                WEDNESDAY_NOON.plusMinutes(1).toOffsetDateTime(), late.getId());

        run(WEDNESDAY_NOON.plusMinutes(15));
        run(WEDNESDAY_NOON.plusMinutes(30));
        assertEquals("uma@campus.com", only().to());
        assertEquals("Registration now opens Fri, Jan 15 at 12:00 PM: Ski day", only().subject());

        mail().clear();
        run(WEDNESDAY_NOON.plusDays(2).minusMinutes(30));
        assertEquals(2, mail().delivered().size(), "and both again when it opens");
    }

    @Test
    void theLastCallIsOnlyForWhoAskedAndCanStillGetIn() {
        ZonedDateTime closes = WEDNESDAY_NOON.plusHours(24);
        Event open = event("Ski day", WEDNESDAY_NOON.plusDays(10));
        registration(open, WEDNESDAY_NOON.minusDays(3), closes);
        Event full = event("Full", WEDNESDAY_NOON.plusDays(10));
        full.setCapacity(1);
        registration(full, WEDNESDAY_NOON.minusDays(3), closes);
        Event brief = event("Brief", WEDNESDAY_NOON.plusDays(10));
        registration(brief, WEDNESDAY_NOON.minusHours(4), closes);
        User ben = person("ben@campus.com");
        going(ben, full);
        reminded(ben, open);
        going(ben, open);
        for (Event event : List.of(open, full, brief)) reminded(uma, event);
        saved(person("sam@campus.com"), open);

        run(WEDNESDAY_NOON);
        run(WEDNESDAY_NOON.plusMinutes(15));
        assertEquals("Registration closes Thu, Jan 14 at 12:00 PM: Ski day", only().subject());
        assertEquals("uma@campus.com", only().to());
    }

    @Test
    void datesThatOpenTogetherAreOneEmailAndTheSwitchStopsIt() throws Exception {
        String series = java.util.UUID.randomUUID().toString();
        for (int week = 1; week <= 3; week++) {
            Event date = event("Blitz night", WEDNESDAY_NOON.plusWeeks(week));
            registration(date, WEDNESDAY_NOON, null);
            jdbcTemplate.update("UPDATE events SET series_id = CAST(? AS uuid), repeats = 'WEEKLY' WHERE id = ?",
                    series, date.getId());
            reminded(uma, date);
        }
        mockMvc.perform(put("/api/v1/users/me/notification-preferences")
                        .header("Authorization", bearer(uma))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"registrationReminders\": false}"))
                .andExpect(status().isOk());
        run(WEDNESDAY_NOON.minusMinutes(30));
        assertEquals(List.of(), mail().delivered());

        jdbcTemplate.update("DELETE FROM user_notification_preferences");
        run(WEDNESDAY_NOON.minusMinutes(15));
        assertEquals("Registration opens at 12:00 PM: Blitz night", only().subject());
    }

    @Test
    void theTeamIsToldWhenTicketsGoOnSaleTomorrowWithoutALink() {
        makeClubOwner(chess, uma);
        for (String price : List.of("$20", "Free")) {
            Event event = event("Trip " + price, WEDNESDAY_NOON.plusDays(10));
            event.setPrice(price);
            registration(event, WEDNESDAY_NOON.plusHours(20), null);
        }
        run(WEDNESDAY_NOON);
        run(WEDNESDAY_NOON.plusMinutes(15));
        assertEquals("Add the ticket link: Trip $20", only().subject());
    }

    // --------------------------------------------------------------- changes

    @Test
    void everyoneWhoHadTheEventHearsOnceThatItMoved() {
        Event event = event("Blitz night", WEDNESDAY_NOON.plusDays(5));
        going(uma, event);
        User sam = person("sam@campus.com");
        saved(sam, event);
        person("ben@campus.com");
        User late = person("late@campus.com");
        going(late, event);
        jdbcTemplate.update("UPDATE user_event_rsvps SET created_at = ? WHERE user_id = ?",
                java.sql.Timestamp.from(WEDNESDAY_NOON.plusMinutes(1).toInstant()), late.getId());

        event.setLocation("Leacock");
        event.setRoom("132");
        event.setPlaceChangedAt(WEDNESDAY_NOON.toInstant());
        eventRepository.save(event);

        run(WEDNESDAY_NOON.plusMinutes(4));
        assertEquals(List.of(), mail().delivered(), "the club may still be editing");
        run(WEDNESDAY_NOON.plusMinutes(15));
        run(WEDNESDAY_NOON.plusMinutes(30));

        assertEquals(java.util.Set.of("uma@campus.com", "sam@campus.com"),
                mail().delivered().stream().map(OutgoingMail::to).collect(java.util.stream.Collectors.toSet()));
        assertEquals(2, mail().delivered().size());
        OutgoingMail email = mail().delivered().getFirst();
        assertEquals("New place: Blitz night", email.subject());
        assertTrue(email.text().contains("Leacock, 132"), email.text());
    }

    @Test
    void aChangeNobodyCouldBeToldOfInTimeIsDropped() {
        Event event = event("Blitz night", WEDNESDAY_NOON.plusDays(5));
        going(uma, event);
        event.setTimeChangedAt(WEDNESDAY_NOON.minusHours(7).toInstant());
        eventRepository.save(event);
        run(WEDNESDAY_NOON);
        assertEquals(List.of(), mail().delivered());
    }

    // -------------------------------------------------------- the club's team

    @Test
    void theTeamHearsHowManyAreComingADayAndTwoHoursBefore() {
        Event event = event("Blitz night", WEDNESDAY_NOON.plusHours(24));
        User ana = person("ana@campus.com");
        makeClubOwner(chess, uma);
        makeClubAdmin(chess, ana);
        // Uma and Ana run the club. The guests are not told.
        for (int i = 0; i < 3; i++) jdbcTemplate.update(
                "INSERT INTO user_event_rsvps (user_id, event_id) VALUES (?, ?)",
                createUser("Guest", "g" + i + "@campus.com", RoleName.ROLE_USER).getId(), event.getId());
        saved(ana, event);

        run(WEDNESDAY_NOON);
        run(WEDNESDAY_NOON.plusMinutes(15));
        assertEquals(2, mail().delivered().size());
        OutgoingMail dayBefore = mail().delivered().getFirst();
        assertEquals("Blitz night: 3 going", dayBefore.subject());
        assertTrue(dayBefore.text().contains("3 people are going and 1 saved it."), dayBefore.text());
        assertTrue(dayBefore.text().contains("/manage/chess/events/" + event.getId()), dayBefore.text());

        mail().clear();
        run(WEDNESDAY_NOON.plusHours(21));
        assertEquals(List.of(), mail().delivered(), "three hours before");
        run(WEDNESDAY_NOON.plusHours(22));
        run(WEDNESDAY_NOON.plusHours(23));
        assertEquals(2, mail().delivered().size());
    }

    @Test
    void howOftenASummaryComesIsEachPersonsChoice() throws Exception {
        ZonedDateTime mondayNine = SUNDAY_FIVE.plusDays(1).withHour(9);
        Event event = event("Blitz night", mondayNine.plusDays(4));
        User guest = createUser("Guest", "guest@campus.com", RoleName.ROLE_USER);
        going(guest, event);
        joinedAt(guest, event, mondayNine.minusDays(2));

        User weekly = person("weekly@campus.com");
        User daily = person("daily@campus.com");
        User before = person("before@campus.com");
        User off = person("off@campus.com");
        makeClubOwner(chess, weekly);
        for (User admin : List.of(daily, before, off)) makeClubAdmin(chess, admin);
        saveTeamSettings(daily, true, "DAILY");
        saveTeamSettings(before, true, "BEFORE_EVENTS");
        saveTeamSettings(off, false, "DAILY");

        run(mondayNine);
        run(mondayNine.plusMinutes(15));
        // The weekly digest may still be going out on Monday morning.
        List<OutgoingMail> summaries = mail().delivered().stream()
                .filter(sent -> sent.subject().startsWith("Your events")).toList();
        assertEquals(1, summaries.size(), () -> subjects().toString());
        OutgoingMail summary = summaries.getFirst();
        assertEquals("weekly@campus.com", summary.to());
        assertEquals("Your events: 1 new going this week", summary.subject());
        assertTrue(summary.text().contains("1 going (1 new), 0 saved"), summary.text());

        // Tuesday, after somebody joined on Monday evening.
        mail().clear();
        joinedAt(guest, event, mondayNine.plusHours(10));
        run(mondayNine.plusDays(1));
        assertEquals("daily@campus.com", only().to());

        mail().clear();
        run(mondayNine.plusDays(2));
        assertEquals(List.of(), mail().delivered(), "nothing new since yesterday");
    }

    @Test
    void aRepeatingEventIsOneEmailWhenItIsAddedAndWhenItMoves() {
        follows(uma, chess);
        String series = java.util.UUID.randomUUID().toString();
        for (int week = 1; week <= 3; week++) {
            Event date = event("Blitz night", WEDNESDAY_NOON.plusWeeks(week));
            jdbcTemplate.update("UPDATE events SET series_id = CAST(? AS uuid), repeats = 'WEEKLY' WHERE id = ?",
                    series, date.getId());
            addedAt(date, WEDNESDAY_FIVE.minusHours(1));
            saved(uma, date);
        }
        run(WEDNESDAY_FIVE);
        assertEquals("Chess Club: Blitz night", only().subject());

        mail().clear();
        jdbcTemplate.update("UPDATE user_saved_events SET created_at = NULL");
        jdbcTemplate.update("UPDATE events SET place_changed_at = ?",
                WEDNESDAY_NOON.plusDays(1).toOffsetDateTime());
        run(WEDNESDAY_NOON.plusDays(1).plusMinutes(15));
        run(WEDNESDAY_NOON.plusDays(1).plusMinutes(30));
        assertEquals("New place: Blitz night", only().subject());
        assertTrue(only().text().contains("on later dates"), only().text());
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

    private void registration(Event event, ZonedDateTime opens, ZonedDateTime closes) {
        eventRepository.save(event);
        jdbcTemplate.update("UPDATE events SET registration_opens_at = ?, registration_closes_at = ? WHERE id = ?",
                opens.toOffsetDateTime(), closes == null ? null : closes.toOffsetDateTime(), event.getId());
    }

    private void opensChanged(Event event, ZonedDateTime opens, ZonedDateTime when) {
        jdbcTemplate.update(
                "UPDATE events SET registration_opens_at = ?, registration_opens_changed_at = ? WHERE id = ?",
                opens == null ? null : opens.toOffsetDateTime(), when.toOffsetDateTime(), event.getId());
    }

    private void reminded(User user, Event event) {
        jdbcTemplate.update("INSERT INTO user_registration_reminders (user_id, event_id, created_at) VALUES (?, ?, ?)",
                user.getId(), event.getId(), WEDNESDAY_NOON.minusDays(7).toOffsetDateTime());
    }

    private void saved(User user, Event event) {
        jdbcTemplate.update("INSERT INTO user_saved_events (user_id, event_id, created_at) VALUES (?, ?, NULL)",
                user.getId(), event.getId());
    }

    private void joinedAt(User user, Event event, ZonedDateTime when) {
        jdbcTemplate.update("UPDATE user_event_rsvps SET created_at = ? WHERE user_id = ? AND event_id = ?",
                java.sql.Timestamp.from(when.toInstant()), user.getId(), event.getId());
    }

    private void saveTeamSettings(User user, boolean on, String frequency) throws Exception {
        mockMvc.perform(put("/api/v1/users/me/notification-preferences")
                        .header("Authorization", bearer(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "clubTeamUpdates", on, "teamUpdateFrequency", frequency))))
                .andExpect(status().isOk());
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
