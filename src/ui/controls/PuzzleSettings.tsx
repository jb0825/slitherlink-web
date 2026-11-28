"use client";

import { DIFFICULTIES, enabledSizes } from "@/core/config";
import type { Difficulty } from "@/core/types";
import { DIFFICULTY_LABEL } from "@/ui/game/format";
import gameStyles from "@/ui/game/Game.module.css";
import styles from "./Segmented.module.css";

/**
 * 설정 바 (§10.3): 크기·난이도 선택과 "새 문제" (t8-2).
 * 크기·난이도를 고르면 바로 그 조합의 새 문제를 요청한다. 진행 중 확인(§3.7)은 부르는 쪽(Game)이 한다.
 * 선택 표시는 부르는 쪽이 넘긴 값(준비 중인 요청 또는 현재 퍼즐)을 그대로 따르므로,
 * 확인 대화상자에서 취소하면 원래 선택으로 돌아온다.
 */
export function PuzzleSettings({
  size,
  difficulty,
  disabled = false,
  onSelect,
}: {
  size: number;
  difficulty: Difficulty;
  disabled?: boolean;
  onSelect: (size: number, difficulty: Difficulty) => void;
}) {
  return (
    <div className={gameStyles.bar} role="group" aria-label="문제 설정">
      <fieldset className={styles.group} disabled={disabled}>
        <legend className={styles.legend}>크기</legend>
        {enabledSizes().map((n) => (
          <label key={n} className={styles.option}>
            <input
              className={styles.input}
              type="radio"
              name="puzzle-size"
              value={n}
              checked={size === n}
              onChange={() => onSelect(n, difficulty)}
            />
            <span className={styles.label}>
              {n}×{n}
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset className={styles.group} disabled={disabled}>
        <legend className={styles.legend}>난이도</legend>
        {DIFFICULTIES.map((d) => (
          <label key={d} className={styles.option}>
            <input
              className={styles.input}
              type="radio"
              name="puzzle-difficulty"
              value={d}
              checked={difficulty === d}
              onChange={() => onSelect(size, d)}
            />
            <span className={styles.label}>{DIFFICULTY_LABEL[d]}</span>
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        className={`${gameStyles.button} ${gameStyles.primary}`}
        disabled={disabled}
        onClick={() => onSelect(size, difficulty)}
      >
        새 문제
      </button>
    </div>
  );
}
