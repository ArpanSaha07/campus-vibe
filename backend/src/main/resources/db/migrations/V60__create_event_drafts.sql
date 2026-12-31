-- Events a club is still working on. A table of their own, like club proposals
-- (ADR-005), so that nothing that reads events can show one by mistake (ADR-038).
-- `fields` holds the form as it was left, because a draft may have no date yet.

CREATE TABLE event_drafts (
    id         BIGSERIAL PRIMARY KEY,
    club_id    TEXT NOT NULL REFERENCES clubs (id) ON UPDATE CASCADE ON DELETE CASCADE,
    fields     JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_event_drafts_club ON event_drafts (club_id, updated_at DESC);

-- In order; the first is the banner, as in event_images.
CREATE TABLE event_draft_images (
    draft_id   BIGINT NOT NULL REFERENCES event_drafts (id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL,
    url        TEXT NOT NULL,
    PRIMARY KEY (draft_id, sort_order)
);
