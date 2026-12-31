-- Two more emails a person can turn off, and how often a club's team hears.
-- The defaults are what an absent row means, so they agree with the initialisers
-- in NotificationPreferences.java.
--
-- team_update_frequency is what comes on top of the emails 24 and 2 hours before
-- an event, which everyone who has club_team_updates on gets.

ALTER TABLE user_notification_preferences
    ADD COLUMN event_changes BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN club_team_updates BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN team_update_frequency TEXT NOT NULL DEFAULT 'WEEKLY'
        CONSTRAINT ck_team_update_frequency
        CHECK (team_update_frequency IN ('BEFORE_EVENTS', 'WEEKLY', 'DAILY'));
