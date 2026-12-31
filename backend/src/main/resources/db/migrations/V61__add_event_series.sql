-- Events that repeat. Each date is an event of its own, with its own page and
-- its own people; the series only says that they belong together.

ALTER TABLE events
    ADD COLUMN series_id UUID,
    ADD COLUMN repeats TEXT,
    ADD CONSTRAINT events_repeats_check CHECK (repeats IN ('WEEKLY', 'BIWEEKLY', 'MONTHLY')),
    ADD CONSTRAINT events_series_has_a_rule CHECK ((series_id IS NULL) = (repeats IS NULL));

CREATE INDEX idx_events_series ON events (series_id, date_time) WHERE series_id IS NOT NULL;
