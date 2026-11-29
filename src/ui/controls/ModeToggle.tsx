"use client";

import type { InputMode } from "@/state/game";
import { CrossIcon, LineIcon } from "@/ui/icons/Icons";
import { Segmented, type SegmentedOption } from "./Segmented";

const OPTIONS: readonly SegmentedOption<InputMode>[] = [
  { value: "line", label: "선 그리기", icon: <LineIcon /> },
  // X는 아이콘이 대신한다. 스크린 리더에는 "X 그리기"로 읽힌다
  { value: "cross", label: "그리기", icon: <CrossIcon />, ariaLabel: "X 그리기" },
];

/** 선 그리기 / X 그리기 입력 모드 토글 (§3.1). 모바일에서는 작게, 아주 좁으면 아이콘만 (§10.3) */
export function ModeToggle({
  mode,
  onChange,
  disabled = false,
}: {
  mode: InputMode;
  onChange: (mode: InputMode) => void;
  disabled?: boolean;
}) {
  return (
    <Segmented
      name="input-mode"
      legend="입력 모드"
      options={OPTIONS}
      value={mode}
      onChange={onChange}
      disabled={disabled}
      responsive
    />
  );
}
