-- Lets an event say which room it is in, its street address and how to find it,
-- and carry a few short facts for people who come. All of it is optional.

ALTER TABLE events
    ADD COLUMN room TEXT,
    ADD COLUMN address TEXT,
    ADD COLUMN directions TEXT;

CREATE TABLE event_good_to_know (
    event_id   BIGINT  NOT NULL REFERENCES events(id)
                       ON UPDATE CASCADE ON DELETE CASCADE,
    sort_order INTEGER NOT NULL,
    title      TEXT    NOT NULL,
    body       TEXT    NOT NULL,
    PRIMARY KEY (event_id, sort_order)
);
