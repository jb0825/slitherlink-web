// 힌트 계산 (AGENTS.md §5.2-2).

import type { Grid } from "../grid";
import { cellLineCount } from "../rules";
import type { Clue, EdgeStates } from "../types";

/** 정답 루프로 모든 칸의 숫자(0~3)를 계산한다. 단일 루프 위에서는 4가 나올 수 없다 */
export function computeClues(grid: Grid, solution: EdgeStates): Clue[] {
  const clues: Clue[] = new Array(grid.cellCount);
  for (let cell = 0; cell < grid.cellCount; cell++) {
    const n = cellLineCount(grid, solution, cell);
    if (n > 3) throw new Error(`칸 ${cell}의 선 개수 ${n}: 단일 루프가 아님`);
    clues[cell] = n as Clue;
  }
  return clues;
}

/** 힌트가 있는 칸의 비율 (0~1) */
export function clueRatio(clues: readonly Clue[]): number {
  let n = 0;
  for (const k of clues) if (k !== null) n++;
  return clues.length === 0 ? 0 : n / clues.length;
}
