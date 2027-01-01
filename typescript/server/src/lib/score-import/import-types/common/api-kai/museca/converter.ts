import type { DryScore } from "#lib/score-import/framework/common/types";
import type { ConverterFunction } from "#lib/score-import/import-types/common/types";
import type { Difficulties, Versions } from "tachi-common";
import type { GetEnumValue } from "tachi-common/types/metrics";

import {
	InternalFailure,
	InvalidScoreFailure,
	SongOrChartNotFoundFailure,
} from "#lib/score-import/framework/common/converter-failures";
import { ParseDateFromString } from "#lib/score-import/framework/common/score-utils";
import { FormatPrError } from "#utils/prudence";
import { FindChartOnInGameID } from "#utils/queries/charts";
import { FindSongOnID } from "#utils/queries/songs";
import { p } from "prudence";

import type { KaiContext, KaiMusecaScore } from "../types";

const PR_KAI_MUSECA_SCORE = {
	music_id: p.isPositiveInteger,
	version: p.is(1),
	append_version: p.isIn(1, 2),
	music_difficulty: p.isIn("GREEN", "RED", "YELLOW"),
	score: p.isBetween(0, 1_000_000),
	clear_type: p.isIn("CLEARED", "CONNECT_ALL", "FAILED", "PERFECT_CONNECT_ALL"),
	// score_grade
	max_combo: p.isPositiveInteger,
	judgments: {
		critical: p.isPositiveInteger,
		error: p.isPositiveInteger,
		near: p.isPositiveInteger,
	},
	// graficas
	// mission
	// critical_rate, seems to just be the score/100?
	timestamp: "string",
};

export function ConvertDifficulty(
	difficulty: KaiMusecaScore["music_difficulty"],
): Difficulties["museca"] {
	switch (difficulty) {
		case "GREEN":
			return "Green";
		case "YELLOW":
			return "Yellow";
		case "RED":
			return "Red";
		default:
			throw new InternalFailure(`Unknown difficulty ${difficulty}`);
	}
}

export function ConvertVersion(music_id: KaiMusecaScore["music_id"]): Versions["museca"] {
	if (music_id === 42 || music_id === 41 || music_id === 171) {
		return "1.5";
	} else {
		return "1.5-b";
	}
}

// Written to follow typescript/server/src/game-implementations/games/museca.ts
export function ResolveKaiLamp(
	clear_type: KaiMusecaScore["clear_type"],
	score: KaiMusecaScore["score"],
): GetEnumValue<"museca", "lamp"> {
	let parsedLamp: GetEnumValue<"museca", "lamp">;
	switch (clear_type) {
		case "CLEARED":
			parsedLamp = "CLEAR";
			break;
		case "CONNECT_ALL":
			parsedLamp = "CONNECT ALL";
			break;
		case "FAILED":
			parsedLamp = "FAILED";
			break;
		case "PERFECT_CONNECT_ALL":
			parsedLamp = "PERFECT CONNECT ALL";
			break;
		default:
			throw new InternalFailure(`Unknown clear_type ${clear_type}`);
	}

	if (score === 1_000_000) {
		parsedLamp = "PERFECT CONNECT ALL";
	} else if (score < 800_000) {
		parsedLamp = "FAILED";
	} else if (score >= 800_000 && parsedLamp === "FAILED") {
		parsedLamp = "CLEAR";
	}

	return parsedLamp;
}

export const ConvertAPIKaiMuseca: ConverterFunction<unknown, KaiContext> = async (
	data,
	context,
	importType,
	log,
) => {
	const err = p(data, PR_KAI_MUSECA_SCORE, {}, { allowExcessKeys: true });

	if (err) {
		throw new InvalidScoreFailure(FormatPrError(err));
	}

	const score = data as KaiMusecaScore;

	const difficulty = ConvertDifficulty(score.music_difficulty);
	// const version = ConvertVersion(score.music_id);

	const chart = await FindChartOnInGameID("museca", score.music_id, difficulty);

	if (!chart) {
		throw new SongOrChartNotFoundFailure(
			`Could not find chart with songID ${score.music_id} (${difficulty})`,
			importType,
			data,
			context,
		);
	}

	const song = await FindSongOnID("museca", chart.song.id);

	if (!song) {
		log.error(`Song-Chart desync with song ID ${chart.song.id} (museca).`);
		throw new InternalFailure(`Song-Chart desync with song ID ${chart.song.id} (museca).`);
	}

	const lamp = ResolveKaiLamp(score.clear_type, score.score);

	const timeAchieved = ParseDateFromString(score.timestamp);

	const dryScore: DryScore<"museca"> = {
		comment: null,
		game: "museca",
		importType,
		timeAchieved,
		service: context.service,
		scoreData: {
			score: score.score,
			lamp,
			judgements: {
				critical: score.judgments.critical,
				near: score.judgments.near,
				miss: score.judgments.error,
			},
			optional: {
				maxCombo: score.max_combo,
			},
		},
		scoreMeta: {},
	};

	return { song, chart, dryScore };
};
