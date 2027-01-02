package com.campusvibe.notification;

import java.util.Arrays;
import java.util.Optional;

/** An email somebody can switch off, and the switch that does it. */
public enum EmailKind {

    EVENT_REMINDER("event-reminders", "event_reminders", "event reminders"),
    CLUB_EVENTS("club-events", "new_follower_events", "new events from your clubs"),
    WEEKLY_DIGEST("weekly-digest", "weekly_digest", "the weekly digest"),
    EVENT_CHANGE("event-changes", "event_changes", "changes to your events"),
    CLUB_TEAM("club-team-updates", "club_team_updates", "updates about events you run"),
    REGISTRATION("registration-reminders", "registration_reminders", "registration reminders");

    /** Names the kind in an unsubscribe link. Links live for years: never rename one. */
    private final String slug;
    /** The column of user_notification_preferences. Goes into SQL, so only ever from here. */
    private final String column;
    private final String label;

    EmailKind(String slug, String column, String label) {
        this.slug = slug;
        this.column = column;
        this.label = label;
    }

    String slug() {
        return slug;
    }

    String column() {
        return column;
    }

    String label() {
        return label;
    }

    static Optional<EmailKind> fromSlug(String slug) {
        return Arrays.stream(values()).filter(kind -> kind.slug.equals(slug)).findFirst();
    }
}
