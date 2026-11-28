// 보드 확대·이동 (AGENTS.md §8, §3.2). DOM·React에 의존하지 않는 순수 함수만 둔다.
//
// 좌표계: "프레임 좌표" = 보드 프레임(정사각형) 한 변을 1로 하는 좌표 (u, w) ∈ [0, 1].
// 확대 전 보드 전체(내용)도 같은 좌표를 쓴다. 뷰포트 v는
//   프레임 좌표 = 내용 좌표 × v.scale + (v.x, v.y)
// 로 내용을 프레임에 옮긴다. 프레임 폭과 무관한 비율이라 화면 크기가 바뀌어도 보던 자리를 유지한다.
// scale = 1 이 "맞춤"(보드 전체가 보이는 배율)이고, 이것이 최소 배율이다.

import type { Grid } from "@/core/grid";
import { BOARD_PADDING, boardExtent } from "./geometry";

export interface Viewport {
  /** 배율 (1 = 맞춤) */
  readonly scale: number;
  /** 내용 원점이 놓이는 프레임 좌표. 확대 중에는 0 이하 */
  readonly x: number;
  readonly y: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** 맞춤: 보드 전체가 보이는 배율 */
export const FIT_VIEW: Viewport = { scale: 1, x: 0, y: 0 };

/** 확대 기능을 켜는 기준: 맞춤 배율의 셀이 이보다 작을 때 (CSS px, §3.2 판정 최소 크기) */
export const ZOOM_MIN_CELL_PX = 44;
/** 최대 배율: 셀이 약 이 크기가 될 때까지 (CSS px) */
export const ZOOM_MAX_CELL_PX = 64;
/** 확대·축소 버튼 한 번의 배율 변화 */
export const ZOOM_STEP = 1.5;

/** 맞춤 배율의 셀 크기(px)로 확대 기능을 켤지 정한다 */
export function isZoomable(fitCellPx: number): boolean {
  return fitCellPx > 0 && fitCellPx < ZOOM_MIN_CELL_PX;
}

/** 최대 배율. 확대할 수 없으면 1 */
export function maxScaleFor(fitCellPx: number): number {
  if (!isZoomable(fitCellPx)) return 1;
  return ZOOM_MAX_CELL_PX / fitCellPx;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/**
 * 배율을 [1, maxScale]로, 이동을 "보드가 프레임을 빈틈없이 덮는" 범위로 제한한다.
 * 내용 [x, x + scale]이 프레임 [0, 1]을 덮어야 하므로 x ∈ [1 - scale, 0].
 * 그래서 보드가 화면 밖으로 나가거나 빈 공간이 보이지 않는다.
 */
export function clampView(v: Viewport, maxScale: number): Viewport {
  const scale = clamp(Number.isFinite(v.scale) ? v.scale : 1, 1, Math.max(1, maxScale));
  const lo = 1 - scale;
  const x = clamp(Number.isFinite(v.x) ? v.x : 0, lo, 0);
  const y = clamp(Number.isFinite(v.y) ? v.y : 0, lo, 0);
  if (scale === v.scale && x === v.x && y === v.y) return v;
  return { scale, x, y };
}

/** 프레임 좌표 → 내용 좌표 */
export function toContent(v: Viewport, p: Point): Point {
  return { x: (p.x - v.x) / v.scale, y: (p.y - v.y) / v.scale };
}

/** 프레임 좌표 p 아래의 내용이 그대로 p에 남도록 배율을 factor배 한다 */
export function zoomAt(v: Viewport, factor: number, p: Point, maxScale: number): Viewport {
  const c = toContent(v, p);
  const scale = clamp(v.scale * factor, 1, Math.max(1, maxScale));
  return clampView({ scale, x: p.x - c.x * scale, y: p.y - c.y * scale }, maxScale);
}

/** 프레임 좌표 단위로 이동 */
export function panBy(v: Viewport, dx: number, dy: number, maxScale: number): Viewport {
  return clampView({ scale: v.scale, x: v.x + dx, y: v.y + dy }, maxScale);
}

/**
 * 두 손가락 확대·이동. 시작 뷰포트 start에서 두 점 a0·b0가 a1·b1로 움직였을 때의 뷰포트.
 * 배율은 두 점 거리의 비, 시작 중점 아래 내용이 현재 중점을 따라간다.
 */
export function pinchView(
  start: Viewport,
  a0: Point,
  b0: Point,
  a1: Point,
  b1: Point,
  maxScale: number,
): Viewport {
  const d0 = Math.hypot(b0.x - a0.x, b0.y - a0.y);
  const d1 = Math.hypot(b1.x - a1.x, b1.y - a1.y);
  const factor = d0 > 0 && d1 > 0 ? d1 / d0 : 1;
  const m0 = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 };
  const m1 = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 };
  const c = toContent(start, m0);
  const scale = clamp(start.scale * factor, 1, Math.max(1, maxScale));
  return clampView({ scale, x: m1.x - c.x * scale, y: m1.y - c.y * scale }, maxScale);
}

/** 맞춤 배율인가 */
export function isFit(v: Viewport): boolean {
  return v.scale === 1;
}

/** 지금 보이는 영역의 SVG viewBox (보드 좌표). 맞춤이면 geometry.viewBox와 같다 */
export function viewBoxFor(grid: Grid, v: Viewport): string {
  const { width, height } = boardExtent(grid);
  const c = toContent(v, { x: 0, y: 0 });
  const x = -BOARD_PADDING + c.x * width;
  const y = -BOARD_PADDING + c.y * height;
  return `${round(x)} ${round(y)} ${round(width / v.scale)} ${round(height / v.scale)}`;
}

function round(n: number): number {
  return Math.round(n * 1e4) / 1e4;
}

/**
 * 보드 프레임 안 위치(CSS px, 프레임 폭 framePx) → 보드 좌표.
 * 뷰포트를 거쳐 확대 전 내용 좌표로 바꾼 뒤 geometry.toBoardPoint와 같은 식을 쓴다.
 */
export function toBoardPointInView(
  grid: Grid,
  framePx: number,
  v: Viewport,
  px: number,
  py: number,
): Point {
  const c = toContent(v, { x: px / framePx, y: py / framePx });
  const { width, height } = boardExtent(grid);
  return { x: c.x * width - BOARD_PADDING, y: c.y * height - BOARD_PADDING };
}
