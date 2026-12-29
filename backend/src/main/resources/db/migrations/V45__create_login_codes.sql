-- One row per emailed sign-in code (ADR-031).
--
-- Keyed by address, not by user: when a new person asks for a code there is no
-- account yet, and none may exist until the code has been accepted. That is why
-- this is not another purpose on auth_tokens, whose user_id is NOT NULL.

CREATE TABLE login_codes (
	-- Random, and known only to the browser that asked. A code is redeemed
	-- against this id, so guessing codes for an address needs the id as well.
	id UUID PRIMARY KEY,
	email TEXT NOT NULL CHECK (email = lower(email)),
	-- HMAC with a server secret, never the code or a plain hash of it. There are
	-- only a million codes, so an unkeyed hash is reversed in milliseconds.
	code_hash TEXT NOT NULL,
	failed_attempts INTEGER NOT NULL DEFAULT 0,
	expires_at TIMESTAMPTZ NOT NULL,
	-- Set when the code is accepted, or when a newer one replaces it.
	closed_at TIMESTAMPTZ NULL,
	-- Set only when the accepted code belongs to an address with no account. It
	-- is what lets the name step create one, once.
	signup_token_hash TEXT NULL UNIQUE,
	signup_expires_at TIMESTAMPTZ NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Both the per-address hourly limit and replacing the previous code read this.
CREATE INDEX idx_login_codes_email_created ON login_codes (email, created_at);
