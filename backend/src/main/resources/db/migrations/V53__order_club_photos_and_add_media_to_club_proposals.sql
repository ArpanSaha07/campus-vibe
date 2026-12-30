-- Lets a club proposal carry a logo, photos and a wish to be promoted, and gives
-- a club's photos a stored order.
--
-- The first photo now goes across the top of the club page, so the order is
-- data. As with event_images (V34), it was only the physical order of the rows.

ALTER TABLE club_images ADD COLUMN sort_order INTEGER;

UPDATE club_images ci
SET sort_order = ordered.position
FROM (
    SELECT ctid AS row_id,
           ROW_NUMBER() OVER (PARTITION BY club_id ORDER BY ctid) - 1 AS position
    FROM club_images
) ordered
WHERE ci.ctid = ordered.row_id;

ALTER TABLE club_images ALTER COLUMN sort_order SET NOT NULL;
ALTER TABLE club_images DROP CONSTRAINT club_images_pkey;
ALTER TABLE club_images ADD CONSTRAINT club_images_pkey PRIMARY KEY (club_id, sort_order);

-- Object keys, held only while the proposal is pending: approving hands them to
-- the club, rejecting deletes them. featured is what the requester asked for;
-- approving does not grant it.
ALTER TABLE club_creation_requests
    ADD COLUMN logo TEXT,
    ADD COLUMN featured BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE club_creation_request_images (
    request_id BIGINT  NOT NULL REFERENCES club_creation_requests(id)
                       ON UPDATE CASCADE ON DELETE CASCADE,
    sort_order INTEGER NOT NULL,
    url        TEXT    NOT NULL,
    PRIMARY KEY (request_id, sort_order)
);
