-- One row per signed-in browser (ADR-032).
--
-- The browser holds a random secret in an httpOnly cookie and this holds only
-- its hash, so a leaked database hands over no working session. Deleting a row
-- ends the session.

CREATE TABLE auth_sessions (
	id UUID PRIMARY KEY,
	user_id BIGINT NOT NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE,
	token_hash TEXT NOT NULL UNIQUE,
	-- Platform admins may only hold a GOOGLE session.
	method TEXT NOT NULL CHECK (method IN ('GOOGLE', 'EMAIL_CODE')),
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	expires_at TIMESTAMPTZ NOT NULL,
	-- Set by an ordinary sign-out. The row then issues nothing until the person
	-- chooses to continue; forgetting the device deletes the row instead.
	signed_out_at TIMESTAMPTZ NULL
);

CREATE INDEX idx_auth_sessions_user ON auth_sessions (user_id);
CREATE INDEX idx_auth_sessions_expires ON auth_sessions (expires_at);
