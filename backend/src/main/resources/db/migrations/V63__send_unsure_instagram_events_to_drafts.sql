-- The import no longer creates clubs (ADR-042). An event it cannot place, or
-- cannot complete, becomes a draft for somebody to finish. A draft without a
-- club waits for a platform admin, so only an imported one may have none.
ALTER TABLE event_drafts
    ALTER COLUMN club_id DROP NOT NULL,
    -- The account it was read from, without @. NULL for a draft a club wrote.
    ADD COLUMN source_handle TEXT NULL,
    ADD COLUMN source_url TEXT NULL,
    ADD COLUMN source_story_url TEXT NULL,
    ADD COLUMN source_story_expires_at TIMESTAMPTZ NULL,
    -- What somebody has to check, in words, one entry each.
    ADD COLUMN review_reasons JSONB NOT NULL DEFAULT '[]',
    ADD CONSTRAINT event_drafts_only_imports_lack_a_club
        CHECK (club_id IS NOT NULL OR source_handle IS NOT NULL),
    -- They reach an href, as on events (V39).
    ADD CONSTRAINT event_drafts_source_url_https
        CHECK (source_url IS NULL OR source_url LIKE 'https://%'),
    ADD CONSTRAINT event_drafts_source_story_url_https
        CHECK (source_story_url IS NULL OR source_story_url LIKE 'https://%');

CREATE INDEX idx_event_drafts_imported ON event_drafts (updated_at DESC) WHERE source_handle IS NOT NULL;

ALTER TABLE instagram_event_candidates
    -- Up to four {title, text} facts, for the event's Good to know.
    ADD COLUMN good_to_know JSONB NOT NULL DEFAULT '[]',
    -- The club it was matched to. NULL when that was not certain.
    ADD COLUMN club_id TEXT NULL REFERENCES clubs (id) ON UPDATE CASCADE ON DELETE SET NULL,
    ADD COLUMN draft_id BIGINT NULL UNIQUE REFERENCES event_drafts (id) ON DELETE SET NULL,
    DROP CONSTRAINT instagram_event_candidates_status_check,
    ADD CONSTRAINT instagram_event_candidates_status_check
        CHECK (status IN ('PENDING_REVIEW', 'DRAFTED', 'PUBLISHED', 'REJECTED', 'DUPLICATE'));

ALTER TABLE instagram_import_runs
    ADD COLUMN drafted INT NOT NULL DEFAULT 0;
