"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DEFAULT_DIFFICULTY } from "@/core/config";
import type { Difficulty, Puzzle } from "@/core/types";
import { DEFAULT_SETTINGS, shouldConfirmLeave } from "@/state/game";
import {
  getSnapshot,
  initGame,
  pauseTimer,
  replay,
  resumeTimer,
  reset,
  reveal,
  startAutoSave,
  startPuzzle,
  updateSettings,
} from "@/state/store";
import { getPuzzleSupply } from "@/state/supply";
import type { ConfirmRequest } from "./confirmCopy";
import { createPuzzleRequester, errorMessage, IDLE, type RequestState } from "./puzzleRequest";
import { useGameStore } from "./useGameStore";
import type { View } from "@/ui/app/view";

export type InitState = { kind: "pending" } | { kind: "done" } | { kind: "error"; message: string };

/**
 * 타이머가 돌아야 하는가 (§3.8, §3.10, §12.1).
 * 게임 화면을 보고 있고(통계·도움말 화면이 아님), 탭이 보이며, 플레이어가 일시정지하지 않았을 때만 돈다.
 * `playing`이 아닌 퍼즐은 store 쪽(resumeTimer)에서 다시 걸러진다.
 */
export function shouldRunTimer({
  view,
  visible,
  paused,
}: {
  view: View;
  visible: boolean;
  paused: boolean;
}): boolean {
  return view === "game" && visible && !paused;
}

/**
 * 게임 화면과 사이드바가 함께 쓰는 게임 제어 (App에서 한 번 만든다).
 * - 저장된 퍼즐 복원·자동 저장 (§11)
 * - 새 게임 요청: 한 번에 하나, 취소 가능 (§5.4), 진행 중이면 확인 (§3.7)
 * - 정답 확인·초기화 확인 (§3.5, §3.6), 종료된 퍼즐 다시 풀기 (§3.11, 확인 없음)
 * - 타이머: 일시정지·탭 숨김·통계·도움말 화면에서 멈춘다
 */
export function useGameController({ view }: { view: View }) {
  const snapshot = useGameStore();
  const { game, settings } = snapshot;
  const [init, setInit] = useState<InitState>({ kind: "pending" });
  const [request, setRequest] = useState<RequestState>(IDLE);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [visible, setVisible] = useState(true);
  /** 일시정지한 퍼즐 id. 새 퍼즐이 오면 자동으로 풀린다(id가 달라지므로) */
  const [pausedId, setPausedId] = useState<string | null>(null);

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

  // 탭 숨김 여부 (t7-6)
  useEffect(() => {
    const update = () => setVisible(document.visibilityState !== "hidden");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  const puzzleId = game?.puzzle.id ?? null;
  const status = game?.status;
  const paused = status === "playing" && pausedId != null && pausedId === puzzleId;
  const run = shouldRunTimer({ view, visible, paused });

  // 타이머 정지·재개. 새 퍼즐·초기화·복원 뒤에도 같은 규칙을 다시 적용한다
  useEffect(() => {
    if (puzzleId == null) return;
    if (run) resumeTimer();
    else pauseTimer();
  }, [run, puzzleId, status]);

  const setPaused = useCallback(
    (next: boolean) => setPausedId(next ? (getSnapshot().game?.puzzle.id ?? null) : null),
    [],
  );

  const requester = useMemo(
    () =>
      createPuzzleRequester({
        provide: (size, difficulty, options) =>
          getPuzzleSupply().provide(size, difficulty, options),
        onPuzzle: (puzzle: Puzzle, size, difficulty) => {
          // 게임판 크기가 바뀌면 입력 모드도 기본값(선 그리기)으로 되돌린다
          const sizeChanged = getSnapshot().game?.puzzle.rows !== size;
          updateSettings(
            sizeChanged ? { size, difficulty, mode: DEFAULT_SETTINGS.mode } : { size, difficulty },
          );
          startPuzzle(puzzle);
        },
        onChange: setRequest,
      }),
    [],
  );
  useEffect(() => () => requester.cancel(), [requester]);

  /** 새 게임을 고를 때. 진행 중인 퍼즐에 입력이 있으면 먼저 확인한다 (§3.7) */
  const choosePuzzle = useCallback(
    (size: number, difficulty: Difficulty) => {
      if (shouldConfirmLeave(getSnapshot().game)) setConfirm({ kind: "leave", size, difficulty });
      else void requester.request(size, difficulty);
    },
    [requester],
  );

  const confirmNow = () => {
    const c = confirm;
    setConfirm(null);
    if (!c) return;
    if (c.kind === "reveal") reveal();
    else if (c.kind === "reset") reset();
    else void requester.request(c.size, c.difficulty);
  };

  // 선택 표시: 준비 중이거나 확인 중인 요청 → 현재 퍼즐 → 마지막 설정
  const shown: { size: number; difficulty: Difficulty } =
    request.kind === "loading"
      ? request
      : confirm?.kind === "leave"
        ? confirm
        : game
          ? { size: game.puzzle.rows, difficulty: game.puzzle.difficulty }
          : { size: settings.size, difficulty: settings.difficulty };

  /**
   * 사이드바의 크기 메뉴. 지금 보이는 크기면 그대로 두고, 아니면 기본 난이도(쉬움)로 새 게임.
   * 크기를 바꾸면 난이도·입력 모드 토글은 항상 기본값으로 돌아간다(모드는 onPuzzle에서).
   */
  const selectSize = (size: number) => {
    if (size === shown.size && (game || request.kind === "loading")) return;
    choosePuzzle(size, DEFAULT_DIFFICULTY);
  };

  return {
    /** store 스냅샷 (되돌리기 이력 포함, §3.12) */
    snapshot,
    /** 게임 화면을 보고 있는가 (통계·도움말이 아님). 키보드 단축키를 이때만 받는다 */
    active: view === "game",
    game,
    settings,
    init,
    request,
    loading: request.kind === "loading",
    cancelRequest: requester.cancel,
    confirm,
    askConfirm: setConfirm,
    confirmNow,
    replay: () => replay(),
    cancelConfirm: () => setConfirm(null),
    choosePuzzle,
    selectSize,
    shown,
    paused,
    setPaused,
  };
}

export type GameController = ReturnType<typeof useGameController>;
