"use client";

import type { InputMode } from "@/state/game";
import gameStyles from "@/ui/game/Game.module.css";
import { EyeIcon, ResetIcon } from "@/ui/icons/Icons";
import buttonStyles from "./Button.module.css";
import { ModeToggle } from "./ModeToggle";

/**
 * 하단 조작 바 (§10.3): 왼쪽에 선 그리기/X 그리기 토글, 오른쪽에 "정답 확인"(§3.5)·"초기화"(§3.6).
 * 모바일에서 엄지가 닿도록 보드 아래에 둔다. 종료된 퍼즐(cleared/revealed)이면 모두 비활성화한다.
 */
export function GameActions({
  mode,
  playing,
  disabled = false,
  onModeChange,
  onReveal,
  onReset,
}: {
  mode: InputMode;
  /** 퍼즐 상태가 `playing`인가 */
  playing: boolean;
  /** 새 문제 준비 중·일시정지 등 잠시 잠글 때 */
  disabled?: boolean;
  onModeChange: (mode: InputMode) => void;
  onReveal: () => void;
  onReset: () => void;
}) {
  const locked = !playing || disabled;
  return (
    <div className={gameStyles.controls} role="group" aria-label="조작">
      <ModeToggle mode={mode} onChange={onModeChange} disabled={locked} />
      <div className={gameStyles.actions}>
        <button type="button" className={buttonStyles.button} disabled={locked} onClick={onReveal}>
          <EyeIcon className={buttonStyles.icon} />
          정답 확인
        </button>
        <button type="button" className={buttonStyles.button} disabled={locked} onClick={onReset}>
          <ResetIcon className={buttonStyles.icon} />
          초기화
        </button>
      </div>
    </div>
  );
}
