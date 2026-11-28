// 규칙 판정 (AGENTS.md §2.3, §3.3). 저장된 정답과 비교하지 않고 규칙만으로 판정한다.
// X(Cross)는 플레이어 메모일 뿐이라 모든 판정에서 Empty와 같게 취급한다(§2.2-6).

import { NONE, type Grid } from "./grid";
import { EdgeState, type Clue, type ClueStatus, type EdgeStates } from "./types";

/** 칸 주변 선 개수 (0~4) */
export function cellLineCount(grid: Grid, edges: EdgeStates, cell: number): number {
  const o = cell * 4;
  let n = 0;
  for (let k = 0; k < 4; k++) if (edges[grid.cellEdges[o + k]] === EdgeState.Line) n++;
  return n;
}

/** 힌트와 주변 선 개수로 상태 결정 (§3.3). 0 힌트는 선이 없으면 처음부터 "충족" */
export function clueStatus(clue: number, lineCount: number): ClueStatus {
  if (lineCount < clue) return "default";
  if (lineCount === clue) return "satisfied";
  return "error";
}

/** 모든 칸의 힌트 상태. 힌트 없는 칸은 null */
export function clueStatuses(
  grid: Grid,
  clues: readonly Clue[],
  edges: EdgeStates,
): (ClueStatus | null)[] {
  const out: (ClueStatus | null)[] = new Array(grid.cellCount);
  for (let cell = 0; cell < grid.cellCount; cell++) {
    const clue = clues[cell];
    out[cell] = clue === null ? null : clueStatus(clue, cellLineCount(grid, edges, cell));
  }
  return out;
}

/** 모든 힌트 칸의 선 개수 == 숫자 */
export function allCluesSatisfied(grid: Grid, clues: readonly Clue[], edges: EdgeStates): boolean {
  for (let cell = 0; cell < grid.cellCount; cell++) {
    const clue = clues[cell];
    if (clue !== null && cellLineCount(grid, edges, cell) !== clue) return false;
  }
  return true;
}

/** 점 하나의 차수 (연결된 선 개수, 0~4) */
export function dotDegree(grid: Grid, edges: EdgeStates, dot: number): number {
  const o = dot * 4;
  let n = 0;
  for (let k = 0; k < 4; k++) {
    const e = grid.dotEdges[o + k];
    if (e !== NONE && edges[e] === EdgeState.Line) n++;
  }
  return n;
}

/** 모든 점의 차수 */
export function dotDegrees(grid: Grid, edges: EdgeStates): Uint8Array {
  const deg = new Uint8Array(grid.dotCount);
  for (let e = 0; e < grid.edgeCount; e++) {
    if (edges[e] !== EdgeState.Line) continue;
    deg[grid.edgeDots[e * 2]]++;
    deg[grid.edgeDots[e * 2 + 1]]++;
  }
  return deg;
}

/**
 * 선이 하나 이상 있고, 모든 점의 차수가 0 또는 2이며, 선이 모두 하나의 연결 요소를 이루는가.
 * 차수 조건이 성립하면 각 연결 요소는 단순 닫힌 경로이므로, 연결 요소가 하나면 단일 루프다.
 */
export function isSingleLoop(grid: Grid, edges: EdgeStates): boolean {
  const deg = dotDegrees(grid, edges);
  let start = NONE;
  for (let d = 0; d < grid.dotCount; d++) {
    if (deg[d] !== 0 && deg[d] !== 2) return false;
    if (start === NONE && deg[d] === 2) start = d;
  }
  if (start === NONE) return false; // 선이 하나도 없음

  let lineCount = 0;
  for (let e = 0; e < grid.edgeCount; e++) if (edges[e] === EdgeState.Line) lineCount++;

  // 차수가 모두 2이므로 루프를 따라 한 바퀴 돈다: 걸은 변 수 == 전체 선 수면 단일 루프
  let prevEdge = NONE;
  let dot = start;
  let walked = 0;
  do {
    let next = NONE;
    for (let k = 0; k < 4; k++) {
      const e = grid.dotEdges[dot * 4 + k];
      if (e !== NONE && e !== prevEdge && edges[e] === EdgeState.Line) {
        next = e;
        break;
      }
    }
    const a = grid.edgeDots[next * 2];
    dot = a === dot ? grid.edgeDots[next * 2 + 1] : a;
    prevEdge = next;
    walked++;
  } while (dot !== start);

  return walked === lineCount;
}

/** 클리어 판정 (§2.3): 힌트 충족 + 차수 0/2 + 단일 루프 */
export function isSolved(grid: Grid, clues: readonly Clue[], edges: EdgeStates): boolean {
  return allCluesSatisfied(grid, clues, edges) && isSingleLoop(grid, edges);
}

/** 두 변 상태의 선 배치가 같은가 (X와 빈 변은 구분하지 않음). 개발 빌드 정답 일치 assert용 */
export function sameLines(a: EdgeStates, b: EdgeStates): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if ((a[i] === EdgeState.Line) !== (b[i] === EdgeState.Line)) return false;
  }
  return true;
}
