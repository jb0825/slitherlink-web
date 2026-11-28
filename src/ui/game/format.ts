import type { Difficulty } from "@/core/types";

/** 난이도 표시 이름 */
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: "쉬움", hard: "어려움" };

/** 경과 시간 표시: 1시간 미만 "m:ss", 이상 "h:mm:ss" */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** 경과 시간 낭독용: "3분 5초" */
export function describeElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  const parts = [];
  if (h > 0) parts.push(`${h}시간`);
  if (h > 0 || m > 0) parts.push(`${m}분`);
  parts.push(`${s}초`);
  return parts.join(" ");
}
