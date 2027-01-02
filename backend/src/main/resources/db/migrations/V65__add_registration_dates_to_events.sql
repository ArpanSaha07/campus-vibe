-- When people can register for an event, or buy its tickets. Both optional: null
-- for no opening date (open from the start) and no closing date (open until the
-- event is over). Whether it is open now is worked out on each read, never stored.

ALTER TABLE events
    ADD COLUMN registration_opens_at TIMESTAMPTZ,
    ADD COLUMN registration_closes_at TIMESTAMPTZ;

-- RegistrationWindow refuses this with a 400 first; this catches any other writer.
ALTER TABLE events
    ADD CONSTRAINT chk_events_registration_closes_after_it_opens
    CHECK (registration_closes_at > registration_opens_at);
