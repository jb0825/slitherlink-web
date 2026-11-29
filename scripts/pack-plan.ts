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

/**
 * 크기별 묶음 개수 (t15-2). 한 문제의 JSON은 대략 (힌트 N² + 정답 2N(N+1)) 바이트라
 * 30×30은 한 문제가 약 3KB다. 30×30은 런타임 생성을 쓰지 않고 묶음을 돌려 쓰므로(config.ts) 개수를 줄여
 * 묶음 파일을 약 150KB(gzip 전)로 묶는다. 한 판이 길어 50개면 소진되기 어렵다.
 */
export const PACK_COUNT: Record<number, number> = {
  5: 100,
  7: 100,
  10: 100,
  12: 100,
  15: 100,
  30: 50,
};

export const PACK_PLAN: readonly PackPlan[] = Object.entries(PACK_COUNT).flatMap(([n, count]) =>
  (["easy", "hard"] as const).map((difficulty) => ({
    size: Number(n),
    difficulty,
    count,
    seed: PACK_SEED_BASE[difficulty],
  })),
);
