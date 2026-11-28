"use client";

import { useEffect, useRef } from "react";
import type { Difficulty, PuzzleStatus } from "@/core/types";
import { formatElapsed } from "./format";
import { nextPuzzleKind, type PuzzleKind } from "./nextPuzzle";
import styles from "./Game.module.css";

const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: "쉬움", hard: "어려움" };

/**
 * 종료된 퍼즐 아래 안내 (§3.4, §3.5, §11.4).
 * - cleared: 소요 시간, "다음 문제", "같은 크기·난이도 새 문제"
 * - revealed: "정답을 확인한 퍼즐입니다" + "새 문제" (정답 확인 버튼 자체는 t8)
 */
export function EndPanel({
  status,
  elapsedMs,
  kind,
  busy,
  onStart,
}: {
  status: Exclude<PuzzleStatus, "playing">;
  elapsedMs: number;
  kind: PuzzleKind;
  busy: boolean;
  onStart: (size: number, difficulty: Difficulty) => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const next = nextPuzzleKind(kind);
  const hasNext = next.size !== kind.size || next.difficulty !== kind.difficulty;

  // 클리어 순간 스크린 리더·키보드 사용자에게 알린다
  useEffect(() => {
    headingRef.current?.focus();
  }, [status]);

  return (
    <div className={styles.end} role="region" aria-labelledby="end-heading" aria-busy={busy}>
      {status === "cleared" ? (
        <>
          <h2 id="end-heading" ref={headingRef} tabIndex={-1} className={styles.endTitle}>
            클리어!
          </h2>
          <p className={styles.endText}>
            소요 시간 <strong className={styles.endTime}>{formatElapsed(elapsedMs)}</strong>
          </p>
        </>
      ) : (
        <h2 id="end-heading" ref={headingRef} tabIndex={-1} className={styles.endNotice}>
          정답을 확인한 퍼즐입니다
        </h2>
      )}
      <div className={styles.endActions}>
        {status === "cleared" && hasNext && (
          <button
            type="button"
            className={`${styles.button} ${styles.primary}`}
            disabled={busy}
            onClick={() => onStart(next.size, next.difficulty)}
          >
            다음 문제 ({next.size}×{next.size} {DIFFICULTY_LABEL[next.difficulty]})
          </button>
        )}
        <button
          type="button"
          className={`${styles.button} ${status === "cleared" && hasNext ? "" : styles.primary}`}
          disabled={busy}
          onClick={() => onStart(kind.size, kind.difficulty)}
        >
          {status === "cleared" ? "같은 크기·난이도 새 문제" : "새 문제"}
        </button>
      </div>
      {busy && (
        <p className={styles.status} role="status">
          문제를 준비하는 중…
        </p>
      )}
    </div>
  );
}
