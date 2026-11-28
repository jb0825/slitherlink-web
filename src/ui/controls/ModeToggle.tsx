"use client";

import type { InputMode } from "@/state/game";
import styles from "./Segmented.module.css";

const OPTIONS: { value: InputMode; label: string }[] = [
  { value: "line", label: "선" },
  { value: "cross", label: "X" },
];

/** 선 / X 입력 모드 토글 (§3.1). 라디오 그룹이라 방향키로도 바꿀 수 있다 */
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
    <fieldset className={styles.group} disabled={disabled}>
      <legend className={styles.legend}>입력 모드</legend>
      {OPTIONS.map(({ value, label }) => (
        <label key={value} className={styles.option}>
          <input
            className={styles.input}
            type="radio"
            name="input-mode"
            value={value}
            checked={mode === value}
            onChange={() => onChange(value)}
          />
          <span className={`${styles.label} ${styles.wide}`}>{label} 모드</span>
        </label>
      ))}
    </fieldset>
  );
}
