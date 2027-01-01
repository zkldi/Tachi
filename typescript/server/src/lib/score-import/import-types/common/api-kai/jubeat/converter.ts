import type { DryScore } from "#lib/score-import/framework/common/types";
import type { ConverterFunction } from "#lib/score-import/import-types/common/types";
import type { ChartDocument, Difficulties, Versions } from "tachi-common";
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

import type { KaiContext, KaiJubeatScore } from "../types";

const PR_KAI_JUBEAT_SCORE = {
	version_played: "string", // Some examples of how it's structured: "11:0" & "11:1"
	music_id: p.isPositiveInteger,
	music_difficulty: p.isIn("ADVANCED", "BASIC", "EXTREME"),
	score: p.isBoundedInteger(0, 1_000_000),
	combo: p.isPositiveInteger,
	music_rate: p.nullable(p.isBetween(0, 120)),
	hardmode: "boolean",

	clear_flags: {
		all_yellow: "boolean",
		cleared: "boolean",
		excellent: "boolean",
		full_combo: "boolean",
		nearly_excellent: "boolean",
		nearly_full_combo: "boolean",
		no_gray: "boolean",
	},

	judgments: {
		good: p.isPositiveInteger,
		great: p.isPositiveInteger,
		miss: p.isPositiveInteger,
		perfect: p.isPositiveInteger,
		poor: p.isPositiveInteger,
	},

	music_bar: "string",

	// random_type: p.isIn("OFF", "ON"),
	// random_pattern: "string", // Can sometimes return null, not like it's being used at the moment

	timestamp: "string",
};

export function ConvertVersion(version: string): Versions["jubeat"] {
	const [major, minor] = version.split(":").map((v) => parseInt(v, 10));

	if (isNaN(major)) {
		throw new InvalidScoreFailure(`Invalid version string: ${version}`);
	}

	if (major === 11 && minor === 1) {
		return "beyond";
	}
	if (major === 11 && minor === 0) {
		return "ave";
	}

	// Unfortuantely guesses for now
	switch (major) {
		case 9:
			return "festo";
		case 8:
			return "clan";
		case 7:
			return "qubell";
		case 6:
			return "prop";
		case 5:
			return "saucer";
		case 4:
			return "copious";
		case 3:
			return "knit";
		case 2:
			return "ripples";
		case 1:
			return "jubeat";
		default:
			throw new InvalidScoreFailure(`Unknown version string: ${version}`);
	}
}

export function ConvertDifficulty(
	difficulty: KaiJubeatScore["music_difficulty"],
	hard_mode: boolean,
): Difficulties["jubeat"] {
	switch (difficulty) {
		case "BASIC":
			return `${hard_mode ? "HARD " : ""}BSC`;
		case "ADVANCED":
			return `${hard_mode ? "HARD " : ""}ADV`;
		case "EXTREME":
			return `${hard_mode ? "HARD " : ""}EXT`;
		default:
			throw new InvalidScoreFailure(`Invalid difficulty: ${difficulty}`);
	}
}

export function ResolveKaiLamp(
	clear_flags: KaiJubeatScore["clear_flags"],
): GetEnumValue<"jubeat", "lamp"> {
	if (clear_flags.excellent) {
		return "EXCELLENT";
	} else if (clear_flags.full_combo) {
		return "FULL COMBO";
	} else if (clear_flags.cleared === true) {
		return "CLEAR";
	} else if (clear_flags.cleared === false) {
		return "FAILED";
	}

	throw new InvalidScoreFailure(`Invalid clear_flags: ${JSON.stringify(clear_flags)}`);
}

export function ConvertMusicBar(music_bar: string): number[] {
	return music_bar.split("").map(Number);
}

export function CalculateMusicRate(score: KaiJubeatScore, maxComboCount: number): number {
	if (score.music_rate !== null) {
		return score.music_rate;
	}

	// If music_rate is null, we can calculate it ourselves
	const weightedJudgments =
		20 * score.judgments.perfect + 4 * score.judgments.great + score.judgments.good;
	const tenths = Math.floor(
		(weightedJudgments * (score.hardmode ? 120 : 100)) / (2 * maxComboCount),
	);

	return tenths / 10;
}

export const ConvertAPIKaiJubeat: ConverterFunction<unknown, KaiContext> = async (
	data,
	context,
	importType,
	log,
) => {
	const err = p(data, PR_KAI_JUBEAT_SCORE, {}, { allowExcessKeys: true });

	if (err) {
		throw new InvalidScoreFailure(FormatPrError(err));
	}

	const score = data as KaiJubeatScore;

	const version = ConvertVersion(score.version_played);
	const difficulty = ConvertDifficulty(score.music_difficulty, score.hardmode);

	const chart = (await FindChartOnInGameID(
		"jubeat",
		score.music_id,
		difficulty,
	)) as ChartDocument<"jubeat"> | null;

	if (!chart) {
		throw new SongOrChartNotFoundFailure(
			`Could not find chart with songID ${score.music_id} (${difficulty} - Version ${version})`,
			importType,
			data,
			context,
		);
	}

	const song = await FindSongOnID("jubeat", chart.song.id);

	if (!song) {
		log.error(`Song-Chart desync with song ID ${chart.song.id} (jubeat).`);
		throw new InternalFailure(`Song-Chart desync with song ID ${chart.song.id} (jubeat).`);
	}

	const lamp = ResolveKaiLamp(score.clear_flags);

	const timeAchieved = ParseDateFromString(score.timestamp);

	const musicBarArray = ConvertMusicBar(score.music_bar);

	const dryScore: DryScore<"jubeat"> = {
		comment: null,
		game: "jubeat",
		importType,
		timeAchieved,
		service: context.service,
		scoreData: {
			score: score.score,
			lamp,
			musicRate: CalculateMusicRate(score, chart.data.noteCount),
			judgements: {
				perfect: score.judgments.perfect,
				great: score.judgments.great,
				good: score.judgments.good,
				poor: score.judgments.poor,
				miss: score.judgments.miss,
			},
			optional: {
				maxCombo: score.combo,
				musicBar: musicBarArray,
			},
		},
		scoreMeta: {},
	};

	return { song, chart, dryScore };
};
