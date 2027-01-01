-- CUSTOM: a repeating event whose dates the club picked itself.

ALTER TABLE events
    DROP CONSTRAINT events_repeats_check,
    ADD CONSTRAINT events_repeats_check CHECK (repeats IN ('WEEKLY', 'BIWEEKLY', 'MONTHLY', 'CUSTOM'));
