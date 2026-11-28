// 솔버 테스트 공용 도구. 솔버와 독립된 완전 탐색으로 정답 개수를 센다.
//
// 격자 위의 모든 단순 루프는 "안쪽 칸 집합 S"의 경계와 일대일 대응한다(바깥은 S가 아님).
// 작은 격자(≤ 4×4, 칸 16개)는 2^16개 부분집합을 모두 확인해 루프 목록을 만든 뒤,
// 힌트와 맞는 루프 수를 세면 솔버와 독립적인 기준값이 된다.

import { createGrid, hEdge, vEdge, type Grid } from "@/core/grid";
import { cellLineCount, isSingleLoop } from "@/core/rules";
import { createEdgeStates } from "@/core/serialize";
import type { Rng } from "@/core/rng";
import { EdgeState, type Clue, type EdgeStates } from "@/core/types";

/** 칸 집합의 경계 변을 선으로 긋는다 */
export function boundaryOf(grid: Grid, inside: (r: number, c: number) => boolean): EdgeStates {
  const edges = createEdgeStates(grid);
  const isIn = (r: number, c: number) =>
    r >= 0 && r < grid.rows && c >= 0 && c < grid.cols && inside(r, c);
  for (let r = 0; r <= grid.rows; r++)
    for (let c = 0; c < grid.cols; c++)
      if (isIn(r - 1, c) !== isIn(r, c)) edges[hEdge(grid, r, c)] = EdgeState.Line;
  for (let r = 0; r < grid.rows; r++)
    for (let c = 0; c <= grid.cols; c++)
      if (isIn(r, c - 1) !== isIn(r, c)) edges[vEdge(grid, r, c)] = EdgeState.Line;
  return edges;
}

/** 문자열 그림("#" = 안쪽)으로 경계 루프 */
export function loopFromPicture(picture: string[]): { grid: Grid; edges: EdgeStates } {
  const grid = createGrid(picture.length, picture[0].length);
  return { grid, edges: boundaryOf(grid, (r, c) => picture[r][c] === "#") };
}

/** 선 배치로 모든 칸 힌트 계산 */
export function fullClues(grid: Grid, edges: EdgeStates): Clue[] {
  return Array.from({ length: grid.cellCount }, (_, i) => cellLineCount(grid, edges, i) as Clue);
}

export interface LoopCatalog {
  grid: Grid;
  loops: EdgeStates[];
  /** loops[i]의 칸별 선 개수 */
  counts: Uint8Array[];
}

/** rows×cols 격자의 모든 단순 루프 (칸 수 ≤ 20 권장) */
export function enumerateLoops(rows: number, cols: number): LoopCatalog {
  const grid = createGrid(rows, cols);
  const n = grid.cellCount;
  const loops: EdgeStates[] = [];
  const counts: Uint8Array[] = [];
  for (let mask = 1; mask < 1 << n; mask++) {
    const edges = boundaryOf(grid, (r, c) => ((mask >> (r * cols + c)) & 1) === 1);
    if (!isSingleLoop(grid, edges)) continue;
    loops.push(edges);
    counts.push(Uint8Array.from({ length: n }, (_, i) => cellLineCount(grid, edges, i)));
  }
  return { grid, loops, counts };
}

/** 완전 탐색 기준 해 개수 */
export function bruteCount(catalog: LoopCatalog, clues: readonly Clue[]): number {
  let total = 0;
  for (const cnt of catalog.counts) {
    let ok = true;
    for (let i = 0; i < clues.length; i++) {
      const k = clues[i];
      if (k !== null && cnt[i] !== k) {
        ok = false;
        break;
      }
    }
    if (ok) total++;
  }
  return total;
}

/**
 * 테스트용 무작위 루프: 안쪽 칸 집합을 한 칸씩 키우며 경계가 단일 루프인 상태만 유지한다.
 * (정식 생성기는 t3에서 만든다. 여기서는 솔버 검증용 정답 루프만 필요하다.)
 */
export function randomLoop(grid: Grid, rng: Rng, fill = 0.5): EdgeStates {
  const { rows, cols } = grid;
  const n = rows * cols;
  const inS = new Uint8Array(n);
  inS[rng.int(0, n - 1)] = 1;
  let area = 1;
  const target = Math.max(1, Math.floor(n * fill));
  const inside = (r: number, c: number) => inS[r * cols + c] === 1;
  for (let tries = 0; area < target && tries < n * 200; tries++) {
    const cell = rng.int(0, n - 1);
    if (inS[cell]) continue;
    const r = Math.floor(cell / cols);
    const c = cell % cols;
    const touches = [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ].some(([a, b]) => a >= 0 && a < rows && b >= 0 && b < cols && inside(a, b));
    if (!touches) continue;
    inS[cell] = 1;
    if (isSingleLoop(grid, boundaryOf(grid, inside))) area++;
    else inS[cell] = 0;
  }
  return boundaryOf(grid, inside);
}

/**
 * 칸 수 ≤ 25 격자의 완전 탐색 해 개수 (목록 없이 바로 센다).
 * 힌트를 먼저 대조해 대부분의 부분집합을 빠르게 거르고, 맞는 것만 단일 루프인지 확인한다.
 */
export function bruteCountClues(grid: Grid, clues: readonly Clue[]): number {
  const { rows, cols } = grid;
  const n = rows * cols;
  const clueCells = clues.flatMap((k, i) => (k === null ? [] : [i]));
  let total = 0;
  for (let mask = 1; mask < 2 ** n; mask++) {
    const at = (r: number, c: number) =>
      r < 0 || r >= rows || c < 0 || c >= cols ? 0 : (mask >> (r * cols + c)) & 1;
    let ok = true;
    for (const i of clueCells) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const me = at(r, c);
      const lines =
        Number(at(r - 1, c) !== me) +
        Number(at(r + 1, c) !== me) +
        Number(at(r, c - 1) !== me) +
        Number(at(r, c + 1) !== me);
      if (lines !== clues[i]) {
        ok = false;
        break;
      }
    }
    if (
      ok &&
      isSingleLoop(
        grid,
        boundaryOf(grid, (r, c) => at(r, c) === 1),
      )
    )
      total++;
  }
  return total;
}

/** 변 상태를 사람이 읽을 수 있는 그림으로 (실패 메시지용) */
export function render(grid: Grid, clues: readonly Clue[], edges: EdgeStates): string {
  const mark = (e: number, line: string) =>
    edges[e] === EdgeState.Line ? line : edges[e] === EdgeState.Cross ? "x" : " ";
  const out: string[] = [];
  for (let r = 0; r <= grid.rows; r++) {
    let top = "+";
    for (let c = 0; c < grid.cols; c++) top += mark(hEdge(grid, r, c), "-") + "+";
    out.push(top);
    if (r === grid.rows) break;
    let mid = "";
    for (let c = 0; c <= grid.cols; c++) {
      mid += mark(vEdge(grid, r, c), "|");
      if (c < grid.cols) mid += clues[r * grid.cols + c] ?? " ";
    }
    out.push(mid);
  }
  return out.join("\n");
}
