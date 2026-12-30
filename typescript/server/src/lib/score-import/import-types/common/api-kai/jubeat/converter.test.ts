import { log } from "#lib/log/log";
import { InvalidScoreFailure } from "#lib/score-import/framework/common/converter-failures";
import DB from "#services/pg/db";
import {
	TestingJubeatEEAChartHard,
	TestingJubeatEEAChartRegular,
	TestingJubeatEEASong,
} from "#test-utils/test-data";
import deepmerge from "deepmerge";
import { beforeEach, describe, expect, it } from "vitest";

import {
	CalculateMusicRate,
	ConvertAPIKaiJubeat,
	ConvertDifficulty,
	ConvertMusicBar,
	ConvertVersion,
	ResolveKaiLamp,
} from "./converter";

const jubeatScore = {
	jubeat_id: 59267098,
	version_played: "11:0",
	music_id: 11000011,
	music_difficulty: "EXTREME",
	timestamp: "2024-06-23T17:37:48Z",
	score: 944614,
	combo: 250,
	music_rate: 86.2,
	hardmode: false,
	clear_flags: {
		cleared: true,
		full_combo: false,
		excellent: false,
		nearly_full_combo: false,
		nearly_excellent: false,
		no_gray: false,
		all_yellow: false,
	},
	judgments: {
		perfect: 586,
		great: 94,
		good: 17,
		poor: 2,
		miss: 3,
	},
	music_bar:
		"333333323223333222322122233323321332223222222222322232332333332132333333333223232323332233332233232222123222223233333333",
	random_type: "OFF",
	random_pattern: "81985529216486895",
	_id: 569869,
};

describe("ConvertVersion (KAI Jubeat)", () => {
	it("should convert version strings to the correct version", () => {
		expect(ConvertVersion("11:1")).toBe("beyond");
		expect(ConvertVersion("11:0")).toBe("ave");
		expect(ConvertVersion("9:0")).toBe("festo");
		expect(ConvertVersion("8:0")).toBe("clan");
		expect(ConvertVersion("7:0")).toBe("qubell");
		expect(ConvertVersion("6:0")).toBe("prop");
		expect(ConvertVersion("5:0")).toBe("saucer");
		expect(ConvertVersion("4:0")).toBe("copious");
		expect(ConvertVersion("3:0")).toBe("knit");
		expect(ConvertVersion("2:0")).toBe("ripples");
		expect(ConvertVersion("1:0")).toBe("jubeat");
		expect(() => ConvertVersion("0:0")).toThrowError(InvalidScoreFailure);
	});
});

describe("ConvertDifficulty (KAI Jubeat)", () => {
	it("should convert difficulty strings to the correct difficulty", () => {
		expect(ConvertDifficulty("BASIC", false)).toBe("BSC");
		expect(ConvertDifficulty("ADVANCED", false)).toBe("ADV");
		expect(ConvertDifficulty("EXTREME", false)).toBe("EXT");
		expect(ConvertDifficulty("BASIC", true)).toBe("HARD BSC");
		expect(ConvertDifficulty("ADVANCED", true)).toBe("HARD ADV");
		expect(ConvertDifficulty("EXTREME", true)).toBe("HARD EXT");
		expect(() => ConvertDifficulty("INVALID" as never, false)).toThrowError(
			InvalidScoreFailure,
		);
	});
});

describe("ResolveKaiLamp (KAI Jubeat)", () => {
	it("should resolve clear_flags to the correct lamp", () => {
		expect(
			ResolveKaiLamp({
				cleared: true,
				full_combo: true,
				excellent: true,
				nearly_full_combo: false,
				nearly_excellent: false,
				no_gray: true,
				all_yellow: true,
			}),
		).toBe("EXCELLENT");
		expect(
			ResolveKaiLamp({
				cleared: true,
				full_combo: true,
				excellent: false,
				nearly_full_combo: false,
				nearly_excellent: false,
				no_gray: true,
				all_yellow: false,
			}),
		).toBe("FULL COMBO");
		expect(
			ResolveKaiLamp({
				cleared: true,
				full_combo: false,
				excellent: false,
				nearly_full_combo: false,
				nearly_excellent: false,
				no_gray: false,
				all_yellow: false,
			}),
		).toBe("CLEAR");
		expect(
			ResolveKaiLamp({
				cleared: false,
				full_combo: false,
				excellent: false,
				nearly_full_combo: false,
				nearly_excellent: false,
				no_gray: false,
				all_yellow: false,
			}),
		).toBe("FAILED");
		expect(() =>
			ResolveKaiLamp({
				// cleared: false,
				full_combo: false,
				excellent: false,
				nearly_full_combo: false,
				nearly_excellent: false,
				no_gray: false,
				all_yellow: false,
			} as never),
		).toThrowError(InvalidScoreFailure);
	});
});

describe("ConvertMusicBar (KAI Jubeat)", () => {
	it("should convert music_bar strings to the correct array of numbers", () => {
		expect(
			ConvertMusicBar(
				"333333323223333222322122233323321332223222222222322232332333332132333333333223232323332233332233232222123222223233333333",
			),
		).toEqual([
			3, 3, 3, 3, 3, 3, 3, 2, 3, 2, 2, 3, 3, 3, 3, 2, 2, 2, 3, 2, 2, 1, 2, 2, 2, 3, 3, 3, 2,
			3, 3, 2, 1, 3, 3, 2, 2, 2, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 2, 2, 2, 3, 2, 3, 3, 2, 3,
			3, 3, 3, 3, 2, 1, 3, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 2, 3, 2, 3, 2, 3, 2, 3, 3, 3, 2,
			2, 3, 3, 3, 3, 2, 2, 3, 3, 2, 3, 2, 2, 2, 2, 1, 2, 3, 2, 2, 2, 2, 2, 3, 2, 3, 3, 3, 3,
			3, 3, 3, 3,
		]);
	});
});

describe("CalculateMusicRate (KAI Jubeat)", () => {
	it("returns the given music_rate when it is not null", () => {
		expect(CalculateMusicRate({ ...jubeatScore, music_rate: 120 } as never, 99999)).toBe(120);
	});

	it("calculates music_rate when it is null", () => {
		expect(CalculateMusicRate({ ...jubeatScore, music_rate: null } as never, 702)).toBe(86.2);
	});

	it("calculates 0% for a score with no judgments", () => {
		expect(
			CalculateMusicRate(
				{
					...jubeatScore,
					music_rate: null,
					judgments: { perfect: 0, great: 0, good: 0, poor: 702, miss: 0 },
				} as never,
				702,
			),
		).toBe(0);
	});

	it("calculates 100% for all-perfect normal play", () => {
		expect(
			CalculateMusicRate(
				{
					...jubeatScore,
					music_rate: null,
					hardmode: false,
					judgments: { perfect: 702, great: 0, good: 0, poor: 0, miss: 0 },
				} as never,
				702,
			),
		).toBe(100);
	});

	it("calculates 120% for all-perfect hard mode", () => {
		expect(
			CalculateMusicRate(
				{
					...jubeatScore,
					music_rate: null,
					hardmode: true,
					judgments: { perfect: 702, great: 0, good: 0, poor: 0, miss: 0 },
				} as never,
				702,
			),
		).toBe(120);
	});

	it("applies the 120% hard-mode multiplier", () => {
		expect(
			CalculateMusicRate({ ...jubeatScore, music_rate: null, hardmode: true } as never, 702),
		).toBe(103.5);
	});

	it("truncates the result to one decimal place", () => {
		expect(
			CalculateMusicRate(
				{
					...jubeatScore,
					music_rate: null,
					judgments: { perfect: 586, great: 94, good: 18, poor: 1, miss: 3 },
				} as never,
				702,
			),
		).toBe(86.2);
	});
});

async function seedEEA() {
	await DB.insertInto("song")
		.values({
			id: TestingJubeatEEASong.id,
			game_group: "jubeat",
			title: TestingJubeatEEASong.title,
			artist: TestingJubeatEEASong.artist,
			search_terms: TestingJubeatEEASong.searchTerms,
			alt_titles: TestingJubeatEEASong.altTitles,
			data: TestingJubeatEEASong.data,
			fts_document: "",
		})
		.execute();

	await DB.insertInto("chart")
		.values({
			id: TestingJubeatEEAChartRegular.chartID,
			legacy_id: TestingJubeatEEAChartRegular.chartID,
			game: "jubeat",
			song_id: TestingJubeatEEASong.id,
			difficulty: "EXT",
			level: TestingJubeatEEAChartRegular.level,
			level_num: TestingJubeatEEAChartRegular.levelNum,
			is_primary: TestingJubeatEEAChartRegular.isPrimary,
			versions: TestingJubeatEEAChartRegular.versions,
			data: TestingJubeatEEAChartRegular.data,
		})
		.execute();

	await DB.insertInto("chart")
		.values({
			id: TestingJubeatEEAChartHard.chartID,
			legacy_id: TestingJubeatEEAChartHard.chartID,
			game: "jubeat",
			song_id: TestingJubeatEEASong.id,
			difficulty: "HARD EXT",
			level: TestingJubeatEEAChartHard.level,
			level_num: TestingJubeatEEAChartHard.levelNum,
			is_primary: TestingJubeatEEAChartHard.isPrimary,
			versions: TestingJubeatEEAChartHard.versions,
			data: TestingJubeatEEAChartHard.data,
		})
		.execute();
}

describe("ConvertAPIKaiJubeat", () => {
	beforeEach(seedEEA);

	it("returns song, chart, and dryScore for valid input", async () => {
		const res = await ConvertAPIKaiJubeat(
			jubeatScore,
			{ service: "FLO" },
			"api/flo-jubeat",
			log,
		);

		expect(res.song).toMatchObject({ id: TestingJubeatEEASong.id });
		expect(res.chart).toMatchObject({
			difficulty: "EXT",
			data: { inGameID: 11000011 },
		});
		expect(res.dryScore).toStrictEqual({
			comment: null,
			game: "jubeat",
			importType: "api/flo-jubeat",
			timeAchieved: 1719164268000,
			service: "FLO",
			scoreData: {
				score: 944614,
				lamp: "CLEAR",
				musicRate: 86.2,
				judgements: {
					perfect: 586,
					great: 94,
					good: 17,
					poor: 2,
					miss: 3,
				},
				optional: {
					maxCombo: 250,
					musicBar: [
						3, 3, 3, 3, 3, 3, 3, 2, 3, 2, 2, 3, 3, 3, 3, 2, 2, 2, 3, 2, 2, 1, 2, 2, 2,
						3, 3, 3, 2, 3, 3, 2, 1, 3, 3, 2, 2, 2, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 2,
						2, 2, 3, 2, 3, 3, 2, 3, 3, 3, 3, 3, 2, 1, 3, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3,
						2, 2, 3, 2, 3, 2, 3, 2, 3, 3, 3, 2, 2, 3, 3, 3, 3, 2, 2, 3, 3, 2, 3, 2, 2,
						2, 2, 1, 2, 3, 2, 2, 2, 2, 2, 3, 2, 3, 3, 3, 3, 3, 3, 3, 3,
					],
				},
			},
			scoreMeta: {},
		});
	});

	it("throws when chart is missing", async () => {
		await expect(
			ConvertAPIKaiJubeat(
				deepmerge(jubeatScore, { music_id: 0 }),
				{ service: "FLO" },
				"api/flo-jubeat",
				log,
			),
		).rejects.toMatchObject({
			failureType: "SongOrChartNotFound",
			message: /Could not find chart with songID 0 \(jubeat - Version ave\)/u,
		});
	});

	it("rejects invalid music_id type", async () => {
		await expect(
			ConvertAPIKaiJubeat(
				deepmerge(jubeatScore, { music_id: "foo" }),
				{ service: "FLO" },
				"api/flo-jubeat",
				log,
			),
		).rejects.toMatchObject({
			message: expect.stringMatching(
				/music_id.*Expected a positive integer.*foo/iu,
			) as string,
		});
	});
});
