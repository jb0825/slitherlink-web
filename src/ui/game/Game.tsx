"use client";

import { useEffect, useState } from "react";
import { setMode, tap } from "@/state/store";
import { Board } from "@/ui/board/Board";
import buttonStyles from "@/ui/controls/Button.module.css";
import { GameActions } from "@/ui/controls/GameActions";
import { PuzzleSettings } from "@/ui/controls/PuzzleSettings";
import { PauseIcon, PlayIcon } from "@/ui/icons/Icons";
import { EndPanel } from "./EndPanel";
import { DIFFICULTY_LABEL } from "./format";
import { Timer } from "./Timer";
import type { GameController } from "./useGameController";
import styles from "./Game.module.css";

/** 생성이 이보다 오래 걸리면 취소 버튼을 보여준다 (§5.4 "오래 걸리면 취소") */
export const CANCEL_DELAY_MS = 1000;

/**
 * 게임 화면 (클라이언트 전용). 상태와 동작은 App이 만든 GameController가 맡고, 이 컴포넌트는 그리기만 한다.
 * 설정 바 → 정보 줄(크기·난이도·타이머·일시정지) → 보드 → 종료 안내 → 하단 조작 바 순서 (§10.3).
 */
export function Game({ controller: c }: { controller: GameController }) {
  const { game, settings, init, request, loading, paused } = c;
  const status = game?.status;
  const playing = status === "playing";

  return (
    <section className={styles.game} aria-label="게임">
      <PuzzleSettings
        size={c.shown.size}
        difficulty={c.shown.difficulty}
        disabled={!game && init.kind === "pending"}
        onSelect={c.choosePuzzle}
      />

      <div className={styles.info}>
        {loading ? (
          <LoadingStatus key={request.kind === "loading" ? request.id : 0} onCancel={c.cancelRequest} />
        ) : game ? (
          <span className={styles.kind}>
            {game.puzzle.rows}×{game.puzzle.cols} · {DIFFICULTY_LABEL[game.puzzle.difficulty]}
          </span>
        ) : (
          <span className={styles.status} role="status">
            {init.kind === "error" ? "" : "문제를 준비하는 중…"}
          </span>
        )}
        {game && (
          <span className={styles.clock}>
            <Timer running={game.timerStartedAt != null} />
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.ghost} ${buttonStyles.iconOnly}`}
              aria-label={paused ? "계속하기" : "일시정지"}
              aria-pressed={paused}
              title={paused ? "계속하기" : "일시정지"}
              disabled={!playing || loading}
              onClick={() => c.setPaused(!paused)}
            >
              {paused ? (
                <PlayIcon className={buttonStyles.icon} />
              ) : (
                <PauseIcon className={buttonStyles.icon} />
              )}
            </button>
          </span>
        )}
      </div>

      {(request.kind === "error" || (!game && init.kind === "error")) && (
        <p className={styles.error} role="alert">
          문제를 불러오지 못했습니다:{" "}
          {request.kind === "error" ? request.message : init.kind === "error" ? init.message : ""}
        </p>
      )}

      {game && (
        <>
          <div className={styles.boardWrap}>
            <Board
              game={game}
              mode={settings.mode}
              onTapEdge={tap}
              disabled={loading || paused}
            />
            {paused && (
              // 일시정지 중에는 보드를 가리고 입력을 막는다
              <div className={styles.pauseOverlay} role="dialog" aria-label="일시정지됨">
                <p className={styles.pauseTitle}>일시정지</p>
                <button
                  type="button"
                  className={`${buttonStyles.button} ${buttonStyles.primary}`}
                  autoFocus
                  onClick={() => c.setPaused(false)}
                >
                  <PlayIcon className={buttonStyles.icon} />
                  계속하기
                </button>
              </div>
            )}
          </div>

          {!playing && status && (
            <EndPanel
              status={status}
              elapsedMs={game.elapsedMs}
              kind={{ size: game.puzzle.rows, difficulty: game.puzzle.difficulty }}
              busy={loading}
              onStart={c.choosePuzzle}
            />
          )}

          <GameActions
            mode={settings.mode}
            playing={playing}
            disabled={loading || paused}
            onModeChange={setMode}
            onReveal={() => c.askConfirm({ kind: "reveal" })}
            onReset={() => c.askConfirm({ kind: "reset" })}
          />
        </>
      )}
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
        <button type="button" className={buttonStyles.button} onClick={onCancel}>
          취소
        </button>
      )}
    </span>
  );
}
