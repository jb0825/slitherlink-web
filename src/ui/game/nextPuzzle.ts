// 클리어 화면 "다음 문제"의 대상 (§3.4).
// - "같은 크기·난이도 새 문제": 방금 푼 퍼즐과 같은 크기·난이도
// - "다음 문제": 한 단계 위 — 쉬움 → 같은 크기 어려움 → 다음 활성 크기 쉬움.
//   가장 큰 활성 크기의 어려움이면 더 올라갈 곳이 없으므로 같은 크기·난이도.

import { enabledSizes } from "@/core/config";
import type { Difficulty } from "@/core/types";

export interface PuzzleKind {
  readonly size: number;
  readonly difficulty: Difficulty;
}

export function nextPuzzleKind(
  current: PuzzleKind,
  sizes: readonly number[] = enabledSizes(),
): PuzzleKind {
  if (current.difficulty === "easy") return { size: current.size, difficulty: "hard" };
  const larger = sizes.filter((n) => n > current.size);
  if (larger.length === 0) return current;
  return { size: Math.min(...larger), difficulty: "easy" };
}
