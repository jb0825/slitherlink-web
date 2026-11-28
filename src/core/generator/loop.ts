// 정답 루프 만들기 (AGENTS.md §5.2-1).
//
// 칸 부분집합 S("루프 안쪽 영역")를 한 칸씩 키운다. S의 경계가 하나의 단순 루프이려면
//   (a) S가 4방향으로 연결되어 있고
//   (b) S 바깥 칸이 모두 4방향으로 격자 바깥과 이어져 있고(= 구멍 없음)
//   (c) 꼭짓점만 공유하는 대각선 접촉(점 차수 4)이 없어야 한다.
// 한 칸을 추가할 때마다 세 조건을 유지한다:
//   (a) S와 변을 공유하는 칸만 추가한다.
//   (c) 추가할 칸의 네 꼭짓점 주변 2×2 블록이 대각선 패턴이 되지 않는지 본다(격자 밖 = 바깥).
//   (b) 추가할 칸의 바깥 이웃이 2개 이상일 때만 바깥 영역 BFS로 끊기지 않는지 확인한다.
// 목표 면적(전체의 40~60%)에 도달하면 멈추고, 경계가 단일 루프인지 규칙 판정(t1-5)으로 한 번 더 확인한다.

import type { Grid } from "../grid";
import type { Rng } from "../rng";
import { isSingleLoop } from "../rules";
import { EdgeState, type EdgeStates } from "../types";

export interface LoopOptions {
  /** 목표 면적 비율 하한 (기본 0.4) */
  minFill?: number;
  /** 목표 면적 비율 상한 (기본 0.6) */
  maxFill?: number;
}

export interface GeneratedLoop {
  /** 정답 변 상태 (Line / Empty) */
  edges: EdgeStates;
  /** 칸 인덱스 → 1이면 루프 안쪽 */
  inside: Uint8Array;
  /** 안쪽 칸 수 */
  area: number;
}

export const DEFAULT_MIN_FILL = 0.4;
export const DEFAULT_MAX_FILL = 0.6;

/** S의 경계 변 = 정답 루프 */
export function boundaryEdges(grid: Grid, inside: Uint8Array): EdgeStates {
  const edges = new Uint8Array(grid.edgeCount);
  for (let e = 0; e < grid.edgeCount; e++) {
    const a = grid.edgeCells[e * 2];
    const b = grid.edgeCells[e * 2 + 1];
    const ia = a >= 0 ? inside[a] : 0;
    const ib = b >= 0 ? inside[b] : 0;
    if (ia !== ib) edges[e] = EdgeState.Line;
  }
  return edges;
}

/**
 * 무작위 단일 루프. 같은 rng 상태 → 같은 루프.
 * 2×2 이상 격자에서 동작한다(1×1은 루프가 칸 하나를 감싸는 4변뿐이라 힌트 4가 되어 쓸 수 없다).
 */
export function generateLoop(grid: Grid, rng: Rng, options: LoopOptions = {}): GeneratedLoop {
  const { rows, cols, cellCount: n } = grid;
  if (rows < 2 || cols < 2) throw new RangeError(`루프를 만들 수 없는 크기: ${rows}×${cols}`);
  const minFill = options.minFill ?? DEFAULT_MIN_FILL;
  const maxFill = options.maxFill ?? DEFAULT_MAX_FILL;
  if (!(minFill > 0 && minFill <= maxFill && maxFill < 1)) {
    throw new RangeError(`잘못된 면적 비율: [${minFill}, ${maxFill}]`);
  }
  // 둘레 칸만으로는 맞출 수 없는 아주 작은 격자도 있으므로 목표는 최소 1칸
  const target = Math.max(1, Math.round(n * (minFill + rng.next() * (maxFill - minFill))));

  const inside = new Uint8Array(n);
  const at = (r: number, c: number): number =>
    r < 0 || r >= rows || c < 0 || c >= cols ? 0 : inside[r * cols + c];

  // 후보 칸 목록(S와 변을 공유하는 바깥 칸). 중복 없이 관리
  const inFrontier = new Uint8Array(n);
  const frontier: number[] = [];
  const addNeighborsToFrontier = (cell: number) => {
    const r = Math.floor(cell / cols);
    const c = cell % cols;
    for (const [dr, dc] of DIRS) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) continue;
      const nb = rr * cols + cc;
      if (!inside[nb] && !inFrontier[nb]) {
        inFrontier[nb] = 1;
        frontier.push(nb);
      }
    }
  };

  const seed = rng.int(0, n - 1);
  inside[seed] = 1;
  let area = 1;
  addNeighborsToFrontier(seed);

  // BFS 작업 공간 (바깥 영역 연결 확인용)
  const seen = new Uint8Array(n);
  const stack = new Int32Array(n);

  /** cell을 S에 넣었다고 가정할 때 바깥 칸이 모두 격자 바깥과 이어지는가 */
  const outsideStaysConnected = (cell: number): boolean => {
    seen.fill(0);
    seen[cell] = 1; // 넣었다고 가정
    let top = 0;
    let outsideCount = 0;
    for (let i = 0; i < n; i++) {
      if (inside[i] || i === cell) continue;
      outsideCount++;
      const r = Math.floor(i / cols);
      const c = i % cols;
      if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) {
        seen[i] = 1;
        stack[top++] = i;
      }
    }
    let reached = top;
    while (top > 0) {
      const x = stack[--top];
      const r = Math.floor(x / cols);
      const c = x % cols;
      for (const [dr, dc] of DIRS) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) continue;
        const nb = rr * cols + cc;
        if (seen[nb] || inside[nb]) continue;
        seen[nb] = 1;
        stack[top++] = nb;
        reached++;
      }
    }
    return reached === outsideCount;
  };

  /** cell을 넣어도 (b)(c)가 유지되는가 */
  const canAdd = (cell: number): boolean => {
    const r = Math.floor(cell / cols);
    const c = cell % cols;
    // (c) 네 꼭짓점의 2×2 블록: cell을 1로 둔 뒤 대각선 패턴이 되면 안 된다.
    // cell = 1이므로 가능한 대각선 패턴은 "대각선 칸 1, 옆 두 칸 0" 하나뿐이다.
    for (const [dr, dc] of CORNERS) {
      if (at(r + dr, c + dc) === 1 && at(r + dr, c) === 0 && at(r, c + dc) === 0) return false;
    }
    // (b) 바깥 이웃(격자 밖 포함)이 2개 이상이면 끊길 수 있다
    let outsideNeighbors = 0;
    for (const [dr, dc] of DIRS) if (at(r + dr, c + dc) === 0) outsideNeighbors++;
    if (outsideNeighbors >= 2 && !outsideStaysConnected(cell)) return false;
    return true;
  };

  // 후보를 무작위로 골라 붙인다. 이웃 S가 적은 칸을 더 잘 받아들여 경계가 구불구불해지게 한다.
  let stall = 0;
  while (area < target && frontier.length > 0 && stall < frontier.length * 4 + 16) {
    const k = rng.int(0, frontier.length - 1);
    const cell = frontier[k];
    const r = Math.floor(cell / cols);
    const c = cell % cols;
    let sNeighbors = 0;
    for (const [dr, dc] of DIRS) sNeighbors += at(r + dr, c + dc);
    // 이웃 1개: 항상, 2개: 0.6, 3개 이상: 0.3 (구멍 메우기는 덜 하게)
    const accept = sNeighbors <= 1 ? 1 : sNeighbors === 2 ? 0.6 : 0.3;
    if (rng.next() >= accept || !canAdd(cell)) {
      stall++;
      continue;
    }
    stall = 0;
    inside[cell] = 1;
    area++;
    inFrontier[cell] = 0;
    frontier[k] = frontier[frontier.length - 1];
    frontier.pop();
    addNeighborsToFrontier(cell);
  }

  const edges = boundaryEdges(grid, inside);
  // t1-5 규칙으로 최종 확인. 위 조건을 지켰다면 항상 참이어야 한다
  if (!isSingleLoop(grid, edges)) throw new Error("루프 생성 불변식 위반: 경계가 단일 루프가 아님");
  return { edges, inside, area };
}

const DIRS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const CORNERS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];
