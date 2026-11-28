"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { NONE } from "@/core/grid";
import { clueStatuses } from "@/core/rules";
import { puzzleData, type GameState, type InputMode } from "@/state/game";
import { TAP_SLOP_PX, cellSizePx, hitTestEdge, toBoardPoint } from "./geometry";
import { SvgBoard } from "./SvgBoard";
import type { BoardRenderer } from "./types";
import styles from "./Board.module.css";

export interface BoardProps {
  readonly game: GameState;
  readonly mode: InputMode;
  /** 변 탭. `playing`이 아닐 때는 호출하지 않는다 */
  readonly onTapEdge: (edge: number) => void;
  /** 렌더러 교체 지점 (§7.1). 기본 SVG */
  readonly renderer?: BoardRenderer;
  /** 새 게임를 준비하는 동안 등 `playing`이어도 입력을 잠글 때 true */
  readonly disabled?: boolean;
}

interface PendingTap {
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
}

/**
 * 게임 보드 (§3.1, §3.2). 포인터 이벤트로 마우스·터치·펜을 한 코드로 처리한다.
 * - pointerdown 위치에서 판정한 변을, 이동 거리가 TAP_SLOP_PX 이하로 pointerup 될 때 탭으로 처리
 * - 마우스(hover 가능 기기)는 hover 미리보기
 * - `playing`이 아니거나 disabled면 입력·미리보기 모두 잠근다(§3.4, §3.5, 새 게임 준비 중)
 */
export function Board({
  game,
  mode,
  onTapEdge,
  renderer: Renderer = SvgBoard,
  disabled = false,
}: BoardProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const pending = useRef<PendingTap | null>(null);
  const [hoverEdge, setHoverEdge] = useState(NONE);
  const [cellPx, setCellPx] = useState(0);

  const { grid, clues } = puzzleData(game.puzzle);
  const statuses = useMemo(() => clueStatuses(grid, clues, game.edges), [grid, clues, game.edges]);
  const locked = disabled || game.status !== "playing";

  // 셀 크기(CSS px): 보드 폭과 N으로 계산한다 (§8). 확대/이동 판단·디버깅용으로 노출한다
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const update = () => setCellPx(cellSizePx(grid, el.clientWidth));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [grid]);

  const edgeAt = (e: PointerEvent<HTMLDivElement>, clientX = e.clientX, clientY = e.clientY) => {
    // 테두리 안쪽(SVG가 그려지는 영역) 기준 좌표로 바꾼다
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const px = clientX - rect.left - el.clientLeft;
    const py = clientY - rect.top - el.clientTop;
    const { x, y } = toBoardPoint(grid, el.clientWidth, px, py);
    return hitTestEdge(grid, x, y);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (locked || !e.isPrimary) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pending.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = pending.current;
    if (p && p.pointerId === e.pointerId && moved(p, e) > TAP_SLOP_PX) pending.current = null;
    if (e.pointerType === "mouse") {
      const next = locked ? NONE : edgeAt(e);
      setHoverEdge((cur) => (cur === next ? cur : next));
    }
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const p = pending.current;
    pending.current = null;
    if (!p || p.pointerId !== e.pointerId || locked) return;
    if (moved(p, e) > TAP_SLOP_PX) return;
    // 누른 지점 기준으로 판정한다 (손가락이 떼는 순간 조금 밀려도 같은 변)
    const edge = edgeAt(e, p.x, p.y);
    if (edge !== NONE) onTapEdge(edge);
  };

  const clearPointer = () => {
    pending.current = null;
  };

  return (
    <div
      ref={frameRef}
      className={`${styles.frame} ${locked ? styles.locked : ""}`}
      role="application"
      aria-label={`${grid.rows}×${grid.cols} 슬리더 링크 보드`}
      data-status={game.status}
      data-cell-px={cellPx ? cellPx.toFixed(1) : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={clearPointer}
      onPointerLeave={() => setHoverEdge(NONE)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Renderer
        grid={grid}
        clues={clues}
        clueStatuses={statuses}
        edges={game.edges}
        status={game.status}
        hoverEdge={locked ? NONE : hoverEdge}
        hoverKind={mode}
      />
    </div>
  );
}

function moved(p: PendingTap, e: PointerEvent): number {
  return Math.hypot(e.clientX - p.x, e.clientY - p.y);
}
