// ConfirmDialog 문구 (AGENTS.md §3.5, §3.6, §3.7). 문구는 명세에 고정되어 있으므로 한곳에 모은다.

import type { Difficulty } from "@/core/types";

export type ConfirmRequest =
  | { readonly kind: "reveal" }
  | { readonly kind: "reset" }
  /** 진행 중인 퍼즐을 그만두고 이 크기·난이도의 새 게임으로 (§3.7) */
  | { readonly kind: "leave"; readonly size: number; readonly difficulty: Difficulty };

export interface ConfirmCopy {
  readonly title: string;
  readonly description?: string;
  readonly confirmLabel: string;
  /** 되돌릴 수 없는 동작(정답 보기·초기화)은 --color-clue-error 계열 버튼 (§3.5) */
  readonly danger: boolean;
}

export const CONFIRM_COPY: Record<ConfirmRequest["kind"], ConfirmCopy> = {
  reveal: {
    title: "정답을 확인하시겠습니까?",
    description: "정답을 보면 이 퍼즐은 종료됩니다.",
    confirmLabel: "정답 보기",
    danger: true,
  },
  reset: {
    title: "현재 퍼즐을 처음부터 다시 푸시겠습니까?",
    confirmLabel: "초기화",
    danger: true,
  },
  leave: {
    title: "진행 중인 퍼즐을 그만두시겠습니까?",
    description: "지금까지 푼 내용은 사라집니다.",
    confirmLabel: "새 게임",
    danger: false,
  },
};
