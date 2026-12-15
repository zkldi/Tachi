import { MakeAction } from "#lib/actions/actions";
import DB from "#services/pg/db";
import { Random20Hex } from "#utils/misc";
import { ExpectedErr } from "bliss";

export const ACTION_CreateOAuth2AuthCode = MakeAction(
	"CREATE_OAUTH2_AUTH_CODE",
	async (taker, { clientID }) => {
		const client = await DB.selectFrom("priv_api_client")
			.select("redirect_uri")
			.where("client_id", "=", clientID)
			.limit(1)
			.executeTakeFirst();

		if (!client?.redirect_uri) {
			throw new ExpectedErr(400, "This client does not support OAuth flows.");
		}

		const code = Random20Hex();
		const createdOn = Date.now();

		await DB.insertInto("priv_oauth2_auth_token")
			.values({
				token: code,
				user_id: taker.acct.id,
				client_id: clientID,
				redirect_uri: client.redirect_uri,
				created_on: new Date(createdOn).toISOString(),
			})
			.execute();

		return {
			code,
			userID: taker.acct.id,
			createdOn,
		};
	},
);
