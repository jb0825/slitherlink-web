// 지원 크기·난이도 설정. 크기를 하드코딩하지 말고 이 파일만 참조한다 (AGENTS.md §8).

import type { Difficulty } from "./types";

/**
 * 문제 공급 방식 (§5.5). 앱은 "묶음 → 소진 시 런타임 생성" 순서로 공급한다.
 * - pack: public/packs/의 사전 생성 묶음에서 아직 내지 않은 문제를 꺼낸다
 * - runtime: Worker에서 새로 생성한다
 * 둘 다 true면 묶음을 먼저 쓰고 소진되면 생성한다. runtime이 false인데 묶음이 소진되면
 * 그 크기·난이도의 출제 이력을 비우고 묶음을 처음부터 다시 쓴다.
 */
export interface PuzzleSourceConfig {
  readonly pack: boolean;
  readonly runtime: boolean;
}

export interface SizeConfig {
  /** 한 변의 칸 수 (N×N) */
  readonly n: number;
  /** 사용자에게 노출 여부 (t15에서 12·15·30 활성) */
  readonly enabled: boolean;
  /** 문제 공급 방식 */
  readonly source: PuzzleSourceConfig;
}

const PACK_THEN_RUNTIME: PuzzleSourceConfig = { pack: true, runtime: true };

export const SIZES: readonly SizeConfig[] = [
  { n: 5, enabled: true, source: PACK_THEN_RUNTIME },
  { n: 7, enabled: true, source: PACK_THEN_RUNTIME },
  { n: 10, enabled: true, source: PACK_THEN_RUNTIME },
  { n: 12, enabled: true, source: PACK_THEN_RUNTIME },
  { n: 15, enabled: true, source: PACK_THEN_RUNTIME },
  // 30×30은 런타임 생성이 느려(어려움 데스크톱 약 4초, 모바일은 그 몇 배) 묶음만 돌려 쓴다 (§5.4, t15-1)
  { n: 30, enabled: true, source: { pack: true, runtime: false } },
];

export const DIFFICULTIES: readonly Difficulty[] = ["easy", "hard"];

export const DEFAULT_SIZE = 5;
export const DEFAULT_DIFFICULTY: Difficulty = "easy";

/** 활성화된 크기 목록 (오름차순) */
export function enabledSizes(): number[] {
  return SIZES.filter((s) => s.enabled).map((s) => s.n);
}

export function isEnabledSize(n: number): boolean {
  return SIZES.some((s) => s.n === n && s.enabled);
}

/** 크기별 문제 공급 방식. 목록에 없는 크기는 런타임 생성만 */
export function puzzleSource(n: number): PuzzleSourceConfig {
  return SIZES.find((s) => s.n === n)?.source ?? { pack: false, runtime: true };
}

export function isDifficulty(value: unknown): value is Difficulty {
  return value === "easy" || value === "hard";
}
