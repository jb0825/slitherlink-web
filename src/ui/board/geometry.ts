// 보드 기하 (AGENTS.md §3.2, §10.3). DOM·React에 의존하지 않는 순수 함수만 둔다.
//
// 좌표계: "보드 좌표" = 칸 한 변을 1로 하는 좌표. 점 (r, c)는 (x, y) = (c, r).
// SVG viewBox도 이 좌표를 그대로 쓰므로 선 두께·숫자 크기는 셀 크기 비율 그대로다.
// 보드 바깥쪽에 BOARD_PADDING만큼 여백을 둬서 가장자리 변의 판정 영역도 마름모 그대로 확보한다.

import { NONE, edgeCoord, type Grid } from "@/core/grid";

/** 보드 바깥 여백 (셀 크기 비율). 가장자리 변 판정 영역(마름모 절반)을 담는다 */
export const BOARD_PADDING = 0.5;
/** 선 두께 (셀 크기 비율, §10.3 약 10~12%) */
export const LINE_WIDTH = 0.11;
/** X 표시: 반 길이·두께 (선보다 작고 옅게, §10.3) */
export const CROSS_HALF = 0.11;
export const CROSS_WIDTH = 0.05;
/** 점 반지름 (셀 크기 비율). 이 반지름 안의 입력은 무시한다 (§3.2) */
export const DOT_RADIUS = 0.085;
/** 힌트 숫자 크기 (셀 크기의 약 60%, §10.2) */
export const CLUE_FONT_SIZE = 0.6;
/**
 * 숫자를 그릴 때 글자 크기를 이만큼 키워 그리고 transform으로 다시 줄인다.
 * Safari(WebKit)는 1보다 작은 글자 크기(보드 좌표 0.6)에서 dominant-baseline 계산이 어긋나
 * 숫자가 칸 위쪽으로 치우친다. 정상 크기(60)로 그리면 Chrome·Safari 모두 가운데에 온다.
 */
export const CLUE_TEXT_SCALE = 100;
/** 탭과 드래그 구분 임계값 (CSS px, §8) */
export const TAP_SLOP_PX = 8;

/** 보드 한 변의 길이 (보드 좌표) */
export function boardExtent(grid: Grid): { width: number; height: number } {
  return { width: grid.cols + 2 * BOARD_PADDING, height: grid.rows + 2 * BOARD_PADDING };
}

/** SVG viewBox 문자열 */
export function viewBox(grid: Grid): string {
  const { width, height } = boardExtent(grid);
  return `${-BOARD_PADDING} ${-BOARD_PADDING} ${width} ${height}`;
}

/** 화면에 그려진 보드 폭(CSS px) → 셀 크기(CSS px) */
export function cellSizePx(grid: Grid, boardWidthPx: number): number {
  return boardWidthPx / boardExtent(grid).width;
}

/** 화면 좌표(보드 요소 기준 CSS px) → 보드 좌표 */
export function toBoardPoint(
  grid: Grid,
  boardWidthPx: number,
  px: number,
  py: number,
): { x: number; y: number } {
  const cell = cellSizePx(grid, boardWidthPx);
  return { x: px / cell - BOARD_PADDING, y: py / cell - BOARD_PADDING };
}

/** 변의 양 끝 좌표 (보드 좌표) */
export function edgeSegment(
  grid: Grid,
  e: number,
): { x1: number; y1: number; x2: number; y2: number } {
  const { dir, r, c } = edgeCoord(grid, e);
  return dir === "h" ? { x1: c, y1: r, x2: c + 1, y2: r } : { x1: c, y1: r, x2: c, y2: r + 1 };
}

/**
 * 보드 좌표 → 판정 영역에 해당하는 변 (§3.2). 해당 없으면 NONE.
 *
 * 각 변의 판정 영역은 변을 대각선으로 하는 마름모, 즉 변 중점과의 L1 거리 ≤ 0.5인 영역이다.
 * 이 마름모들은 칸을 네 삼각형으로 나눈 것과 같아 격자를 빈틈없이 덮으므로,
 * 변 중점까지 L1 거리가 가장 가까운 변을 고르면 된다.
 * - 점 중심에서 dotRadius 안쪽은 무시한다(오입력 방지)
 * - 보드 여백(바깥쪽 마름모 절반)까지는 가장자리 변으로 판정하고, 그 밖은 NONE
 */
export function hitTestEdge(
  grid: Grid,
  x: number,
  y: number,
  dotRadius: number = DOT_RADIUS,
): number {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return NONE;
  if (x < -BOARD_PADDING || y < -BOARD_PADDING) return NONE;
  if (x > grid.cols + BOARD_PADDING || y > grid.rows + BOARD_PADDING) return NONE;

  // 가장 가까운 점 근처는 무시
  const dx = x - Math.round(x);
  const dy = y - Math.round(y);
  if (dx * dx + dy * dy < dotRadius * dotRadius) return NONE;

  let best = NONE;
  let bestDist = Infinity;

  // 가로 변 h[r][c]: 중점 (c + 0.5, r)
  const hr = Math.round(y);
  const hc = Math.floor(x);
  if (hr >= 0 && hr <= grid.rows && hc >= 0 && hc < grid.cols) {
    const d = Math.abs(x - (hc + 0.5)) + Math.abs(y - hr);
    if (d < bestDist) {
      bestDist = d;
      best = hr * grid.cols + hc;
    }
  }
  // 세로 변 v[r][c]: 중점 (c, r + 0.5)
  const vr = Math.floor(y);
  const vc = Math.round(x);
  if (vr >= 0 && vr < grid.rows && vc >= 0 && vc <= grid.cols) {
    const d = Math.abs(x - vc) + Math.abs(y - (vr + 0.5));
    if (d < bestDist) {
      bestDist = d;
      best = grid.hCount + vr * (grid.cols + 1) + vc;
    }
  }
  // 마름모 바깥(보드 여백의 모서리 쪽)은 판정하지 않는다
  return bestDist <= 0.5 ? best : NONE;
}
