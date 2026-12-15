import { MakeAnonAction } from "#lib/actions/actions";
import { HashPassword } from "#lib/auth/auth";
import DB from "#services/pg/db";
import { GetTimeXHoursAgo } from "#utils/misc";
import { ISO8601ToUnixMilliseconds } from "#utils/time";
import { ExpectedErr, log } from "bliss";
import { sql } from "kysely";

export const ANON_ACTION_ResetPassword = MakeAnonAction(
	"RESET_PASSWORD",
	async (_taker, { "!password": password, code }) => {
		const userID = await DB.transaction().execute(async (txn) => {
			const deleted = await txn
				.deleteFrom("priv_password_reset_token")
				.where("token", "=", code)
				.returning(["user_id", "created_on"])
				.executeTakeFirst();

			if (!deleted) {
				throw new ExpectedErr(404, "Invalid reset code.");
			}

			if (ISO8601ToUnixMilliseconds(deleted.created_on) < GetTimeXHoursAgo(24)) {
				throw new ExpectedErr(400, "Reset code has expired. Please request a new one.");
			}

			const hashedPassword = await HashPassword(password);
			await txn
				.updateTable("priv_account_credential")
				.set({ password: hashedPassword })
				.where("user_id", "=", deleted.user_id)
				.execute();
			await txn
				.updateTable("account")
				.set({ auth_version: sql`auth_version + 1` })
				.where("id", "=", deleted.user_id)
				.execute();
			await txn.deleteFrom("priv_api_token").where("user_id", "=", deleted.user_id).execute();

			return deleted.user_id;
		});

		log.info(`User ${userID} reset their password.`);

		return {
			userID,
		};
	},
);
