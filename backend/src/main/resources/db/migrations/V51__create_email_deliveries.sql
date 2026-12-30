-- One row per email a person was due: a reminder, a day's new events, a week's
-- digest. The unique key is what stops the same email going out twice, also
-- when two servers overlap during a deploy: the row is claimed before sending.
--
-- dedupe_key names the thing the email is about: an event and its start, a day,
-- or the Sunday of a week. Sign-in codes and club notices are not recorded here.
CREATE TABLE IF NOT EXISTS email_deliveries (
	id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	user_id BIGINT NOT NULL,
	kind TEXT NOT NULL,
	dedupe_key TEXT NOT NULL,

	-- CLAIMED that never becomes SENT or FAILED is a server that stopped
	-- mid-send. It is left alone: the email may have gone out.
	status TEXT NOT NULL,
	attempts INTEGER NOT NULL DEFAULT 1,
	claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	sent_at TIMESTAMPTZ,

	CONSTRAINT uq_email_deliveries UNIQUE (user_id, kind, dedupe_key),
	CONSTRAINT ck_email_deliveries_status CHECK (status IN ('CLAIMED', 'SENT', 'FAILED')),
	CONSTRAINT fk_email_deliveries_user FOREIGN KEY (user_id)
		REFERENCES users(id)
		ON UPDATE CASCADE
		ON DELETE CASCADE
);
