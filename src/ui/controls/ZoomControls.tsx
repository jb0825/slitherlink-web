"use client";

import type { ReactNode } from "react";
import type { BoardViewport } from "@/ui/board/useViewport";
import gameStyles from "@/ui/game/Game.module.css";
import { FitIcon, ZoomInIcon, ZoomOutIcon } from "@/ui/icons/Icons";
import buttonStyles from "./Button.module.css";

/**
 * 보기 줄 (§8, §10.3): 보드 아래, 확대 기능이 켜졌을 때(맞춤 배율의 셀 < 44px)만 보인다.
 * 왼쪽에 지금 배율, 오른쪽에 축소·확대·맞춤 버튼(아이콘만 + aria-label).
 */
export function ZoomControls({
  viewport: v,
  disabled = false,
}: {
  viewport: BoardViewport;
  disabled?: boolean;
}) {
  const atMin = v.view.scale <= 1;
  const atMax = v.view.scale >= v.maxScale - 1e-6;
  return (
    <div className={gameStyles.zoom} role="group" aria-label="보기">
      <span className={gameStyles.kind}>배율 {Math.round(v.view.scale * 100)}%</span>
      <div className={gameStyles.actions}>
        <ZoomButton
          label="축소"
          icon={<ZoomOutIcon />}
          disabled={disabled || atMin}
          onClick={v.zoomOut}
        />
        <ZoomButton
          label="확대"
          icon={<ZoomInIcon />}
          disabled={disabled || atMax}
          onClick={v.zoomIn}
        />
        <ZoomButton label="맞춤" icon={<FitIcon />} disabled={disabled || atMin} onClick={v.fit} />
      </div>
    </div>
  );
}

function ZoomButton({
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
      className={`${buttonStyles.button} ${buttonStyles.iconOnly}`}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <span className={buttonStyles.icon}>{icon}</span>
    </button>
  );
}
