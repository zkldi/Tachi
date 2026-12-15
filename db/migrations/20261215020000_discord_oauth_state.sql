CREATE TABLE priv_discord_oauth_state (
	state TEXT PRIMARY KEY,
	discord_id TEXT NOT NULL,
	expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX ON priv_discord_oauth_state (expires_at);
