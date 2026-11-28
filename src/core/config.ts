// 지원 크기·난이도 설정. 크기를 하드코딩하지 말고 이 파일만 참조한다 (AGENTS.md §8).

import type { Difficulty } from "./types";

export interface SizeConfig {
  /** 한 변의 칸 수 (N×N) */
  readonly n: number;
  /** 사용자에게 노출 여부. 1차는 5·7·10만 활성 */
  readonly enabled: boolean;
}

export const SIZES: readonly SizeConfig[] = [
  { n: 5, enabled: true },
  { n: 7, enabled: true },
  { n: 10, enabled: true },
  { n: 12, enabled: false },
  { n: 15, enabled: false },
  { n: 30, enabled: false },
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

export function isDifficulty(value: unknown): value is Difficulty {
  return value === "easy" || value === "hard";
}
