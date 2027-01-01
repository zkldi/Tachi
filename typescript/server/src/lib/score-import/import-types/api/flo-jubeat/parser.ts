import type { KtLogger } from "#lib/log/log";
import type { integer } from "tachi-common";

import { GetImportTimestop } from "#lib/score-import/framework/common/timestop";
import { ParseKaiJubeat } from "#lib/score-import/import-types/common/api-kai/jubeat/parser";
import { GetKaiAuthGuaranteed } from "#utils/queries/auth";

export async function ParseFloJubeat(userID: integer, log: KtLogger) {
	const [authDoc, lastScoreTime] = await Promise.all([
		GetKaiAuthGuaranteed(userID, "FLO", log),
		GetImportTimestop(userID, "api/flo-jubeat"),
	]);

	return ParseKaiJubeat("FLO", authDoc, log, undefined, null, lastScoreTime);
}
