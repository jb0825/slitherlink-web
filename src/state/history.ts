// 되돌리기 이력 (AGENTS.md §3.12). React·브라우저에 의존하지 않는 순수 함수만 둔다.
// 다시하기(redo)는 만들지 않으므로 이력은 되돌릴 단계만 쌓는 스택 하나다.
//
// 불변 연결 리스트로 둔다: 기록·되돌리기가 O(1)이고 이전 이력 객체를 바꾸지 않는다
// (useSyncExternalStore 스냅샷에 그대로 넣을 수 있다). 메모리에만 두고 저장하지 않는다.

import type { EdgeState, EdgeStates } from "@/core/types";

/** 변 하나의 변화: 되돌리면 `edge`가 `from` 상태로 돌아간다 */
export interface EdgeChange {
  readonly edge: number;
  readonly from: EdgeState;
}

/** 한 단계 = 탭 1번(변 1개) 또는 초기화 1번(표시돼 있던 변 전부). 비어 있지 않다 */
export type HistoryStep = readonly EdgeChange[];

/** 가장 최근 단계가 맨 앞. 비어 있으면 null */
export type History = {
  readonly step: HistoryStep;
  readonly prev: History;
  readonly size: number;
} | null;

export const EMPTY_HISTORY: History = null;

/** 한 단계를 기록한다. 빈 단계(바뀐 변 없음)는 기록하지 않고 같은 이력을 돌려준다 */
export function push(history: History, step: HistoryStep): History {
  if (step.length === 0) return history;
  return { step, prev: history, size: (history?.size ?? 0) + 1 };
}

/** 마지막 단계를 꺼낸다. 이력이 비어 있으면 null */
export function undo(history: History): { step: HistoryStep; history: History } | null {
  if (!history) return null;
  return { step: history.step, history: history.prev };
}

export function canUndo(history: History): boolean {
  return history != null;
}

/** 두 변 상태의 차이를 한 단계로: 달라진 변마다 이전(before) 상태를 담는다 */
export function diffEdges(before: EdgeStates, after: EdgeStates): HistoryStep {
  const out: EdgeChange[] = [];
  for (let i = 0; i < before.length; i++) {
    if (before[i] !== after[i]) out.push({ edge: i, from: before[i] as EdgeState });
  }
  return out;
}
