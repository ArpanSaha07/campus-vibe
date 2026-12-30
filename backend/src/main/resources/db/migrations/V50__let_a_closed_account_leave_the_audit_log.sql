-- Closing an account deletes everything about the person (ADR-035), and the
-- audit log copies names and addresses on purpose (V17).
--
-- The log stays append-only with one exception: a transaction that has said it
-- is erasing a person may change who an entry names. Never what happened, to
-- which club or when, and never by deleting the entry.
CREATE OR REPLACE FUNCTION refuse_club_audit_log_mutation()
	RETURNS TRIGGER AS $$
BEGIN
	IF TG_OP = 'UPDATE'
	   AND current_setting('campusvibe.erasing_account', TRUE) = 'on'
	   AND (NEW.id, NEW.club_id, NEW.action, NEW.entity_type, NEW.entity_id, NEW.created_at)
	       IS NOT DISTINCT FROM
	       (OLD.id, OLD.club_id, OLD.action, OLD.entity_type, OLD.entity_id, OLD.created_at)
	THEN
		RETURN NEW;
	END IF;

	RAISE EXCEPTION 'club_audit_logs is append-only (attempted %)', TG_OP
		USING HINT = 'Audit history cannot be edited or deleted. See governance section 22.';
END;
$$ LANGUAGE plpgsql;
