// 도메인 타입 (AGENTS.md §2, §4).

/** 난이도: 쉬움(기본 기법만) / 어려움(고급 기법 필요) — §5.3 */
export type Difficulty = "easy" | "hard";

/** 변 상태 (§4.2). 직렬화 시 숫자 값 그대로 0/1/2 문자로 쓴다. */
export enum EdgeState {
  Empty = 0,
  Line = 1,
  Cross = 2,
}

/** 변 상태 배열. 인덱스는 grid.ts의 1차원 변 인덱스(가로 변 → 세로 변). */
export type EdgeStates = Uint8Array;

/** 칸 힌트. null = 힌트 없음 */
export type Clue = 0 | 1 | 2 | 3 | null;

/** 퍼즐 진행 상태 (§3.4, §3.5, §11.2) */
export type PuzzleStatus = "playing" | "cleared" | "revealed";

/** 퍼즐 JSON 형식 (§4.3) */
export interface Puzzle {
  /** 예: "10x10-hard-000123" */
  id: string;
  rows: number;
  cols: number;
  difficulty: Difficulty;
  /** 행 단위 문자열. "0"~"3" = 힌트, "." = 힌트 없음. 길이 rows, 각 문자열 길이 cols */
  clues: string[];
  /** 정답 변. 가로 변 → 세로 변 순서 0/1 문자열 */
  solution: string;
  seed: number;
  generatorVersion: number;
}

/** 힌트 칸 상태 (§3.3) */
export type ClueStatus = "default" | "satisfied" | "error";
