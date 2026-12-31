-- The Google place a club picked for its event, so the event page can link to
-- exactly that place. Null when the club typed the place itself. The name and
-- the address stay in location and address, where the club can change them.

ALTER TABLE events ADD COLUMN place_id TEXT;
