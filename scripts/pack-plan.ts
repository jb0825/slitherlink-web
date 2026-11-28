// 앱에 싣는 문제 묶음 목록 (AGENTS.md §5.5). `pnpm gen:pack --all`이 이 목록대로 public/packs/를 다시 만든다.
//
// 같은 시드는 난이도와 상관없이 같은 루프에서 출발하므로(generate.ts), 난이도마다 시드 범위를 겹치지 않게 둔다.
// 겹치면 쉬움과 어려움이 같은 정답 루프를 갖게 되고, verify-pack이 실패로 본다.
import type { Difficulty } from "../src/core/types";

export interface PackPlan {
  readonly size: number;
  readonly difficulty: Difficulty;
  readonly count: number;
  readonly seed: number;
}

/** 난이도별 시작 시드 */
export const PACK_SEED_BASE: Record<Difficulty, number> = { easy: 1, hard: 1_000_001 };

export const PACK_PLAN: readonly PackPlan[] = [5, 7, 10].flatMap((size) =>
  (["easy", "hard"] as const).map((difficulty) => ({
    size,
    difficulty,
    count: 100,
    seed: PACK_SEED_BASE[difficulty],
  })),
);
