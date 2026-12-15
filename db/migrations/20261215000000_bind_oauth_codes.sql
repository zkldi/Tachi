-- Authorization codes issued before this migration have no client binding.
DELETE FROM priv_oauth2_auth_token;

ALTER TABLE priv_oauth2_auth_token
	ADD COLUMN client_id TEXT NOT NULL,
	ADD COLUMN redirect_uri TEXT NOT NULL;
