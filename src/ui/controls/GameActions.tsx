"use client";

import type { ReactNode } from "react";
import type { InputMode } from "@/state/game";
import gameStyles from "@/ui/game/Game.module.css";
import { EyeIcon, ResetIcon } from "@/ui/icons/Icons";
import buttonStyles from "./Button.module.css";
import { ModeToggle } from "./ModeToggle";

/**
 * 하단 조작 바 (§10.3): 왼쪽에 선 그리기/X 그리기 토글, 오른쪽에 "정답 확인"(§3.5)·"초기화"(§3.6).
 * 모바일에서 엄지가 닿도록 보드 아래에 두고, 한 줄에 들어가도록 오른쪽 두 버튼은 아이콘만 보인다.
 * 종료된 퍼즐(cleared/revealed)이면 모두 비활성화한다.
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
  /** 새 게임 준비 중·일시정지 등 잠시 잠글 때 */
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
        <ActionButton label="정답 확인" icon={<EyeIcon />} disabled={locked} onClick={onReveal} />
        <ActionButton label="초기화" icon={<ResetIcon />} disabled={locked} onClick={onReset} />
      </div>
    </div>
  );
}

/** 데스크톱은 아이콘 + 글자, 모바일(767px 이하)은 아이콘만 (Button.module.css `iconOnlyMobile`) */
function ActionButton({
  label,
  icon,
  disabled,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`${buttonStyles.button} ${buttonStyles.iconOnlyMobile}`}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <span className={buttonStyles.icon}>{icon}</span>
      <span className={buttonStyles.label}>{label}</span>
    </button>
  );
}
