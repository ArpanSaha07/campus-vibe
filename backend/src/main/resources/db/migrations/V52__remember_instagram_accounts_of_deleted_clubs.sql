-- When a platform admin deletes a club, its Instagram account stays in the
-- ranked list. Unlinked and unmarked, the next import would find an event there
-- and create the club again (InstagramPublishService.clubFor), undoing the
-- delete within hours.
--
-- Set means: not checked by any run, and no club is made for it. Cleared when a
-- club connects the account from its dashboard. See ADR-036.
ALTER TABLE instagram_sources
	ADD COLUMN IF NOT EXISTS club_deleted_at TIMESTAMPTZ NULL;
