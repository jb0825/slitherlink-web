"use client";

import { DIFFICULTIES } from "@/core/config";
import type { Difficulty } from "@/core/types";
import { DIFFICULTY_LABEL } from "@/ui/game/format";
import gameStyles from "@/ui/game/Game.module.css";
import buttonStyles from "./Button.module.css";
import { Segmented } from "./Segmented";

const OPTIONS = DIFFICULTIES.map((value) => ({ value, label: DIFFICULTY_LABEL[value] }));

/**
 * 설정 바 (§10.3): 난이도 선택과 "새 게임". 크기는 좌측 사이드바 메뉴에서 고른다.
 * 난이도를 고르면 바로 그 조합의 새 게임을 요청한다. 진행 중 확인(§3.7)은 부르는 쪽이 한다.
 * 선택 표시는 부르는 쪽이 넘긴 값(준비 중인 요청 또는 현재 퍼즐)을 따르므로,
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
      <Segmented
        name="puzzle-difficulty"
        legend="난이도"
        options={OPTIONS}
        value={difficulty}
        onChange={(d) => onSelect(size, d)}
        disabled={disabled}
      />
      <button
        type="button"
        className={`${buttonStyles.button} ${buttonStyles.primary}`}
        disabled={disabled}
        onClick={() => onSelect(size, difficulty)}
      >
        새 게임
      </button>
    </div>
  );
}
