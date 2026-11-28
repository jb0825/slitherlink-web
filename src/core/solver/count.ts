// 해 개수 세기 — 유일성 검증 (AGENTS.md §6.1).
// 제약 전파 + 백트래킹. limit개를 찾으면 즉시 멈춘다(기본 2: "유일하지 않음"만 알면 충분).

import { NONE } from "../grid";
import type { EdgeStates } from "../types";
import { CROSS, LINE, SolverState, UNKNOWN, toProblem, type SolverInput } from "./state";
import { FAIL, coloring, type Technique } from "./techniques";
import { runLogic } from "./logic";

/**
 * 가지치기 설정 (t2-6 측정으로 정함, 10×10 힌트 제거 시뮬레이션 기준).
 * - 모든 노드: 칸·점 전파 + 색칠 추론. 색칠만으로 최악 노드 수가 5.7M → 수천으로 줄었다.
 *   (작은 루프 방지는 Union-Find가 이미 즉시 실패시키고, 꼭짓점 짝 추론은 노드당 비용만 늘었다.)
 * - 루트와 깊이 LOGIC_DEPTH 이하 노드: 고급 논리 풀이기 전체. 논리로 풀리는 퍼즐은 분기 없이 끝나고,
 *   얕은 곳에서 크게 좁혀 두면 깊은 곳의 탐색이 짧아진다. 모든 노드에 쓰면 노드당 비용이 커서 오히려 느렸다.
 */
const NODE_DEDUCTIONS: readonly Technique[] = [coloring];
const LOGIC_DEPTH = 3;

/** 전파 + 추가 추론을 고정점까지. 모순이면 false */
function deduce(s: SolverState): boolean {
  if (!s.propagate()) return false;
  for (let progress = true; progress && s.unknownCount > 0;) {
    progress = false;
    for (const t of NODE_DEDUCTIONS) {
      const r = t.apply(s);
      if (r === FAIL) return false;
      if (r > 0) {
        progress = true;
        if (!s.propagate()) return false;
      }
    }
  }
  return true;
}

export interface SolutionSearch {
  /** 찾은 해 개수 (limit에서 멈춤) */
  count: number;
  /** 찾은 해의 변 상태 (Line/Cross만, 최대 limit개) */
  solutions: EdgeStates[];
  /** 탐색한 분기 노드 수 (성능 측정용) */
  nodes: number;
  /**
   * maxNodes를 넘어 탐색을 중단했는가. 이때 count는 하한일 뿐이므로
   * 호출한 쪽은 "유일하다고 확인되지 않음"으로 취급해야 한다(§5.1: 검증 안 된 문제는 노출 금지).
   */
  aborted: boolean;
}

export interface SearchOptions {
  /** 찾을 해 개수 상한 (기본 2) */
  limit?: number;
  /** 분기 노드 수 상한. 넘으면 aborted = true로 멈춘다 (기본: 무제한) */
  maxNodes?: number;
}

/**
 * 분기할 변 선택 (MRV).
 * 1) 선이 1개 걸린 점(끊긴 끝)의 미정 변 — 미정 변이 가장 적은 점 우선. 2개면 둘 중 하나는 반드시 선이다.
 * 2) 없으면(선이 하나도 없을 때 등) 남은 경우가 가장 적은 힌트 칸의 미정 변.
 * 3) 그래도 없으면 첫 미정 변.
 */
export function chooseBranchEdge(s: SolverState): number {
  const g = s.grid;
  let best = NONE;
  let bestUnknown = 5;
  for (let d = 0; d < g.dotCount; d++) {
    if (s.dotLine[d] !== 1) continue;
    const unknown = s.dotEdgeCount[d] - 1 - s.dotCross[d];
    if (unknown < bestUnknown) {
      for (let k = 0; k < 4; k++) {
        const e = g.dotEdges[d * 4 + k];
        if (e !== NONE && s.edge[e] === UNKNOWN) {
          best = e;
          bestUnknown = unknown;
          break;
        }
      }
      if (bestUnknown === 2) return best;
    }
  }
  if (best !== NONE) return best;

  // 힌트 칸: (남은 선 수, 남은 미정 수)로 조합 수가 적은 칸
  let bestScore = Infinity;
  for (let c = 0; c < g.cellCount; c++) {
    const k = s.clue[c];
    if (k < 0) continue;
    const unknown = 4 - s.cellLine[c] - s.cellCross[c];
    if (unknown === 0) continue;
    const need = k - s.cellLine[c];
    const score = binom(unknown, need);
    if (score < bestScore) {
      for (let i = 0; i < 4; i++) {
        const e = g.cellEdges[c * 4 + i];
        if (s.edge[e] === UNKNOWN) {
          best = e;
          bestScore = score;
          break;
        }
      }
    }
  }
  if (best !== NONE) return best;

  for (let e = 0; e < s.edge.length; e++) if (s.edge[e] === UNKNOWN) return e;
  return NONE;
}

function binom(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
}

/** 해를 최대 limit개까지 찾는다. 두 번째 인자는 limit 숫자 또는 옵션 */
export function findSolutions(
  input: SolverInput,
  options: number | SearchOptions = {},
): SolutionSearch {
  const { limit = 2, maxNodes = Infinity } =
    typeof options === "number" ? { limit: options } : options;
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError(`잘못된 limit: ${limit}`);
  const s = new SolverState(toProblem(input));
  const result: SolutionSearch = { count: 0, solutions: [], nodes: 0, aborted: false };
  if (!s.propagateAll() || !deduce(s)) return result;

  const dfs = (depth: number): void => {
    if (result.nodes >= maxNodes) {
      result.aborted = true;
      return;
    }
    result.nodes++;
    if (depth <= LOGIC_DEPTH) {
      if (runLogic(s, "advanced").contradiction) return;
      s.clearQueue();
    }
    if (s.unknownCount === 0) {
      if (s.closed) {
        result.count++;
        result.solutions.push(s.snapshot());
      }
      return;
    }
    const e = chooseBranchEdge(s);
    for (const value of [LINE, CROSS] as const) {
      const mark = s.mark();
      if (s.set(e, value) && deduce(s)) dfs(depth + 1);
      s.undo(mark);
      if (result.count >= limit || result.aborted) return;
    }
  };
  dfs(0);
  return result;
}

/**
 * 해 개수 (limit에서 멈춤). 유일성 검증은 countSolutions(p) === 1.
 * 노드 상한 없이 끝까지 탐색한다. 시간 제한이 필요하면 findSolutions의 maxNodes를 쓴다.
 */
export function countSolutions(input: SolverInput, limit = 2): number {
  return findSolutions(input, { limit }).count;
}
