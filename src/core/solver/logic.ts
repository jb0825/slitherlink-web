// 논리 풀이기 — 난이도 판정용 (AGENTS.md §6.2).
// 해당 레벨 이하 기법을 더 이상 진전이 없을 때까지 반복 적용한다. 추측(백트래킹)은 하지 않는다.
// 기본 기법을 먼저 고정점까지 돌리고, 막혔을 때만 고급 기법을 하나씩(싼 것부터) 시도한다.
// 고급 기법이 진전을 만들면 다시 기본 기법부터 돌린다 → "사용한 최고 레벨"이 실제 필요한 수준을 반영한다.

import type { EdgeStates } from "../types";
import { SolverState, toProblem, type SolverInput } from "./state";
import { FAIL, advancedTechniques, basicTechniques, type Technique } from "./techniques";

export type TechniqueLevel = "basic" | "advanced";

/** 레벨 숫자: 0 = 아무 기법도 필요 없음(이미 완성), 1 = 기본, 2 = 고급 */
export const LEVEL_RANK: Record<TechniqueLevel, 1 | 2> = { basic: 1, advanced: 2 };

export interface LogicResult {
  /** 모든 변이 확정되고 단일 루프가 완성됨 */
  solved: boolean;
  /** 기법 적용 중 모순 발견 (해가 없는 퍼즐) */
  contradiction: boolean;
  /** 진전을 만든 기법 중 가장 높은 레벨 (0 / 1 / 2) */
  maxLevel: 0 | 1 | 2;
  /** 기법별로 진전을 만든 횟수 */
  usage: Record<string, number>;
  /** 최종 변 상태 (미정은 Empty) */
  edges: EdgeStates;
}

export function solveLogically(
  input: SolverInput,
  level: TechniqueLevel = "advanced",
): LogicResult {
  const s = new SolverState(toProblem(input));
  return runLogic(s, level);
}

/** 이미 만든 상태에 논리 기법 적용 (상태를 직접 바꾼다) */
export function runLogic(s: SolverState, level: TechniqueLevel): LogicResult {
  const usage: Record<string, number> = {};
  let maxLevel: 0 | 1 | 2 = 0;
  let contradiction = false;

  const run = (t: Technique): number => {
    const r = t.apply(s);
    if (r > 0) usage[t.name] = (usage[t.name] ?? 0) + 1;
    return r;
  };

  outer: while (s.unknownCount > 0) {
    // 기본 기법 고정점
    let progress = true;
    while (progress && s.unknownCount > 0) {
      progress = false;
      for (const t of basicTechniques) {
        const r = run(t);
        if (r === FAIL) {
          contradiction = true;
          break outer;
        }
        if (r > 0) {
          progress = true;
          if (maxLevel < 1) maxLevel = 1;
        }
      }
    }
    if (s.unknownCount === 0 || level === "basic") break;

    // 막혔으면 고급 기법을 하나씩: 진전이 생기면 기본 기법으로 돌아간다
    let advanced = false;
    for (const t of advancedTechniques) {
      const r = run(t);
      if (r === FAIL) {
        contradiction = true;
        break outer;
      }
      if (r > 0) {
        advanced = true;
        maxLevel = 2;
        break;
      }
    }
    if (!advanced) break;
  }

  // 마지막 확인: 모든 칸·점 제약이 맞는지 (기법이 놓친 모순)
  if (!contradiction && s.unknownCount === 0 && !s.propagateAll()) contradiction = true;
  return {
    solved: !contradiction && s.isSolved(),
    contradiction,
    maxLevel,
    usage,
    edges: s.snapshot(),
  };
}
