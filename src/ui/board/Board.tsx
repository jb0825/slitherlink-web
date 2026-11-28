"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { NONE } from "@/core/grid";
import { clueStatuses } from "@/core/rules";
import { puzzleData, type GameState, type InputMode } from "@/state/game";
import { TAP_SLOP_PX, cellSizePx, hitTestEdge } from "./geometry";
import { SvgBoard } from "./SvgBoard";
import type { BoardRenderer } from "./types";
import type { BoardViewport } from "./useViewport";
import {
  FIT_VIEW,
  panBy,
  pinchView,
  toBoardPointInView,
  zoomAt,
  type Point,
  type Viewport,
} from "./viewport";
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
  /** 확대·이동 상태 (§8). 없으면 늘 맞춤 배율 */
  readonly viewport?: BoardViewport;
}

/** 한 손가락(또는 마우스) 누름: 탭 후보 겸 이동 시작점 */
interface Press {
  readonly pointerId: number;
  readonly start: Point;
  readonly view: Viewport;
  /** 탭 임계값을 넘게 움직여 이동(또는 무시)으로 바뀌었는가 */
  dragging: boolean;
}

/** 두 손가락 확대·이동 시작 상태 */
interface Pinch {
  readonly ids: readonly [number, number];
  readonly a0: Point;
  readonly b0: Point;
  readonly view: Viewport;
}

/** 휠 한 칸(deltaY 100px)당 배율 변화의 지수. Ctrl+휠(트랙패드 핀치)은 delta가 작아 더 크게 */
const WHEEL_ZOOM_K = 0.002;
const WHEEL_PINCH_K = 0.01;

/**
 * 게임 보드 (§3.1, §3.2, §8). 포인터 이벤트로 마우스·터치·펜을 한 코드로 처리한다.
 * - pointerdown 위치에서 판정한 변을, 이동 거리가 TAP_SLOP_PX 이하로 pointerup 될 때 탭으로 처리
 * - 임계값을 넘게 움직이면 탭이 아니다. 확대 중이면 그만큼 보드를 이동한다
 * - 두 손가락이 닿으면 핀치 확대·이동. 손가락을 모두 뗄 때까지 변 입력은 없다
 * - 휠(Ctrl+휠 포함)은 포인터 위치 기준 확대·축소
 * - 마우스(hover 가능 기기)는 hover 미리보기
 * - `playing`이 아니거나 disabled면 변 입력·미리보기를 잠근다(§3.4, §3.5, 새 게임 준비 중). 확대·이동은 된다
 */
export function Board({
  game,
  mode,
  onTapEdge,
  renderer: Renderer = SvgBoard,
  disabled = false,
  viewport,
}: BoardProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const press = useRef<Press | null>(null);
  const pinch = useRef<Pinch | null>(null);
  /** 두 손가락 이상이 닿았던 제스처. 모두 뗄 때까지 탭을 받지 않는다 */
  const multi = useRef(false);
  const [hoverEdge, setHoverEdge] = useState(NONE);
  const [cellPx, setCellPx] = useState(0);

  const { grid, clues } = puzzleData(game.puzzle);
  const statuses = useMemo(() => clueStatuses(grid, clues, game.edges), [grid, clues, game.edges]);
  const locked = disabled || game.status !== "playing";

  const view = viewport?.view ?? FIT_VIEW;
  const zoomable = viewport?.zoomable ?? false;
  const maxScale = viewport?.maxScale ?? 1;
  // 이벤트가 한 프레임에 여러 번 와도(휠·핀치) 최신 뷰포트에서 이어 계산하도록 ref에 둔다
  const live = useRef({ view, zoomable, maxScale, setView: viewport?.setView });
  useEffect(() => {
    live.current = { view, zoomable, maxScale, setView: viewport?.setView };
  });
  const applyView = (v: Viewport) => {
    live.current = { ...live.current, view: v };
    live.current.setView?.(v);
  };

  // 맞춤 배율의 셀 크기(CSS px): 보드 폭과 N으로 계산한다 (§8). 확대 기능을 켤지 정하는 데 쓴다
  const setFitCellPx = viewport?.setFitCellPx;
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const update = () => {
      const px = cellSizePx(grid, el.clientWidth);
      setCellPx(px);
      setFitCellPx?.(px);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [grid, setFitCellPx]);

  // 휠 확대: React의 onWheel은 passive라 기본 스크롤을 막을 수 없어 직접 등록한다.
  // Safari 트랙패드 핀치(gesture 이벤트)는 페이지 확대만 막는다
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const { zoomable: on, view: v, maxScale: max } = live.current;
      if (!on) return;
      e.preventDefault();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      const factor = Math.exp(-dy * (e.ctrlKey ? WHEEL_PINCH_K : WHEEL_ZOOM_K));
      applyView(zoomAt(v, factor, framePoint(el, e.clientX, e.clientY), max));
    };
    const onGesture = (e: Event) => {
      if (live.current.zoomable) e.preventDefault();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", onGesture);
    el.addEventListener("gesturechange", onGesture);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", onGesture);
      el.removeEventListener("gesturechange", onGesture);
    };
  }, []);

  const edgeAt = (el: HTMLDivElement, clientX: number, clientY: number) => {
    const rect = el.getBoundingClientRect();
    // 테두리 안쪽(SVG가 그려지는 영역) 기준 좌표로 바꾼다
    const px = clientX - rect.left - el.clientLeft;
    const py = clientY - rect.top - el.clientTop;
    const { x, y } = toBoardPointInView(grid, el.clientWidth, live.current.view, px, py);
    return hitTestEdge(grid, x, y);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = e.currentTarget;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // 프레임 밖으로 끌어도 이동·핀치가 이어지게 한다 (이미 끝난 포인터 등으로 실패해도 입력은 계속)
    try {
      el.setPointerCapture?.(e.pointerId);
    } catch {
      // 무시
    }

    if (pointers.current.size === 1) {
      multi.current = false;
      press.current = {
        pointerId: e.pointerId,
        start: { x: e.clientX, y: e.clientY },
        view: live.current.view,
        dragging: false,
      };
      return;
    }
    // 두 손가락째: 탭 후보를 버리고 핀치 시작 (세 손가락째부터는 무시)
    multi.current = true;
    press.current = null;
    if (pointers.current.size === 2) {
      const [[ia, a], [ib, b]] = [...pointers.current.entries()];
      pinch.current = {
        ids: [ia, ib],
        a0: framePoint(el, a.x, a.y),
        b0: framePoint(el, b.x, b.y),
        view: live.current.view,
      };
    }
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (pointers.current.has(e.pointerId)) {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    const pz = pinch.current;
    if (pz) {
      const a = pointers.current.get(pz.ids[0]);
      const b = pointers.current.get(pz.ids[1]);
      if (a && b && live.current.zoomable) {
        const a1 = framePoint(el, a.x, a.y);
        const b1 = framePoint(el, b.x, b.y);
        applyView(pinchView(pz.view, pz.a0, pz.b0, a1, b1, live.current.maxScale));
      }
    }

    const p = press.current;
    if (p && p.pointerId === e.pointerId) {
      const dx = e.clientX - p.start.x;
      const dy = e.clientY - p.start.y;
      if (!p.dragging && Math.hypot(dx, dy) > TAP_SLOP_PX) p.dragging = true;
      if (p.dragging && live.current.zoomable) {
        const w = el.clientWidth || 1;
        applyView(panBy(p.view, dx / w, dy / w, live.current.maxScale));
      }
    }

    if (e.pointerType === "mouse") {
      const next = locked || p?.dragging ? NONE : edgeAt(el, e.clientX, e.clientY);
      setHoverEdge((cur) => (cur === next ? cur : next));
    }
  };

  const release = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pinch.current?.ids.includes(e.pointerId)) pinch.current = null;
    if (pointers.current.size === 0) multi.current = false;
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    const wasMulti = multi.current;
    release(e);
    if (!p || p.pointerId !== e.pointerId) return;
    press.current = null;
    if (wasMulti || p.dragging || locked) return;
    // 누른 지점 기준으로 판정한다 (손가락이 떼는 순간 조금 밀려도 같은 변).
    // 누른 동안 뷰포트는 바뀌지 않았다(임계값 안이라 이동 없음)
    const edge = edgeAt(e.currentTarget, p.start.x, p.start.y);
    if (edge !== NONE) onTapEdge(edge);
  };

  const onPointerCancel = (e: PointerEvent<HTMLDivElement>) => {
    release(e);
    if (press.current?.pointerId === e.pointerId) press.current = null;
  };

  const effectiveCell = cellPx * view.scale;

  return (
    <div
      ref={frameRef}
      className={`${styles.frame} ${locked ? styles.locked : ""} ${zoomable && view.scale > 1 ? styles.zoomed : ""}`}
      role="application"
      aria-label={`${grid.rows}×${grid.cols} 슬리더 링크 보드`}
      data-status={game.status}
      data-cell-px={cellPx ? effectiveCell.toFixed(1) : undefined}
      data-zoom={view.scale.toFixed(2)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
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
        view={view}
      />
    </div>
  );
}

/** 화면 좌표 → 보드 프레임 좌표 (프레임 한 변 = 1, 테두리 안쪽 기준) */
function framePoint(el: HTMLElement, clientX: number, clientY: number): Point {
  const rect = el.getBoundingClientRect();
  const w = el.clientWidth || 1;
  return {
    x: (clientX - rect.left - el.clientLeft) / w,
    y: (clientY - rect.top - el.clientTop) / w,
  };
}
