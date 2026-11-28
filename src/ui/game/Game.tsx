"use client";

import { useCallback, useEffect, useState } from "react";
import type { Difficulty } from "@/core/types";
import {
  initGame,
  pauseTimer,
  resumeTimer,
  setMode,
  startAutoSave,
  startPuzzle,
  tap,
  updateSettings,
} from "@/state/store";
import { getPuzzleSupply } from "@/state/supply";
import { Board } from "@/ui/board/Board";
import { ModeToggle } from "@/ui/controls/ModeToggle";
import { EndPanel } from "./EndPanel";
import { Timer } from "./Timer";
import { useGameStore } from "./useGameStore";
import styles from "./Game.module.css";

const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: "쉬움", hard: "어려움" };

type LoadState = { kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string };

/**
 * 게임 루트 (클라이언트 전용). 저장된 퍼즐 복원·자동 저장·탭 숨김 시 타이머 정지를 맡고,
 * 보드·타이머·입력 모드·클리어 화면을 배치한다. 설정 바·정답 확인·초기화는 t8.
 */
export function Game() {
  const { game, settings } = useGameStore();
  const [load, setLoad] = useState<LoadState>({ kind: "idle" });

  // 복원 또는 첫 퍼즐 (§11.4)
  useEffect(() => {
    let alive = true;
    initGame(getPuzzleSupply().provide).catch((err: unknown) => {
      if (alive) setLoad({ kind: "error", message: errorMessage(err) });
    });
    return () => {
      alive = false;
    };
  }, []);

  // 경과 시간 자동 저장 (§11.3)
  useEffect(() => startAutoSave(), []);

  // 탭이 숨겨지면 타이머를 멈추고, 다시 보이면 재개한다 (t7-6)
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") pauseTimer();
      else resumeTimer();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const startNew = useCallback(async (size: number, difficulty: Difficulty) => {
    setLoad({ kind: "loading" });
    try {
      const puzzle = await getPuzzleSupply().provide(size, difficulty);
      updateSettings({ size, difficulty });
      startPuzzle(puzzle);
      setLoad({ kind: "idle" });
    } catch (err) {
      setLoad({ kind: "error", message: errorMessage(err) });
    }
  }, []);

  if (!game) {
    return (
      <section className={styles.game} aria-busy={load.kind !== "error"}>
        <p className={styles.status} role="status">
          {load.kind === "error"
            ? `문제를 불러오지 못했습니다: ${load.message}`
            : "문제를 준비하는 중…"}
        </p>
      </section>
    );
  }

  const { puzzle, status } = game;
  const playing = status === "playing";

  return (
    <section className={styles.game} aria-label="게임">
      <div className={styles.info}>
        <span className={styles.kind}>
          {puzzle.rows}×{puzzle.cols} · {DIFFICULTY_LABEL[puzzle.difficulty]}
        </span>
        <Timer running={game.timerStartedAt != null} />
      </div>

      <Board game={game} mode={settings.mode} onTapEdge={tap} />

      {playing ? (
        <div className={styles.controls}>
          <ModeToggle mode={settings.mode} onChange={setMode} />
        </div>
      ) : (
        <EndPanel
          status={status}
          elapsedMs={game.elapsedMs}
          kind={{ size: puzzle.rows, difficulty: puzzle.difficulty }}
          busy={load.kind === "loading"}
          onStart={startNew}
        />
      )}

      {load.kind === "error" && (
        <p className={styles.status} role="alert">
          문제를 불러오지 못했습니다: {load.message}
        </p>
      )}
    </section>
  );
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
