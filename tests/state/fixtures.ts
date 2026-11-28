import { createGrid, hEdge, vEdge } from "@/core/grid";
import { cellLineCount } from "@/core/rules";
import { stringifyClues, stringifySolution } from "@/core/serialize";
import { EdgeState, type Clue, type Puzzle } from "@/core/types";

/**
 * 테스트용 5×5 퍼즐: 칸 (1..3, 1..3) 사각형 경계가 정답 루프이고 모든 칸에 힌트가 있다.
 * (store 테스트는 유일해 여부와 무관하므로 생성기 없이 직접 만든다)
 */
export function makePuzzle(id = "5x5-easy-test"): Puzzle {
  const n = 5;
  const grid = createGrid(n);
  const sol = new Uint8Array(grid.edgeCount);
  for (let i = 1; i <= 3; i++) {
    sol[hEdge(grid, 1, i)] = EdgeState.Line;
    sol[hEdge(grid, 4, i)] = EdgeState.Line;
    sol[vEdge(grid, i, 1)] = EdgeState.Line;
    sol[vEdge(grid, i, 4)] = EdgeState.Line;
  }
  const clues: Clue[] = [];
  for (let cell = 0; cell < grid.cellCount; cell++) {
    clues.push(cellLineCount(grid, sol, cell) as Clue);
  }
  return {
    id,
    rows: n,
    cols: n,
    difficulty: "easy",
    clues: stringifyClues(clues, grid),
    solution: stringifySolution(sol),
    seed: 1,
    generatorVersion: 1,
  };
}

/** 정답 선이 있는 변 인덱스 목록 */
export function solutionEdges(puzzle: Puzzle): number[] {
  const out: number[] = [];
  for (let i = 0; i < puzzle.solution.length; i++) if (puzzle.solution[i] === "1") out.push(i);
  return out;
}

/** 정답이 아닌 변 하나 */
export function nonSolutionEdge(puzzle: Puzzle): number {
  return puzzle.solution.indexOf("0");
}
