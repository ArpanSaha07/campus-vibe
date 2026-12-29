-- Passwords are gone (ADR-031), so a LOCAL account now means *joined with an
-- emailed code* and has none. V10 required one.
--
-- The column and its old hashes stay for one release, so the previous version of
-- the application can still be redeployed. A later migration drops both.

ALTER TABLE users DROP CONSTRAINT users_password_matches_provider;

ALTER TABLE users
	ADD CONSTRAINT users_google_has_no_password CHECK (
		auth_provider <> 'GOOGLE' OR password IS NULL
	);
