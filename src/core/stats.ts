// 통계: 플레이 횟수·클리어 횟수 (AGENTS.md §12). 프레임워크 무관 순수 함수만 둔다.
// 모든 함수는 입력을 바꾸지 않고, 변화가 없으면 같은 객체를 돌려준다.

import { DIFFICULTIES } from "./config";
import type { Difficulty } from "./types";

export interface Counts {
  readonly played: number;
  readonly cleared: number;
}

/** `slitherlink:v1:stats` 저장 형식 (§12.3). 없는 크기·난이도 항목은 0으로 본다 */
export interface Stats {
  readonly bySize: { readonly [size: string]: { readonly [D in Difficulty]?: Counts } };
}

export const ZERO_COUNTS: Counts = { played: 0, cleared: 0 };

export function emptyStats(): Stats {
  return { bySize: {} };
}

/** 크기·난이도 하나의 횟수. 없으면 0 */
export function countsOf(stats: Stats, size: number, difficulty: Difficulty): Counts {
  return stats.bySize[String(size)]?.[difficulty] ?? ZERO_COUNTS;
}

function bump(stats: Stats, size: number, difficulty: Difficulty, field: keyof Counts): Stats {
  const key = String(size);
  const prev = countsOf(stats, size, difficulty);
  return {
    bySize: {
      ...stats.bySize,
      [key]: { ...stats.bySize[key], [difficulty]: { ...prev, [field]: prev[field] + 1 } },
    },
  };
}

/** 플레이 +1 */
export function recordPlay(stats: Stats, size: number, difficulty: Difficulty): Stats {
  return bump(stats, size, difficulty, "played");
}

/** 클리어 +1 */
export function recordClear(stats: Stats, size: number, difficulty: Difficulty): Stats {
  return bump(stats, size, difficulty, "cleared");
}

/** 주어진 크기들(보통 활성 크기)의 합계 */
export function totalCounts(stats: Stats, sizes: readonly number[]): Counts {
  let played = 0;
  let cleared = 0;
  for (const n of sizes) {
    for (const d of DIFFICULTIES) {
      const c = countsOf(stats, n, d);
      played += c.played;
      cleared += c.cleared;
    }
  }
  return { played, cleared };
}

/** 퍼즐 하나의 집계 관련 상태 (§12.2) */
export interface PlayProgress {
  readonly size: number;
  readonly difficulty: Difficulty;
  /** 선이나 X가 하나라도 그려져 있는가 */
  readonly marked: boolean;
  /** 완전히 클리어했는가 (§3.4) */
  readonly cleared: boolean;
  readonly playCounted: boolean;
  readonly clearCounted: boolean;
}

export interface CountResult {
  readonly stats: Stats;
  readonly playCounted: boolean;
  readonly clearCounted: boolean;
  /** 이번 호출로 통계가 바뀌었는가. 바뀌었으면 통계와 플래그를 함께 즉시 저장한다 */
  readonly changed: boolean;
}

/**
 * 퍼즐 상태가 바뀐 뒤 통계를 반영한다 (§12.2).
 * - 처음으로 선·X가 생기면 플레이 +1 (playCounted가 이미 true면 세지 않음)
 * - 처음으로 클리어하면 클리어 +1 (clearCounted가 이미 true면 세지 않음)
 * 선을 모두 지워도, 초기화해도 플래그는 되돌리지 않는다. 정답 확인은 선을 그은 적이 없으면 세지 않는다
 * (호출하는 쪽이 정답 확인 직후에는 이 함수를 부르지 않는다: 정답 선은 플레이어 입력이 아니다).
 */
export function countProgress(stats: Stats, p: PlayProgress): CountResult {
  let next = stats;
  let { playCounted, clearCounted } = p;
  if (!playCounted && (p.marked || p.cleared)) {
    next = recordPlay(next, p.size, p.difficulty);
    playCounted = true;
  }
  if (!clearCounted && p.cleared) {
    next = recordClear(next, p.size, p.difficulty);
    clearCounted = true;
  }
  return { stats: next, playCounted, clearCounted, changed: next !== stats };
}

/**
 * 저장된 통계 → Stats. 최상위 형식이 어긋나면(객체가 아님, bySize 없음) 손상으로 보고 null.
 * 항목 단위로는 관대하게 읽는다: 알 수 없는 난이도·잘못된 숫자는 버리고(=0) 나머지는 살린다.
 */
export function parseStats(value: unknown): Stats | null {
  if (!isRecord(value) || !isRecord(value.bySize)) return null;
  const bySize: Record<string, Partial<Record<Difficulty, Counts>>> = {};
  for (const [key, entry] of Object.entries(value.bySize)) {
    if (!/^[1-9]\d*$/.test(key) || !isRecord(entry)) continue;
    const out: Partial<Record<Difficulty, Counts>> = {};
    for (const d of DIFFICULTIES) {
      const c = entry[d];
      if (!isRecord(c)) continue;
      out[d] = { played: toCount(c.played), cleared: toCount(c.cleared) };
    }
    bySize[key] = out;
  }
  return { bySize };
}

function toCount(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
