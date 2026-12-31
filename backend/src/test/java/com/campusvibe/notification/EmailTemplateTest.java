package com.campusvibe.notification;

import com.campusvibe.mail.AppMailProperties;
import com.campusvibe.mail.OutgoingMail;
import com.campusvibe.notification.EmailTemplate.Content;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class EmailTemplateTest {

    private static final EventLine SKI = new EventLine(7, "ski-day-abc123", "Ski day at Tremblant",
            Instant.parse("2027-01-16T12:30:00Z"), "Roddick Gates", "Outing Club");
    private static final EventLine NO_PLACE = new EventLine(8, "blitz-night-def456", "Blitz night",
            Instant.parse("2027-01-15T00:00:00Z"), " ", "Chess Club");

    private final EmailTemplate template = new EmailTemplate(
            new AppMailProperties("no-reply@example.com", "https://example.com"),
            new NotificationProperties(true, List.of(), "1 Test Street, Montreal", "",
                    ZoneId.of("America/Toronto"), Duration.ZERO),
            new UnsubscribeTokens("test"));

    private OutgoingMail send(Content content) {
        return template.notification("sam@example.com", 42, EmailKind.CLUB_EVENTS, "Why you get this.", content);
    }

    @Test
    void anEmailAboutOneEventLeadsWithItsTitleDayAndPlace() {
        OutgoingMail mail = send(Content.about(SKI, "Reminder", "See you at"));

        assertTrue(mail.text().startsWith("See you at\nSki day at Tremblant\n"), mail.text());
        assertTrue(mail.html().contains("Saturday, January 16"), mail.html());
        assertTrue(mail.html().contains("7:30 AM"));
        assertTrue(mail.html().contains("Roddick Gates"));
        assertTrue(mail.html().contains("https://example.com/events/ski-day-abc123"));
    }

    @Test
    void anEventWithNoPlaceSaysWhereToLook() {
        assertTrue(send(Content.about(NO_PLACE, "Reminder", "See you at")).html()
                .contains("See the event for the place"));
    }

    @Test
    void everyListedEventIsALink() {
        OutgoingMail mail = send(Content.list("Two", "New from your clubs", "Intro.", List.of(NO_PLACE, SKI)));

        assertTrue(mail.html().contains("https://example.com/events/ski-day-abc123"));
        assertTrue(mail.html().contains("https://example.com/events/blitz-night-def456"));
        assertTrue(mail.html().contains("Outing Club · Roddick Gates"));
        assertFalse(mail.text().contains("Chess Club ·"), mail.text());
    }

    @Test
    void picturesAreOnlyDecorationAndTheLogoHasAName() {
        String html = send(Content.about(SKI, "Reminder", "See you at")).html();

        assertEquals(2, html.split("<img ", -1).length - 1);
        assertTrue(html.contains("alt=\"CampusVibe\""));
    }
}
