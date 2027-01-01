import type { KtLogger } from "#lib/log/log";
import type { integer } from "tachi-common";

import { GetImportTimestop } from "#lib/score-import/framework/common/timestop";
import { ParseKaiMuseca } from "#lib/score-import/import-types/common/api-kai/museca/parser";
import { GetKaiAuthGuaranteed } from "#utils/queries/auth";

export async function ParseEagMuseca(userID: integer, log: KtLogger) {
	const [authDoc, lastScoreTime] = await Promise.all([
		GetKaiAuthGuaranteed(userID, "EAG", log),
		GetImportTimestop(userID, "api/eag-museca"),
	]);

	return ParseKaiMuseca("EAG", authDoc, log, undefined, null, lastScoreTime);
}
