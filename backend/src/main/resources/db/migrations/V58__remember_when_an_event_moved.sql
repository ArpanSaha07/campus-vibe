-- When a club last changed an event's start, and its place. The notification job
-- tells the people who had the event before that. Null: never changed.

ALTER TABLE events
    ADD COLUMN time_changed_at TIMESTAMPTZ,
    ADD COLUMN place_changed_at TIMESTAMPTZ;
