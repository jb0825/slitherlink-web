"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Difficulty, Puzzle } from "@/core/types";
import { shouldConfirmLeave } from "@/state/game";
import {
  getSnapshot,
  initGame,
  pauseTimer,
  resumeTimer,
  reset,
  reveal,
  setMode,
  startAutoSave,
  startPuzzle,
  tap,
  updateSettings,
} from "@/state/store";
import { getPuzzleSupply } from "@/state/supply";
import { Board } from "@/ui/board/Board";
import { GameActions } from "@/ui/controls/GameActions";
import { PuzzleSettings } from "@/ui/controls/PuzzleSettings";
import { ConfirmDialog } from "@/ui/dialog/ConfirmDialog";
import { CONFIRM_COPY, type ConfirmRequest } from "./confirmCopy";
import { EndPanel } from "./EndPanel";
import { DIFFICULTY_LABEL } from "./format";
import { createPuzzleRequester, errorMessage, IDLE, type RequestState } from "./puzzleRequest";
import { Timer } from "./Timer";
import { useGameStore } from "./useGameStore";
import styles from "./Game.module.css";

/** 생성이 이보다 오래 걸리면 취소 버튼을 보여준다 (§5.4 "오래 걸리면 취소") */
export const CANCEL_DELAY_MS = 1000;

type InitState = { kind: "pending" } | { kind: "done" } | { kind: "error"; message: string };

/**
 * 게임 루트 (클라이언트 전용). 저장된 퍼즐 복원·자동 저장·탭 숨김 시 타이머 정지를 맡고,
 * 설정 바 → 정보 줄(크기·난이도·타이머) → 보드 → 종료 안내 → 하단 조작 바 순서로 배치한다(§10.3).
 */
export function Game() {
  const { game, settings } = useGameStore();
  const [init, setInit] = useState<InitState>({ kind: "pending" });
  const [request, setRequest] = useState<RequestState>(IDLE);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  // 복원 또는 첫 퍼즐 (§11.4)
  useEffect(() => {
    let alive = true;
    initGame(getPuzzleSupply().provide).then(
      () => alive && setInit({ kind: "done" }),
      (err: unknown) => alive && setInit({ kind: "error", message: errorMessage(err) }),
    );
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

  // 새 문제 요청: 한 번에 하나, 취소 가능 (§5.4)
  const requester = useMemo(
    () =>
      createPuzzleRequester({
        provide: (size, difficulty, options) =>
          getPuzzleSupply().provide(size, difficulty, options),
        onPuzzle: (puzzle: Puzzle, size, difficulty) => {
          updateSettings({ size, difficulty });
          startPuzzle(puzzle);
        },
        onChange: setRequest,
      }),
    [],
  );
  useEffect(() => () => requester.cancel(), [requester]);

  const loading = request.kind === "loading";

  /** 설정 바·종료 안내에서 새 문제를 고를 때. 진행 중인 퍼즐에 입력이 있으면 먼저 확인한다 (§3.7) */
  const choosePuzzle = useCallback(
    (size: number, difficulty: Difficulty) => {
      if (shouldConfirmLeave(getSnapshot().game)) setConfirm({ kind: "leave", size, difficulty });
      else void requester.request(size, difficulty);
    },
    [requester],
  );

  const onConfirm = () => {
    const c = confirm;
    setConfirm(null);
    if (!c) return;
    if (c.kind === "reveal") reveal();
    else if (c.kind === "reset") reset();
    else void requester.request(c.size, c.difficulty);
  };

  // 설정 바 선택 표시: 준비 중이거나 확인 중인 요청 → 현재 퍼즐 → 마지막 설정
  const shown =
    request.kind === "loading"
      ? request
      : confirm?.kind === "leave"
        ? confirm
        : game
          ? { size: game.puzzle.rows, difficulty: game.puzzle.difficulty }
          : { size: settings.size, difficulty: settings.difficulty };

  const copy = CONFIRM_COPY[confirm?.kind ?? "reveal"];
  const status = game?.status;

  return (
    <section className={styles.game} aria-label="게임">
      <PuzzleSettings
        size={shown.size}
        difficulty={shown.difficulty}
        disabled={!game && init.kind === "pending"}
        onSelect={choosePuzzle}
      />

      <div className={styles.info}>
        {loading ? (
          <LoadingStatus key={request.id} onCancel={requester.cancel} />
        ) : game ? (
          <span className={styles.kind}>
            {game.puzzle.rows}×{game.puzzle.cols} · {DIFFICULTY_LABEL[game.puzzle.difficulty]}
          </span>
        ) : (
          <span className={styles.status} role="status">
            {init.kind === "error" ? "" : "문제를 준비하는 중…"}
          </span>
        )}
        {game && <Timer running={game.timerStartedAt != null} />}
      </div>

      {(request.kind === "error" || (!game && init.kind === "error")) && (
        <p className={styles.error} role="alert">
          문제를 불러오지 못했습니다:{" "}
          {request.kind === "error" ? request.message : init.kind === "error" ? init.message : ""}
        </p>
      )}

      {game && (
        <>
          <Board game={game} mode={settings.mode} onTapEdge={tap} disabled={loading} />

          {status !== "playing" && status && (
            <EndPanel
              status={status}
              elapsedMs={game.elapsedMs}
              kind={{ size: game.puzzle.rows, difficulty: game.puzzle.difficulty }}
              busy={loading}
              onStart={choosePuzzle}
            />
          )}

          <GameActions
            mode={settings.mode}
            playing={status === "playing"}
            disabled={loading}
            onModeChange={setMode}
            onReveal={() => setConfirm({ kind: "reveal" })}
            onReset={() => setConfirm({ kind: "reset" })}
          />
        </>
      )}

      <ConfirmDialog
        open={confirm != null}
        title={copy.title}
        description={copy.description}
        confirmLabel={copy.confirmLabel}
        danger={copy.danger}
        onConfirm={onConfirm}
        onCancel={() => setConfirm(null)}
      />
    </section>
  );
}

/** 새 문제 준비 중 표시. CANCEL_DELAY_MS가 지나도 끝나지 않으면 취소 버튼을 보여준다 */
function LoadingStatus({ onCancel }: { onCancel: () => void }) {
  const [showCancel, setShowCancel] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setShowCancel(true), CANCEL_DELAY_MS);
    return () => clearTimeout(id);
  }, []);
  return (
    <span className={styles.loading}>
      <span className={styles.status} role="status">
        문제를 준비하는 중…
      </span>
      {showCancel && (
        <button type="button" className={styles.button} onClick={onCancel}>
          취소
        </button>
      )}
    </span>
  );
}
