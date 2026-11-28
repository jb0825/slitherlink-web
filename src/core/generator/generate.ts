// 퍼즐 생성 공개 함수 (AGENTS.md §5.2, §5.3).
//
// 한 번의 시도:
//   1) 루프 만들기 → 2) 힌트 전부 계산 → 3) 난이도 조건을 지키며 힌트 제거 → 4) 최종 검증
// 최종 검증을 통과하지 못하면(어려움인데 기본 기법만으로 풀림 등) 같은 rng로 새 루프부터 다시 시작한다.
// rng는 시드 하나에서 이어지므로 같은 (크기, 난이도, 시드) → 항상 같은 퍼즐이다.

import { createGrid, type Grid } from "../grid";
import { createRng, normalizeSeed } from "../rng";
import { isSolved, sameLines } from "../rules";
import { stringifyClues, stringifySolution } from "../serialize";
import { findSolutions, solveLogically } from "../solver";
import type { Clue, Difficulty, EdgeStates, Puzzle } from "../types";
import { clueRatio, computeClues } from "./clues";
import { generateLoop } from "./loop";
import { logicAcceptor, removeClues } from "./remove";

/**
 * 생성 알고리즘 버전. 같은 시드의 결과가 바뀌는 변경(루프·제거 규칙, 난수 사용 순서, 솔버 기법)을 하면 올린다.
 */
export const GENERATOR_VERSION = 1;

/** 난이도별 힌트 비율 하한 (§5.3 참고값). 이 아래로는 지우지 않는다. 판정 기준이 우선이다 */
export const CLUE_RATIO_FLOOR: Record<Difficulty, readonly [number, number]> = {
  // 쉬움: 하한을 [0.45, 0.55]에서 뽑아 밀도가 높게 남도록 한다
  easy: [0.45, 0.55],
  // 어려움: 25% 아래로는 지우지 않는다
  hard: [0.25, 0.25],
};

/** 최종 검증 탐색 노드 상한. 논리로 풀리는 퍼즐은 루트에서 끝나므로(노드 1) 넉넉하다 */
export const VERIFY_MAX_NODES = 100_000;

export const DEFAULT_MAX_ATTEMPTS = 500;

export interface GenerateOptions {
  /** 새 루프로 다시 시작하는 최대 횟수. 넘으면 예외 (기본 500) */
  maxAttempts?: number;
}

export interface GenerateStats {
  /** 성공까지 만든 루프 수 (1 = 첫 시도에 성공) */
  attempts: number;
  /** 최종 힌트 비율 */
  clueRatio: number;
  /** 루프 안쪽 칸 비율 */
  fill: number;
}

export interface GenerateResult {
  puzzle: Puzzle;
  stats: GenerateStats;
}

/** 퍼즐 id: "10x10-hard-000123" 형식 (§4.3) */
export function puzzleId(size: number, difficulty: Difficulty, seed: number): string {
  return `${size}x${size}-${difficulty}-${String(normalizeSeed(seed)).padStart(6, "0")}`;
}

export type VerifyFailure =
  | "rules" // 정답 루프가 힌트·단일 루프 규칙을 만족하지 않음
  | "not-unique" // 해 개수 ≠ 1 또는 탐색 상한 초과
  | "solution-mismatch" // 유일해가 원래 루프와 다름
  | "difficulty"; // 난이도 조건 불만족

/**
 * 최종 검증 (§5.2-4): 해 개수 == 1, 난이도 판정 통과, 해 == 원래 루프.
 * 통과하면 null, 아니면 실패 이유. 문제 묶음 재검증(t4)에서도 쓴다.
 */
export function verifyGenerated(
  grid: Grid,
  clues: readonly Clue[],
  solution: EdgeStates,
  difficulty: Difficulty,
  maxNodes = VERIFY_MAX_NODES,
): VerifyFailure | null {
  if (!isSolved(grid, clues, solution)) return "rules";
  const search = findSolutions({ grid, clues }, { limit: 2, maxNodes });
  if (search.aborted || search.count !== 1) return "not-unique";
  if (!sameLines(search.solutions[0], solution)) return "solution-mismatch";
  const basic = solveLogically({ grid, clues }, "basic").solved;
  if (difficulty === "easy") return basic ? null : "difficulty";
  if (basic) return "difficulty";
  const advanced = solveLogically({ grid, clues }, "advanced");
  return advanced.solved && advanced.maxLevel === 2 ? null : "difficulty";
}

export function generatePuzzleDetailed(
  size: number,
  difficulty: Difficulty,
  seed: number,
  options: GenerateOptions = {},
): GenerateResult {
  if (!Number.isInteger(size) || size < 2) throw new RangeError(`잘못된 크기: ${size}`);
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const normalized = normalizeSeed(seed);
  const grid = createGrid(size);
  const rng = createRng(normalized);
  const level = difficulty === "easy" ? "basic" : "advanced";
  const accept = logicAcceptor(grid, level);
  const [floorLo, floorHi] = CLUE_RATIO_FLOOR[difficulty];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const loop = generateLoop(grid, rng);
    const full = computeClues(grid, loop.edges);
    const minRatio = floorLo + rng.next() * (floorHi - floorLo);
    const clues = removeClues(grid, full, rng, accept, { minRatio });
    if (verifyGenerated(grid, clues, loop.edges, difficulty) !== null) continue;

    const puzzle: Puzzle = {
      id: puzzleId(size, difficulty, normalized),
      rows: size,
      cols: size,
      difficulty,
      clues: stringifyClues(clues, grid),
      solution: stringifySolution(loop.edges),
      seed: normalized,
      generatorVersion: GENERATOR_VERSION,
    };
    return {
      puzzle,
      stats: { attempts: attempt, clueRatio: clueRatio(clues), fill: loop.area / grid.cellCount },
    };
  }
  throw new Error(
    `${size}×${size} ${difficulty} 시드 ${normalized}: ${maxAttempts}회 안에 생성 실패`,
  );
}

/**
 * 크기·난이도·시드로 퍼즐을 만든다. 해 개수 == 1, 난이도 통과, 정답 == 원래 루프를 확인한 퍼즐만 반환한다.
 */
export function generatePuzzle(
  size: number,
  difficulty: Difficulty,
  seed: number,
  options?: GenerateOptions,
): Puzzle {
  return generatePuzzleDetailed(size, difficulty, seed, options).puzzle;
}
