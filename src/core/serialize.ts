// 직렬화 (AGENTS.md §4.3, §11.2).
// - 힌트: 행 단위 문자열 배열, "0"~"3" = 힌트, "." = 힌트 없음
// - 변 상태: 가로 변 → 세로 변 순서의 0/1/2 문자열 (정답은 0/1만)
// 잘못된 입력은 조용히 고치지 않고 예외를 던진다. 저장 데이터 손상 처리는 호출하는 쪽(state/)에서 한다.

import type { Grid } from "./grid";
import { EdgeState, type Clue, type EdgeStates } from "./types";

const NO_CLUE = ".";

/** 행 문자열 배열 → 칸 인덱스 순서의 힌트 배열 */
export function parseClues(rows: readonly string[], grid: Grid): Clue[] {
  if (rows.length !== grid.rows) {
    throw new Error(`힌트 행 수 ${rows.length} ≠ ${grid.rows}`);
  }
  const out: Clue[] = new Array(grid.cellCount);
  rows.forEach((line, r) => {
    if (line.length !== grid.cols) {
      throw new Error(`힌트 ${r}행 길이 ${line.length} ≠ ${grid.cols}`);
    }
    for (let c = 0; c < grid.cols; c++) {
      const ch = line[c];
      let clue: Clue;
      if (ch === NO_CLUE) clue = null;
      else if (ch === "0" || ch === "1" || ch === "2" || ch === "3") clue = Number(ch) as Clue;
      else throw new Error(`힌트 (${r}, ${c})에 잘못된 문자 '${ch}'`);
      out[r * grid.cols + c] = clue;
    }
  });
  return out;
}

/** 칸 인덱스 순서의 힌트 배열 → 행 문자열 배열 */
export function stringifyClues(clues: readonly Clue[], grid: Grid): string[] {
  if (clues.length !== grid.cellCount) {
    throw new Error(`힌트 개수 ${clues.length} ≠ ${grid.cellCount}`);
  }
  const rows: string[] = [];
  for (let r = 0; r < grid.rows; r++) {
    let line = "";
    for (let c = 0; c < grid.cols; c++) {
      const clue = clues[r * grid.cols + c];
      if (clue === null) line += NO_CLUE;
      else if (clue === 0 || clue === 1 || clue === 2 || clue === 3) line += String(clue);
      else throw new Error(`힌트 (${r}, ${c})에 잘못된 값 ${String(clue)}`);
    }
    rows.push(line);
  }
  return rows;
}

/** 빈 변 상태 배열 */
export function createEdgeStates(grid: Grid): EdgeStates {
  return new Uint8Array(grid.edgeCount);
}

/** 변 상태 → "0/1/2" 문자열 */
export function stringifyEdges(edges: EdgeStates): string {
  let out = "";
  for (let i = 0; i < edges.length; i++) {
    const s = edges[i];
    if (s !== EdgeState.Empty && s !== EdgeState.Line && s !== EdgeState.Cross) {
      throw new Error(`변 ${i}에 잘못된 상태 ${s}`);
    }
    out += String(s);
  }
  return out;
}

/** "0/1/2" 문자열 → 변 상태. allowCross=false면 0/1만 허용(정답 문자열용) */
export function parseEdges(text: string, grid: Grid, allowCross = true): EdgeStates {
  if (text.length !== grid.edgeCount) {
    throw new Error(`변 문자열 길이 ${text.length} ≠ ${grid.edgeCount}`);
  }
  const out = new Uint8Array(grid.edgeCount);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "0") out[i] = EdgeState.Empty;
    else if (ch === "1") out[i] = EdgeState.Line;
    else if (ch === "2" && allowCross) out[i] = EdgeState.Cross;
    else throw new Error(`변 ${i}에 잘못된 문자 '${ch}'`);
  }
  return out;
}

/** 정답 문자열(0/1) → 변 상태 */
export function parseSolution(text: string, grid: Grid): EdgeStates {
  return parseEdges(text, grid, false);
}

/** 변 상태 → 정답 문자열(0/1). Cross는 선이 아니므로 0으로 쓴다 */
export function stringifySolution(edges: EdgeStates): string {
  let out = "";
  for (let i = 0; i < edges.length; i++) out += edges[i] === EdgeState.Line ? "1" : "0";
  return out;
}
