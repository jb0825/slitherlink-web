// 도움말 화면의 예시 보드 (AGENTS.md §3.10). DOM·React와 무관한 데이터라 규칙 판정(§2.3)으로 바로 검사한다
// (tests/ui/help.test.ts). 보드는 SvgBoard에 그대로 넘긴다(읽기 전용, 입력 없음).

import { createGrid, NONE, type Grid } from "@/core/grid";
import { clueStatuses } from "@/core/rules";
import { createEdgeStates, parseClues } from "@/core/serialize";
import {
  EdgeState,
  type Clue,
  type ClueStatus,
  type EdgeStates,
  type PuzzleStatus,
} from "@/core/types";

export interface ExampleBoard {
  readonly key: string;
  /** 보드 아래 설명 */
  readonly caption: string;
  /** 규칙에 맞는 예인가 (✓ / ✗ 표시) */
  readonly ok: boolean;
  readonly grid: Grid;
  readonly clues: readonly Clue[];
  readonly clueStatuses: readonly (ClueStatus | null)[];
  readonly edges: EdgeStates;
  /** 숫자 색: "cleared"면 모든 숫자를 클리어 색(초록)으로 그린다 */
  readonly status: PuzzleStatus;
}

/** 점 좌표 (행, 열) */
type Dot = readonly [r: number, c: number];

/** 칸 집합의 경계 변 (안쪽 칸과 바깥 칸 사이, 격자 밖도 바깥). 정답 루프를 만들 때와 같은 방식 (§5.2-1) */
function boundary(grid: Grid, inside: readonly (readonly [number, number])[]): EdgeStates {
  const inSet = new Set(inside.map(([r, c]) => r * grid.cols + c));
  const edges = createEdgeStates(grid);
  for (let e = 0; e < grid.edgeCount; e++) {
    const a = grid.edgeCells[e * 2];
    const b = grid.edgeCells[e * 2 + 1];
    const ia = a !== NONE && inSet.has(a);
    const ib = b !== NONE && inSet.has(b);
    if (ia !== ib) edges[e] = EdgeState.Line;
  }
  return edges;
}

/** 이웃한 두 점 사이의 변 */
function edgeBetween(grid: Grid, [r1, c1]: Dot, [r2, c2]: Dot): number {
  if (r1 === r2 && Math.abs(c1 - c2) === 1) return r1 * grid.cols + Math.min(c1, c2);
  if (c1 === c2 && Math.abs(r1 - r2) === 1)
    return grid.hCount + Math.min(r1, r2) * (grid.cols + 1) + c1;
  throw new RangeError(`이웃하지 않은 점: (${r1},${c1})–(${r2},${c2})`);
}

/** 점을 차례로 이은 선 (경로 여러 개) */
function paths(grid: Grid, ...routes: readonly (readonly Dot[])[]): EdgeStates {
  const edges = createEdgeStates(grid);
  for (const route of routes) {
    for (let i = 1; i < route.length; i++)
      edges[edgeBetween(grid, route[i - 1], route[i])] = EdgeState.Line;
  }
  return edges;
}

/** 모든 칸에 정답 선 개수를 힌트로 적는다 */
function allClues(grid: Grid, edges: EdgeStates): Clue[] {
  const out: Clue[] = [];
  for (let cell = 0; cell < grid.cellCount; cell++) {
    let n = 0;
    for (let k = 0; k < 4; k++) if (edges[grid.cellEdges[cell * 4 + k]] === EdgeState.Line) n++;
    out.push(n as Clue);
  }
  return out;
}

function board(
  key: string,
  caption: string,
  ok: boolean,
  grid: Grid,
  clues: readonly Clue[],
  edges: EdgeStates,
  status: PuzzleStatus = "playing",
): ExampleBoard {
  return {
    key,
    caption,
    ok,
    grid,
    clues,
    clueStatuses: clueStatuses(grid, clues, edges),
    edges,
    status,
  };
}

const NO_CLUES = (grid: Grid): Clue[] => new Array<Clue>(grid.cellCount).fill(null);

/** 규칙 예시 (§2.2): 올바른 루프 하나와, 정답이 될 수 없는 모양들 */
export function ruleExamples(): ExampleBoard[] {
  const g = createGrid(3);

  // C 모양 영역의 경계: 숫자를 모두 적어 두면 클리어한 퍼즐과 같다
  const loop = boundary(g, [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 0],
    [2, 0],
    [2, 1],
  ]);

  // 2×2 사각형 + 가운데 가로선: 양 끝 점에서 선이 세 갈래로 갈라진다
  const branch = paths(
    g,
    [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 2],
      [2, 2],
      [2, 1],
      [2, 0],
      [1, 0],
      [0, 0],
    ],
    [
      [1, 0],
      [1, 1],
      [1, 2],
    ],
  );

  // 대각선으로 맞닿은 두 칸의 경계: 가운데 점에서 선이 교차한다(선 4개)
  const cross = boundary(g, [
    [0, 0],
    [1, 1],
  ]);

  // 떨어진 두 고리
  const twoLoops = boundary(g, [
    [0, 0],
    [2, 1],
    [2, 2],
  ]);

  return [
    board("loop", "닫힌 루프 하나, 숫자도 모두 맞음", true, g, allClues(g, loop), loop, "cleared"),
    board("branch", "선이 갈라짐", false, g, NO_CLUES(g), branch),
    board("cross", "선이 교차함", false, g, NO_CLUES(g), cross),
    board("two-loops", "루프가 둘", false, g, NO_CLUES(g), twoLoops),
  ];
}

/** 숫자 색 예시 (§3.3, §3.4): 1×2 보드 왼쪽 칸의 3 */
export function clueColorExamples(): ExampleBoard[] {
  const g = createGrid(1, 2);
  const clues = parseClues(["3."], g);
  const left = [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
  ] as const;

  return [
    board("default", "기본 — 선이 숫자보다 적음", true, g, clues, paths(g, left.slice(0, 2))),
    board("satisfied", "충족 — 선 개수가 숫자와 같음", true, g, clues, paths(g, left.slice(1))),
    board("error", "초과 — 선이 숫자보다 많음", false, g, clues, paths(g, left)),
    board(
      "cleared",
      "클리어 — 퍼즐을 다 풀면 모든 숫자가 초록",
      true,
      g,
      clues,
      boundary(g, [
        [0, 0],
        [0, 1],
      ]),
      "cleared",
    ),
  ];
}
