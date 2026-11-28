"use client";

import { useEffect, useState } from "react";
import { canUndo, setMode, tap, undo } from "@/state/store";
import { Board } from "@/ui/board/Board";
import { useBoardViewport } from "@/ui/board/useViewport";
import buttonStyles from "@/ui/controls/Button.module.css";
import { GameActions } from "@/ui/controls/GameActions";
import { PuzzleSettings } from "@/ui/controls/PuzzleSettings";
import { ZoomControls } from "@/ui/controls/ZoomControls";
import { BoardPopup } from "@/ui/dialog/BoardPopup";
import { PauseIcon, PlayIcon } from "@/ui/icons/Icons";
import { CONFIRM_COPY } from "./confirmCopy";
import { DIFFICULTY_LABEL, formatElapsed } from "./format";
import { selectPopup } from "./popup";
import { isTypingTarget, isUndoShortcut } from "./shortcuts";
import { Timer } from "./Timer";
import type { GameController } from "./useGameController";
import styles from "./Game.module.css";

/** 생성이 이보다 오래 걸리면 취소 버튼을 보여준다 (§5.4 "오래 걸리면 취소") */
export const CANCEL_DELAY_MS = 1000;

/**
 * 게임 화면 (클라이언트 전용). 상태와 동작은 App이 만든 GameController가 맡고, 이 컴포넌트는 그리기만 한다.
 * 설정 바 → 정보 줄(크기·난이도·타이머·일시정지) → 보드 → (확대 가능할 때) 보기 줄 → 하단 조작 바 순서 (§10.3, §8).
 * 확인·클리어·일시정지 팝업은 모두 보드 가운데 한 자리(BoardPopup)에 하나씩만 뜬다.
 */
export function Game({ controller: c }: { controller: GameController }) {
  const { game, settings, init, request, loading, paused } = c;
  const status = game?.status;
  const playing = status === "playing";
  const undoable = canUndo(c.snapshot) && !loading && !paused;
  // 확대·이동 (§8): 저장하지 않고 새 퍼즐마다 맞춤 배율로 시작한다
  const viewport = useBoardViewport(game?.puzzle.id);
  /** 클리어 팝업을 닫은 퍼즐 id. 새 퍼즐이 오면 다시 보인다 */
  const [closedId, setClosedId] = useState<string | null>(null);
  /** 다시 풀기 (§3.11). 다시 클리어하면 클리어 팝업이 다시 뜨도록 닫은 표시를 지운다 */
  const replay = () => {
    setClosedId(null);
    c.replay();
  };
  // 되돌리기 단축키 Ctrl/⌘+Z (§3.12). Shift·Alt 조합(다시하기 관례)은 무시한다.
  // 확인 팝업(모달)이 열려 있거나 입력란에 포커스가 있으면 동작하지 않는다.
  // 게임 화면이 숨겨져 있으면(통계·도움말) App이 active=false로 넘긴다
  const shortcutOn = c.active && undoable && c.confirm == null;
  useEffect(() => {
    if (!shortcutOn) return;
    const onKey = (e: KeyboardEvent) => {
      if (!isUndoShortcut(e) || isTypingTarget(e.target)) return;
      e.preventDefault();
      undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcutOn]);

  const newGame = () => {
    if (game) c.choosePuzzle(game.puzzle.rows, game.puzzle.difficulty);
  };

  return (
    <section className={styles.game} aria-label="게임" data-zoomable={viewport.zoomable}>
      <PuzzleSettings
        size={c.shown.size}
        difficulty={c.shown.difficulty}
        disabled={!game && init.kind === "pending"}
        onSelect={c.choosePuzzle}
      />

      <div className={styles.info}>
        {loading ? (
          <LoadingStatus
            key={request.kind === "loading" ? request.id : 0}
            onCancel={c.cancelRequest}
          />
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
              viewport={viewport}
            />
            <GamePopup
              controller={c}
              clearClosed={closedId === game.puzzle.id}
              onCloseClear={() => setClosedId(game.puzzle.id)}
              onNewGame={newGame}
            />
          </div>

          {viewport.zoomable && <ZoomControls viewport={viewport} disabled={paused} />}

          <GameActions
            mode={settings.mode}
            playing={playing}
            disabled={loading || paused}
            canUndo={undoable}
            onModeChange={setMode}
            onUndo={() => undo()}
            onReveal={() => c.askConfirm({ kind: "reveal" })}
            onReset={() => c.askConfirm({ kind: "reset" })}
            onReplay={replay}
          />
        </>
      )}
    </section>
  );
}

/** 새 게임 준비 중 표시. CANCEL_DELAY_MS가 지나도 끝나지 않으면 취소 버튼을 보여준다 */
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

/**
 * 보드 팝업 한 자리 (§3.4~§3.8). selectPopup이 고른 하나만 그린다.
 * 정답 확인(§3.5)은 "정답 보기" 뒤에 팝업을 띄우지 않고 정답 선만 보여준다.
 */
function GamePopup({
  controller: c,
  clearClosed,
  onCloseClear,
  onNewGame,
}: {
  controller: GameController;
  clearClosed: boolean;
  onCloseClear: () => void;
  onNewGame: () => void;
}) {
  const game = c.game;
  const popup = selectPopup({
    confirm: c.confirm,
    paused: c.paused,
    status: game?.status,
    clearClosed,
  });
  if (!popup || !game) return null;

  if (popup.kind === "confirm") {
    const copy = CONFIRM_COPY[popup.request.kind];
    return (
      <BoardPopup
        modal
        contentKey={`confirm-${popup.request.kind}`}
        title={copy.title}
        description={copy.description}
        secondary={{ label: "취소", onClick: c.cancelConfirm }}
        primary={{
          label: copy.confirmLabel,
          tone: copy.danger ? "danger" : "primary",
          onClick: c.confirmNow,
        }}
        onDismiss={c.cancelConfirm}
      />
    );
  }

  if (popup.kind === "paused") {
    const resume = () => c.setPaused(false);
    return (
      <BoardPopup
        contentKey="paused"
        title="일시정지"
        primary={{ label: "계속하기", onClick: resume }}
        onDismiss={resume}
      />
    );
  }

  return (
    <BoardPopup
      contentKey={`cleared-${game.puzzle.id}`}
      title="클리어!"
      emphasis
      description={
        <>
          소요 시간 <strong>{formatElapsed(game.elapsedMs)}</strong>
        </>
      }
      secondary={{ label: "닫기", onClick: onCloseClear }}
      primary={{ label: "새 게임", onClick: onNewGame, disabled: c.loading }}
      onDismiss={onCloseClear}
      busy={c.loading}
    />
  );
}
