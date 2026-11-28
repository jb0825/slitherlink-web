import { describe, expect, it } from "vitest";
import { NONE, createGrid, edgeCoord, hEdge, vEdge } from "@/core/grid";
import {
  BOARD_PADDING,
  DOT_RADIUS,
  boardExtent,
  cellSizePx,
  edgeSegment,
  hitTestEdge,
  toBoardPoint,
  viewBox,
} from "@/ui/board/geometry";

describe("보드 크기", () => {
  it("보드 한 변 = N + 양쪽 여백, viewBox는 여백만큼 음수에서 시작", () => {
    const g = createGrid(5);
    expect(boardExtent(g)).toEqual({ width: 6, height: 6 });
    expect(viewBox(g)).toBe("-0.5 -0.5 6 6");
  });

  it("셀 크기(px)는 보드 폭과 N으로 계산", () => {
    expect(cellSizePx(createGrid(5), 360)).toBe(60);
    expect(cellSizePx(createGrid(10), 330)).toBe(30);
  });

  it("화면 좌표 → 보드 좌표", () => {
    const g = createGrid(5);
    // 셀 60px, 여백 30px: 화면 (30, 30)이 점 (0, 0)
    expect(toBoardPoint(g, 360, 30, 30)).toEqual({ x: 0, y: 0 });
    expect(toBoardPoint(g, 360, 120, 60)).toEqual({ x: 1.5, y: 0.5 });
  });

  it("변 양 끝 좌표", () => {
    const g = createGrid(3);
    expect(edgeSegment(g, hEdge(g, 2, 1))).toEqual({ x1: 1, y1: 2, x2: 2, y2: 2 });
    expect(edgeSegment(g, vEdge(g, 0, 3))).toEqual({ x1: 3, y1: 0, x2: 3, y2: 1 });
  });
});

describe("판정 영역 (§3.2)", () => {
  const g = createGrid(5);

  it("변 중점을 누르면 그 변", () => {
    expect(hitTestEdge(g, 2.5, 1)).toBe(hEdge(g, 1, 2));
    expect(hitTestEdge(g, 3, 0.5)).toBe(vEdge(g, 0, 3));
  });

  it("칸을 네 삼각형으로 나눈 것과 같다", () => {
    // 칸 (1, 1): 중심 (1.5, 1.5)
    expect(hitTestEdge(g, 1.5, 1.2)).toBe(hEdge(g, 1, 1)); // 위
    expect(hitTestEdge(g, 1.5, 1.8)).toBe(hEdge(g, 2, 1)); // 아래
    expect(hitTestEdge(g, 1.2, 1.5)).toBe(vEdge(g, 1, 1)); // 왼쪽
    expect(hitTestEdge(g, 1.8, 1.5)).toBe(vEdge(g, 1, 2)); // 오른쪽
    // 대각선 근처: 위 삼각형 쪽으로 살짝
    expect(hitTestEdge(g, 1.3, 1.25)).toBe(hEdge(g, 1, 1));
    expect(hitTestEdge(g, 1.25, 1.3)).toBe(vEdge(g, 1, 1));
  });

  it("판정 결과는 그 변의 마름모(중점 L1 거리 ≤ 0.5) 안에 있다", () => {
    for (let i = 0; i < 2000; i++) {
      const x = -BOARD_PADDING + Math.random() * (5 + 2 * BOARD_PADDING);
      const y = -BOARD_PADDING + Math.random() * (5 + 2 * BOARD_PADDING);
      const e = hitTestEdge(g, x, y);
      if (e === NONE) continue;
      const { x1, y1, x2, y2 } = edgeSegment(g, e);
      const d = Math.abs(x - (x1 + x2) / 2) + Math.abs(y - (y1 + y2) / 2);
      expect(d).toBeLessThanOrEqual(0.5 + 1e-9);
    }
  });

  it("격자 안쪽은 점 근처를 빼면 항상 어떤 변이 선택된다", () => {
    for (let i = 0; i < 2000; i++) {
      const x = Math.random() * 5;
      const y = Math.random() * 5;
      const near = Math.hypot(x - Math.round(x), y - Math.round(y)) < DOT_RADIUS;
      expect(hitTestEdge(g, x, y) === NONE).toBe(near);
    }
  });

  it("점 중앙 근처(점 반지름 이내)는 무시", () => {
    expect(hitTestEdge(g, 2, 2)).toBe(NONE);
    expect(hitTestEdge(g, 2 + DOT_RADIUS * 0.7, 2)).toBe(NONE);
    expect(hitTestEdge(g, 2 + DOT_RADIUS * 1.5, 2)).toBe(hEdge(g, 2, 2));
  });

  it("보드 여백은 가장자리 변으로 판정", () => {
    expect(hitTestEdge(g, 2.5, -0.3)).toBe(hEdge(g, 0, 2));
    expect(hitTestEdge(g, -0.3, 4.5)).toBe(vEdge(g, 4, 0));
    expect(hitTestEdge(g, 5.3, 0.5)).toBe(vEdge(g, 0, 5));
    expect(hitTestEdge(g, 4.5, 5.4)).toBe(hEdge(g, 5, 4));
  });

  it("여백 바깥·모서리 바깥·잘못된 값은 NONE", () => {
    expect(hitTestEdge(g, -0.6, 2.5)).toBe(NONE);
    expect(hitTestEdge(g, 2.5, 5.6)).toBe(NONE);
    expect(hitTestEdge(g, -0.4, -0.4)).toBe(NONE);
    expect(hitTestEdge(g, 5.4, 5.4)).toBe(NONE);
    expect(hitTestEdge(g, Number.NaN, 1)).toBe(NONE);
  });

  it("30×30에서도 모든 변이 자기 중점에서 선택된다", () => {
    const big = createGrid(30);
    for (let e = 0; e < big.edgeCount; e++) {
      const { x1, y1, x2, y2 } = edgeSegment(big, e);
      const hit = hitTestEdge(big, (x1 + x2) / 2, (y1 + y2) / 2);
      if (hit !== e) throw new Error(`변 ${e} ${JSON.stringify(edgeCoord(big, e))} → ${hit}`);
    }
  });
});
