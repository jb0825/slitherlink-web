// 사전 생성 문제 묶음 (AGENTS.md §5.5). 순수 모듈 — Node 스크립트(generate/verify-pack)와 앱이 함께 쓴다.
//
// 파일: public/packs/<N>-<difficulty>.json (예: 5-easy.json)
// 형식:
//   { "formatVersion": 1, "size": 5, "difficulty": "easy", "generatorVersion": 1, "puzzles": [Puzzle, ...] }
// 묶음 안의 퍼즐은 모두 §4.3 형식이며 크기·난이도가 묶음과 같다.

import { isDifficulty } from "./config";
import { GENERATOR_VERSION, puzzleId, verifyGenerated } from "./generator";
import { createGrid } from "./grid";
import { parseClues, parseSolution } from "./serialize";
import type { Difficulty, Puzzle } from "./types";

export const PACK_FORMAT_VERSION = 1;

export interface PuzzlePack {
  readonly formatVersion: number;
  readonly size: number;
  readonly difficulty: Difficulty;
  readonly generatorVersion: number;
  readonly puzzles: readonly Puzzle[];
}

/** 묶음 파일 이름 */
export function packFileName(size: number, difficulty: Difficulty): string {
  return `${size}-${difficulty}.json`;
}

export function createPack(
  size: number,
  difficulty: Difficulty,
  puzzles: readonly Puzzle[],
): PuzzlePack {
  return {
    formatVersion: PACK_FORMAT_VERSION,
    size,
    difficulty,
    generatorVersion: GENERATOR_VERSION,
    puzzles,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 퍼즐 하나의 형식 검사 (솔버 없이). 문제가 있으면 이유, 없으면 null.
 * 크기·난이도는 묶음 값과 같아야 한다.
 */
export function checkPuzzleShape(
  value: unknown,
  size: number,
  difficulty: Difficulty,
): string | null {
  if (!isRecord(value)) return "객체가 아님";
  const { id, rows, cols, clues, solution, seed, generatorVersion } = value;
  if (typeof id !== "string" || id === "") return "id 없음";
  if (rows !== size || cols !== size) return `크기 ${String(rows)}×${String(cols)} ≠ ${size}`;
  if (value.difficulty !== difficulty) return `난이도 ${String(value.difficulty)} ≠ ${difficulty}`;
  if (typeof seed !== "number" || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    return "seed가 32비트 부호 없는 정수가 아님";
  }
  if (id !== puzzleId(size, difficulty, seed)) return `id가 시드와 맞지 않음 (${id})`;
  if (typeof generatorVersion !== "number" || !Number.isInteger(generatorVersion)) {
    return "generatorVersion 없음";
  }
  if (!Array.isArray(clues) || !clues.every((l) => typeof l === "string")) return "clues 형식 오류";
  if (typeof solution !== "string") return "solution 형식 오류";
  try {
    const grid = createGrid(size);
    parseClues(clues, grid);
    parseSolution(solution, grid);
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
  return null;
}

/** 묶음 머리 정보 검사. 문제가 있으면 이유, 없으면 null */
function checkPackHeader(value: unknown): string | null {
  if (!isRecord(value)) return "묶음이 객체가 아님";
  if (value.formatVersion !== PACK_FORMAT_VERSION) {
    return `formatVersion ${String(value.formatVersion)} ≠ ${PACK_FORMAT_VERSION}`;
  }
  if (typeof value.size !== "number" || !Number.isInteger(value.size) || value.size < 2) {
    return "size 형식 오류";
  }
  if (!isDifficulty(value.difficulty)) return "difficulty 형식 오류";
  if (typeof value.generatorVersion !== "number") return "generatorVersion 없음";
  if (!Array.isArray(value.puzzles)) return "puzzles가 배열이 아님";
  return null;
}

/**
 * 앱에서 쓰는 가벼운 파싱 (솔버 없음). 머리 정보가 잘못됐거나 기대한 크기·난이도가 아니면 null.
 * 형식이 잘못된 퍼즐은 빼고 돌려준다. 유일해 검증은 빌드/CI의 verifyPack이 맡는다(§5.1).
 */
export function parsePack(value: unknown, size: number, difficulty: Difficulty): PuzzlePack | null {
  if (checkPackHeader(value) !== null) return null;
  const pack = value as unknown as PuzzlePack;
  if (pack.size !== size || pack.difficulty !== difficulty) return null;
  return {
    ...pack,
    puzzles: pack.puzzles.filter((p) => checkPuzzleShape(p, size, difficulty) === null),
  };
}

export interface PackVerifyResult {
  /** 검사한 퍼즐 수 */
  readonly count: number;
  /** "위치: 이유" 목록. 비어 있으면 통과 */
  readonly errors: readonly string[];
}

/**
 * 묶음 전체 재검증 (§5.1, §5.5). 각 퍼즐마다
 * 형식 → 정답이 규칙 만족 → 해 개수 == 1(탐색 상한 초과도 실패) → 해 == 저장된 정답 → 난이도 판정
 * 을 확인하고, 같은 id·같은 힌트·같은 정답 루프의 중복도 실패로 본다.
 */
export function verifyPack(value: unknown): PackVerifyResult {
  const header = checkPackHeader(value);
  if (header !== null) return { count: 0, errors: [`묶음: ${header}`] };
  const { size, difficulty, puzzles } = value as unknown as PuzzlePack;
  const errors: string[] = [];
  const ids = new Set<string>();
  const clueSets = new Set<string>();
  const solutions = new Set<string>();
  const grid = createGrid(size);

  puzzles.forEach((p, i) => {
    const where = `#${i}${isRecord(p) && typeof p.id === "string" ? ` (${p.id})` : ""}`;
    const shape = checkPuzzleShape(p, size, difficulty);
    if (shape !== null) {
      errors.push(`${where}: ${shape}`);
      return;
    }
    if (ids.has(p.id)) errors.push(`${where}: id 중복`);
    ids.add(p.id);
    const key = p.clues.join("/");
    if (clueSets.has(key)) errors.push(`${where}: 같은 힌트의 퍼즐이 이미 있음`);
    clueSets.add(key);
    if (solutions.has(p.solution)) errors.push(`${where}: 같은 정답 루프의 퍼즐이 이미 있음`);
    solutions.add(p.solution);

    const failure = verifyGenerated(
      grid,
      parseClues(p.clues, grid),
      parseSolution(p.solution, grid),
      difficulty,
    );
    if (failure !== null) errors.push(`${where}: 검증 실패 (${failure})`);
  });
  return { count: puzzles.length, errors };
}
