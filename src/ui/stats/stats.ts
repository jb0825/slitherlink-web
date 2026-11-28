// 통계 화면 표시용 데이터 (§12.1). 순수 함수라 화면과 따로 테스트한다.

import { DIFFICULTIES, enabledSizes } from "@/core/config";
import { countsOf, totalCounts, type Counts, type Stats } from "@/core/stats";
import type { Difficulty } from "@/core/types";

export interface StatsRow {
  readonly difficulty: Difficulty;
  readonly counts: Counts;
}

export interface StatsGroup {
  readonly size: number;
  readonly rows: readonly StatsRow[];
}

export interface StatsSummary {
  readonly total: Counts;
  /** 활성 크기(§8)만, 크기 오름차순. 크기마다 모든 난이도 행이 있다(없으면 0) */
  readonly groups: readonly StatsGroup[];
}

export function summarizeStats(
  stats: Stats,
  sizes: readonly number[] = enabledSizes(),
): StatsSummary {
  return {
    total: totalCounts(stats, sizes),
    groups: sizes.map((size) => ({
      size,
      rows: DIFFICULTIES.map((difficulty) => ({
        difficulty,
        counts: countsOf(stats, size, difficulty),
      })),
    })),
  };
}
