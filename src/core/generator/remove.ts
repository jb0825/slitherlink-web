// 힌트 제거 (AGENTS.md §5.2-3, §5.3).
//
// 칸 순서를 무작위로 섞고 힌트를 하나씩 지워 본다. 지운 뒤에도 accept(유일성 + 난이도 조건)를 만족하면
// 지운 채로 두고, 아니면 되돌린다. accept는 지운 힌트 배열을 받는다(배열을 바꾸지 않아야 한다).

import type { Grid } from "../grid";
import type { Rng } from "../rng";
import { findSolutions, solveLogically, type TechniqueLevel } from "../solver";
import type { Clue } from "../types";

export type ClueAcceptor = (clues: readonly Clue[]) => boolean;

export interface RemoveOptions {
  /** 힌트 비율이 이 값 아래로 내려가는 제거는 하지 않는다 (기본 0 = 제한 없음) */
  minRatio?: number;
}

/** 제거를 마친 힌트 배열(새 배열)을 반환한다 */
export function removeClues(
  grid: Grid,
  clues: readonly Clue[],
  rng: Rng,
  accept: ClueAcceptor,
  options: RemoveOptions = {},
): Clue[] {
  const out = clues.slice();
  const minCount = Math.ceil((options.minRatio ?? 0) * grid.cellCount);
  let count = 0;
  for (const k of out) if (k !== null) count++;

  const order = rng.shuffle(Array.from({ length: grid.cellCount }, (_, i) => i));
  for (const cell of order) {
    if (count <= minCount) break;
    const prev = out[cell];
    if (prev === null) continue;
    out[cell] = null;
    if (accept(out)) count--;
    else out[cell] = prev;
  }
  return out;
}

/**
 * 해가 정확히 하나인지 탐색으로 확인한다. maxNodes를 넘으면 "확인 안 됨" = false (§6.1, §5.1).
 */
export function isUnique(grid: Grid, clues: readonly Clue[], maxNodes: number): boolean {
  const r = findSolutions({ grid, clues }, { limit: 2, maxNodes });
  return !r.aborted && r.count === 1;
}

/** 유일성만 보는 acceptor (난이도 무관) */
export function uniqueAcceptor(grid: Grid, maxNodes: number): ClueAcceptor {
  return (clues) => isUnique(grid, clues, maxNodes);
}

/**
 * 논리 풀이기가 해당 레벨 이하 기법만으로 끝까지 푸는가.
 * 논리 기법은 건전하므로(틀린 값을 정하지 않음, t2 테스트) 끝까지 풀리면 해는 유일하다.
 * 그래서 난이도 acceptor는 탐색 없이 유일성과 난이도를 함께 확인한다. 최종 검증(generate.ts)에서는
 * 탐색으로 해 개수 == 1을 한 번 더 확인한다.
 */
export function logicSolves(grid: Grid, clues: readonly Clue[], level: TechniqueLevel): boolean {
  return solveLogically({ grid, clues }, level).solved;
}

export function logicAcceptor(grid: Grid, level: TechniqueLevel): ClueAcceptor {
  return (clues) => logicSolves(grid, clues, level);
}
