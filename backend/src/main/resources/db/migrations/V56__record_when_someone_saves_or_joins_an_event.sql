-- When a person said they are going, or saved an event. A club sees how many
-- are new, and a change to an event is only told to people who already had it.
--
-- Rows from before this have no time, because nobody recorded one: null means
-- unknown, never now. That is why the default is set after the column.

ALTER TABLE user_event_rsvps ADD COLUMN created_at TIMESTAMPTZ;
ALTER TABLE user_event_rsvps ALTER COLUMN created_at SET DEFAULT NOW();

ALTER TABLE user_saved_events ADD COLUMN created_at TIMESTAMPTZ;
ALTER TABLE user_saved_events ALTER COLUMN created_at SET DEFAULT NOW();
