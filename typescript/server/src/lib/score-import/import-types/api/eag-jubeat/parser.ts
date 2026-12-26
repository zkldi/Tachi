import type { KtLogger } from "#lib/log/log";
import type { integer } from "tachi-common";

import { GetImportTimestop } from "#lib/score-import/framework/common/timestop";
import { ParseKaiJubeat } from "#lib/score-import/import-types/common/api-kai/jubeat/parser";
import { GetKaiAuthGuaranteed } from "#utils/queries/auth";

export async function ParseEagJubeat(userID: integer, log: KtLogger) {
	const [authDoc, lastScoreTime] = await Promise.all([
		GetKaiAuthGuaranteed(userID, "EAG", log),
		GetImportTimestop(userID, "api/eag-jubeat"),
	]);

	return ParseKaiJubeat("EAG", authDoc, log, undefined, null, lastScoreTime);
}
