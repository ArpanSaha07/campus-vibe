-- People who asked to be told when registration for an event opens. Saving an
-- event is not enough to be emailed about it, so this is its own table.
CREATE TABLE user_registration_reminders (
    user_id    BIGINT      NOT NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE,
    event_id   BIGINT      NOT NULL REFERENCES events(id) ON UPDATE CASCADE ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, event_id)
);
CREATE INDEX idx_user_registration_reminders_event ON user_registration_reminders (event_id);

-- When a club last changed an opening that was still ahead, or put one back
-- ahead. The notification job tells the people who had asked before that.
ALTER TABLE events ADD COLUMN registration_opens_changed_at TIMESTAMPTZ;

-- The switch. An absent row means on, as in NotificationPreferences.java.
ALTER TABLE user_notification_preferences
    ADD COLUMN registration_reminders BOOLEAN NOT NULL DEFAULT TRUE;
