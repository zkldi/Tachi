import db from "#services/pg/db";
import { randomBytes } from "node:crypto";

const STATE_LIFETIME_MS = 10 * 60_000;

export async function CreateOAuthState(discordID: string): Promise<string> {
	const state = randomBytes(32).toString("hex");
	const now = new Date();

	await db
		.deleteFrom("priv_discord_oauth_state")
		.where("expires_at", "<", now.toISOString())
		.execute();
	await db
		.insertInto("priv_discord_oauth_state")
		.values({
			state,
			discord_id: discordID,
			expires_at: new Date(now.getTime() + STATE_LIFETIME_MS).toISOString(),
		})
		.execute();

	return state;
}

export async function ConsumeOAuthState(state: string): Promise<string | null> {
	const row = await db
		.deleteFrom("priv_discord_oauth_state")
		.where("state", "=", state)
		.where("expires_at", ">", new Date().toISOString())
		.returning("discord_id")
		.executeTakeFirst();

	return row?.discord_id ?? null;
}
