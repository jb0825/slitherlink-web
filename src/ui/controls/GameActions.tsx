"use client";

import type { ReactNode } from "react";
import type { InputMode } from "@/state/game";
import gameStyles from "@/ui/game/Game.module.css";
import { EyeIcon, ReplayIcon, ResetIcon, UndoIcon } from "@/ui/icons/Icons";
import buttonStyles from "./Button.module.css";
import { ModeToggle } from "./ModeToggle";

/**
 * 하단 조작 바 (§10.3): 왼쪽에 선 그리기/X 그리기 토글, 오른쪽에 "되돌리기"(§3.12)·"정답 확인"(§3.5)·"초기화"(§3.6).
 * 오른쪽 세 버튼은 테두리 하나로 묶고 세로선으로 나눈다. 모바일에서 엄지가 닿도록 보드 아래에 두고,
 * 한 줄에 들어가도록 오른쪽 버튼은 아이콘만, 모드 토글은 작게 보인다.
 * 종료된 퍼즐(cleared/revealed)이면 토글·되돌리기·정답 확인을 비활성화하고, "초기화" 자리는 "다시 풀기"(§3.11)로 바뀐다.
 */
export function GameActions({
  mode,
  playing,
  disabled = false,
  canUndo,
  onModeChange,
  onUndo,
  onReveal,
  onReset,
  onReplay,
}: {
  mode: InputMode;
  /** 퍼즐 상태가 `playing`인가 */
  playing: boolean;
  /** 새 게임 준비 중·일시정지 등 잠시 잠글 때 */
  disabled?: boolean;
  /** 되돌릴 이력이 있는가 (§3.12) */
  canUndo: boolean;
  onModeChange: (mode: InputMode) => void;
  onUndo: () => void;
  onReveal: () => void;
  onReset: () => void;
  /** 종료된 퍼즐을 처음부터 다시 풀기 (§3.11) */
  onReplay: () => void;
}) {
  const locked = !playing || disabled;
  return (
    <div className={gameStyles.controls} role="group" aria-label="조작">
      <ModeToggle mode={mode} onChange={onModeChange} disabled={locked} />
      <div className={gameStyles.actionGroup}>
        <ActionButton
          label="되돌리기"
          icon={<UndoIcon />}
          disabled={locked || !canUndo}
          onClick={onUndo}
        />
        <ActionButton label="정답 확인" icon={<EyeIcon />} disabled={locked} onClick={onReveal} />
        {playing ? (
          <ActionButton label="초기화" icon={<ResetIcon />} disabled={locked} onClick={onReset} />
        ) : (
          <ActionButton
            label="다시 풀기"
            icon={<ReplayIcon />}
            disabled={disabled}
            onClick={onReplay}
          />
        )}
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
      className={`${buttonStyles.button} ${buttonStyles.ghost} ${buttonStyles.iconOnlyMobile}`}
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
