// 게임 화면의 보드 팝업 선택 (AGENTS.md §3.4~§3.8). 팝업 자리는 하나뿐이라 동시에 두 개가 뜨지 않는다.
// React와 무관한 순수 함수라 단위 테스트로 검증한다.

import type { PuzzleStatus } from "@/core/types";
import type { ConfirmRequest } from "./confirmCopy";

export type PopupKind =
  | { readonly kind: "confirm"; readonly request: ConfirmRequest }
  | { readonly kind: "paused" }
  | { readonly kind: "cleared" };

/**
 * 우선순위: 확인 요청 → 일시정지 → 클리어 결과(닫지 않았을 때).
 * 정답 확인(revealed)한 퍼즐은 팝업을 띄우지 않는다. 정답 선을 그대로 보여준다.
 */
export function selectPopup({
  confirm,
  paused,
  status,
  clearClosed,
}: {
  confirm: ConfirmRequest | null;
  paused: boolean;
  status: PuzzleStatus | undefined;
  clearClosed: boolean;
}): PopupKind | null {
  if (confirm) return { kind: "confirm", request: confirm };
  if (paused) return { kind: "paused" };
  if (status === "cleared" && !clearClosed) return { kind: "cleared" };
  return null;
}
