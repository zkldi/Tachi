import type { integer } from "tachi-common";

export interface KaiIIDXScore {
	music_id: integer;
	play_style: "DOUBLE" | "SINGLE";
	difficulty: "ANOTHER" | "BEGINNER" | "HYPER" | "LEGGENDARIA" | "NORMAL";
	version_played: integer;
	lamp: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
	ex_score: integer;

	// -1 => null
	miss_count: integer | null;

	fast_count: integer | null;
	slow_count: integer | null;
	timestamp: string;
}

export interface KaiSDVXScore {
	music_id: integer;
	music_difficulty: 0 | 1 | 2 | 3 | 4;
	played_version: integer;

	// 0 here is 'PLAYED'
	clear_type: 0 | 1 | 2 | 3 | 4;
	score: integer;
	max_chain: integer;
	critical: integer;
	near: integer;
	error: integer | null;
	early: integer | null;
	late: integer | null;
	gauge_type: 0 | 1 | 2 | 3;
	gauge_rate: integer;
	timestamp: string;
	exscore: integer | null;
}

export interface KaiMusecaScore {
	version: number;
	append_version: number;
	music_id: number;
	music_difficulty: "GREEN" | "RED" | "YELLOW";
	score: number;
	clear_type: "CLEARED" | "CONNECT_ALL" | "FAILED" | "PERFECT_CONNECT_ALL"; // PCA isn't yet a confirmed return from the API
	score_grade: number;
	max_combo: number;
	judgments: {
		critical: number;
		error: number;
		near: number;
	};
	graficas: Array<{
		grafica_id: number | null;
		level_after: number | null;
		level_before: number | null;
		slot: number;
	}>;
	mission: {
		completion_percentage: number;
		difficulty: "GREEN" | "RED" | "YELLOW";
		grafica_id: number;
	} | null;
	critical_rate: number;
	timestamp: string;
	_id: number;
}

export interface KaiContext {
	service: "EAG" | "FLO" | "MIN";
}
