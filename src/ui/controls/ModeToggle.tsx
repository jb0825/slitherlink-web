"use client";

import type { InputMode } from "@/state/game";
import { CrossIcon, LineIcon } from "@/ui/icons/Icons";
import { Segmented, type SegmentedOption } from "./Segmented";

const OPTIONS: readonly SegmentedOption<InputMode>[] = [
  { value: "line", label: "선 그리기", icon: <LineIcon /> },
  { value: "cross", label: "X 그리기", icon: <CrossIcon /> },
];

/** 선 그리기 / X 그리기 입력 모드 토글 (§3.1) */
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
    />
  );
}
