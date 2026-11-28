import { describe, expect, it } from "vitest";
import { cellIndex, createGrid, dotIndex, hEdge, vEdge, type Grid } from "@/core/grid";
import {
  allCluesSatisfied,
  cellLineCount,
  clueStatus,
  clueStatuses,
  dotDegree,
  dotDegrees,
  isSingleLoop,
  isSolved,
  sameLines,
} from "@/core/rules";
import { createEdgeStates, parseClues, parseSolution, stringifySolution } from "@/core/serialize";
import { EdgeState, type Clue, type EdgeStates } from "@/core/types";

/** 칸 집합 S의 경계 변을 선으로 긋는다 (S 안쪽과 바깥쪽 사이의 변). */
function boundaryOf(grid: Grid, inside: (r: number, c: number) => boolean): EdgeStates {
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

/** 선 배치에서 모든 칸의 힌트를 계산 */
function fullClues(grid: Grid, edges: EdgeStates): Clue[] {
  return Array.from({ length: grid.cellCount }, (_, i) => cellLineCount(grid, edges, i) as Clue);
}

// 5×5 정답 예시: 안쪽 영역 S
//   ##...
//   ###..
//   .#...
//   .###.
//   .....
const SHAPE = ["##...", "###..", ".#...", ".###.", "....."];
const g5 = createGrid(5);
const solution = boundaryOf(g5, (r, c) => SHAPE[r][c] === "#");
const clues = fullClues(g5, solution);

describe("힌트 상태 (§3.3)", () => {
  it("선 개수 < 숫자 → 기본, == → 충족, > → 초과", () => {
    expect(clueStatus(2, 1)).toBe("default");
    expect(clueStatus(2, 2)).toBe("satisfied");
    expect(clueStatus(2, 3)).toBe("error");
  });

  it("0 힌트는 선이 없을 때 처음부터 충족", () => {
    expect(clueStatus(0, 0)).toBe("satisfied");
    expect(clueStatus(0, 1)).toBe("error");
  });

  it("보드 전체: 힌트 없는 칸은 null, X는 선으로 세지 않음", () => {
    const g = createGrid(2);
    const cl = parseClues(["1.", "03"], g);
    const edges = createEdgeStates(g);
    edges[hEdge(g, 0, 0)] = EdgeState.Line; // (0,0) 위
    edges[vEdge(g, 0, 0)] = EdgeState.Line; // (0,0) 왼쪽
    edges[hEdge(g, 2, 1)] = EdgeState.Cross; // (1,1) 아래 — X
    expect(clueStatuses(g, cl, edges)).toEqual(["error", null, "satisfied", "default"]);
    expect(cellLineCount(g, edges, cellIndex(g, 1, 1))).toBe(0);
  });
});

describe("점 차수", () => {
  it("선이 없으면 모두 0", () => {
    expect(dotDegrees(g5, createEdgeStates(g5)).every((d) => d === 0)).toBe(true);
  });

  it("정답 루프 위 점은 2, 나머지는 0", () => {
    const deg = dotDegrees(g5, solution);
    expect([...new Set(deg)].sort()).toEqual([0, 2]);
    for (let d = 0; d < g5.dotCount; d++) expect(dotDegree(g5, solution, d)).toBe(deg[d]);
  });

  it("십자 교차 점은 4", () => {
    const g = createGrid(2);
    const edges = createEdgeStates(g);
    edges[hEdge(g, 1, 0)] = edges[hEdge(g, 1, 1)] = EdgeState.Line;
    edges[vEdge(g, 0, 1)] = edges[vEdge(g, 1, 1)] = EdgeState.Line;
    expect(dotDegree(g, edges, dotIndex(g, 1, 1))).toBe(4);
  });
});

describe("단일 루프·클리어 판정 (§2.3)", () => {
  it("정답 → 클리어", () => {
    expect(isSingleLoop(g5, solution)).toBe(true);
    expect(allCluesSatisfied(g5, clues, solution)).toBe(true);
    expect(isSolved(g5, clues, solution)).toBe(true);
  });

  it("정답 + 나머지 변 X → 클리어 (X는 판정에 영향 없음)", () => {
    const edges = solution.map((s) => (s === EdgeState.Line ? s : EdgeState.Cross));
    expect(isSolved(g5, clues, edges)).toBe(true);
  });

  it("일부 힌트만 있어도 정답이면 클리어", () => {
    const partial = clues.map((c, i) => (i % 3 === 0 ? c : null));
    expect(isSolved(g5, partial, solution)).toBe(true);
  });

  it("빈 보드 → 클리어 아님 (힌트가 없어도)", () => {
    const empty = createEdgeStates(g5);
    expect(isSingleLoop(g5, empty)).toBe(false);
    expect(isSolved(g5, new Array(25).fill(null), empty)).toBe(false);
    expect(isSolved(g5, clues, empty)).toBe(false);
  });

  it("루프 2개 → 클리어 아님 (각 힌트·차수는 맞아도)", () => {
    const g = createGrid(3);
    const two = boundaryOf(g, (r, c) => (r === 0 && c === 0) || (r === 2 && c === 2));
    expect(dotDegrees(g, two).every((d) => d === 0 || d === 2)).toBe(true);
    expect(isSingleLoop(g, two)).toBe(false);
    expect(isSolved(g, fullClues(g, two), two)).toBe(false);
  });

  it("갈라진 선(차수 3) → 클리어 아님", () => {
    const g = createGrid(2);
    const edges = boundaryOf(g, () => true); // 2×2 바깥 테두리
    edges[vEdge(g, 0, 1)] = EdgeState.Line; // 위쪽 가운데에서 아래로 가지
    expect(dotDegree(g, edges, dotIndex(g, 0, 1))).toBe(3);
    expect(isSingleLoop(g, edges)).toBe(false);
    expect(isSolved(g, fullClues(g, edges), edges)).toBe(false);
  });

  it("교차(차수 4) → 클리어 아님", () => {
    const g = createGrid(2);
    // 대각선 두 칸 (0,0), (1,1)의 경계 — 가운데 점 차수 4인 8자 모양
    const edges = boundaryOf(g, (r, c) => r === c);
    expect(dotDegree(g, edges, dotIndex(g, 1, 1))).toBe(4);
    expect(isSingleLoop(g, edges)).toBe(false);
  });

  it("끊긴 선(차수 1) → 클리어 아님", () => {
    const edges = solution.slice();
    edges[edges.indexOf(EdgeState.Line)] = EdgeState.Empty;
    expect(isSingleLoop(g5, edges)).toBe(false);
    expect(isSolved(g5, clues, edges)).toBe(false);
  });

  it("단일 루프지만 힌트 불일치 → 클리어 아님", () => {
    const wrong = clues.slice();
    const i = wrong.findIndex((c) => c !== null && c < 3);
    wrong[i] = ((wrong[i] as number) + 1) as Clue;
    expect(isSingleLoop(g5, solution)).toBe(true);
    expect(allCluesSatisfied(g5, wrong, solution)).toBe(false);
    expect(isSolved(g5, wrong, solution)).toBe(false);
  });

  it("다른 단일 루프는 힌트가 맞지 않으면 클리어 아님", () => {
    const other = boundaryOf(g5, () => true); // 바깥 테두리
    expect(isSingleLoop(g5, other)).toBe(true);
    expect(isSolved(g5, clues, other)).toBe(false);
  });

  it("N=1: 칸 하나 테두리 = 단일 루프", () => {
    const g = createGrid(1);
    const edges = boundaryOf(g, () => true);
    expect(isSolved(g, [null], edges)).toBe(true);
    expect(isSolved(g, [3], edges)).toBe(false);
  });

  it("30×30 큰 루프도 판정한다", () => {
    const g = createGrid(30);
    const edges = boundaryOf(g, (r, c) => r > 0 && r < 29 && c > 0 && c < 29 && (r < 15 || c < 15));
    expect(isSingleLoop(g, edges)).toBe(true);
    expect(isSolved(g, fullClues(g, edges), edges)).toBe(true);
  });
});

describe("정답 비교 (개발 빌드 assert용)", () => {
  it("선 배치가 같으면 true, X와 빈 변은 구분하지 않음", () => {
    const fromString = parseSolution(stringifySolution(solution), g5);
    expect(sameLines(solution, fromString)).toBe(true);
    const crossed = solution.map((s) => (s === EdgeState.Line ? s : EdgeState.Cross));
    expect(sameLines(solution, crossed)).toBe(true);
  });

  it("선 하나라도 다르거나 길이가 다르면 false", () => {
    const edges = solution.slice();
    edges[0] = edges[0] === EdgeState.Line ? EdgeState.Empty : EdgeState.Line;
    expect(sameLines(solution, edges)).toBe(false);
    expect(sameLines(solution, solution.slice(1))).toBe(false);
  });
});
