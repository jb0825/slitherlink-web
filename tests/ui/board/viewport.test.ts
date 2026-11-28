import { describe, expect, it } from "vitest";
import { NONE, createGrid, hEdge, vEdge } from "@/core/grid";
import { hitTestEdge, viewBox } from "@/ui/board/geometry";
import {
  FIT_VIEW,
  ZOOM_MAX_CELL_PX,
  clampView,
  isZoomable,
  maxScaleFor,
  panBy,
  pinchView,
  toBoardPointInView,
  toContent,
  viewBoxFor,
  zoomAt,
} from "@/ui/board/viewport";

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 9);

describe("확대 기능 켜는 조건·배율 범위", () => {
  it("맞춤 배율의 셀이 44px보다 작을 때만 확대할 수 있다", () => {
    expect(isZoomable(0)).toBe(false);
    expect(isZoomable(31)).toBe(true);
    expect(isZoomable(43.9)).toBe(true);
    expect(isZoomable(44)).toBe(false);
    expect(isZoomable(60)).toBe(false);
  });

  it("최대 배율 = 셀이 약 64px가 되는 배율, 확대할 수 없으면 1", () => {
    // 375px 모바일 10×10: 프레임 343px / 11 ≈ 31.2px
    const cell = 343 / 11;
    close(maxScaleFor(cell) * cell, ZOOM_MAX_CELL_PX);
    expect(maxScaleFor(50)).toBe(1);
  });

  it("배율은 [1, max]로 제한한다", () => {
    expect(clampView({ scale: 0.5, x: 0, y: 0 }, 2).scale).toBe(1);
    expect(clampView({ scale: 3, x: 0, y: 0 }, 2).scale).toBe(2);
    expect(clampView({ scale: NaN, x: 0, y: 0 }, 2)).toEqual(FIT_VIEW);
  });

  it("바뀔 것이 없으면 같은 객체를 돌려준다", () => {
    const v = { scale: 1.5, x: -0.2, y: -0.1 };
    expect(clampView(v, 2)).toBe(v);
  });
});

describe("이동 제한", () => {
  it("보드가 프레임을 빈틈없이 덮는 범위 x, y ∈ [1 - scale, 0]", () => {
    const v = { scale: 2, x: 0, y: 0 };
    expect(panBy(v, 0.3, 0.3, 2)).toEqual({ scale: 2, x: 0, y: 0 });
    expect(panBy(v, -5, -5, 2)).toEqual({ scale: 2, x: -1, y: -1 });
    expect(panBy(v, -0.25, -0.5, 2)).toEqual({ scale: 2, x: -0.25, y: -0.5 });
  });

  it("맞춤 배율에서는 이동하지 않는다", () => {
    expect(panBy(FIT_VIEW, 0.2, -0.2, 2)).toEqual(FIT_VIEW);
  });

  it("축소하면 이동 범위도 줄어 다시 제한된다", () => {
    const v = clampView({ scale: 1.2, x: -0.9, y: -0.9 }, 2);
    close(v.x, -0.2);
    close(v.y, -0.2);
  });
});

describe("특정 지점 기준 확대", () => {
  it("확대해도 기준 지점 아래 내용이 그 자리에 남는다", () => {
    const p = { x: 0.3, y: 0.7 };
    const before = toContent(FIT_VIEW, p);
    const v = zoomAt(FIT_VIEW, 1.5, p, 2);
    expect(v.scale).toBe(1.5);
    const after = toContent(v, p);
    close(after.x, before.x);
    close(after.y, before.y);
  });

  it("가운데 기준 확대 → 같은 배율로 축소하면 맞춤으로 돌아온다", () => {
    const c = { x: 0.5, y: 0.5 };
    const v = zoomAt(FIT_VIEW, 1.5, c, 2);
    close(v.x, -0.25);
    close(v.y, -0.25);
    const back = zoomAt(v, 1 / 1.5, c, 2);
    close(back.scale, 1);
    close(back.x, 0);
    close(back.y, 0);
  });

  it("최대 배율을 넘지 않고, 모서리 기준이어도 이동 제한을 지킨다", () => {
    const v = zoomAt(FIT_VIEW, 10, { x: 1, y: 0 }, 2);
    expect(v).toEqual({ scale: 2, x: -1, y: 0 });
  });

  it("두 손가락: 거리 비만큼 확대, 시작 중점 아래 내용이 현재 중점을 따라간다", () => {
    const a0 = { x: 0.4, y: 0.5 };
    const b0 = { x: 0.6, y: 0.5 };
    // 같은 중점에서 두 배로 벌림
    const v = pinchView(FIT_VIEW, a0, b0, { x: 0.3, y: 0.5 }, { x: 0.7, y: 0.5 }, 3);
    close(v.scale, 2);
    const c = toContent(v, { x: 0.5, y: 0.5 });
    close(c.x, 0.5);
    close(c.y, 0.5);
    // 거리 그대로 옆으로 끌면 이동만
    const start = { scale: 2, x: -0.5, y: -0.5 };
    const moved = pinchView(start, a0, b0, { x: 0.3, y: 0.5 }, { x: 0.5, y: 0.5 }, 3);
    close(moved.scale, 2);
    close(moved.x, -0.6);
    close(moved.y, -0.5);
  });

  it("두 점이 겹치면(거리 0) 배율을 바꾸지 않는다", () => {
    const p = { x: 0.5, y: 0.5 };
    expect(pinchView(FIT_VIEW, p, p, p, p, 2)).toEqual(FIT_VIEW);
  });
});

describe("viewBox", () => {
  it("맞춤이면 기본 viewBox와 같다", () => {
    const g = createGrid(10);
    expect(viewBoxFor(g, FIT_VIEW)).toBe(viewBox(g));
  });

  it("확대하면 보이는 영역만 담는다", () => {
    const g = createGrid(10); // 보드 한 변 11
    expect(viewBoxFor(g, { scale: 2, x: -0.5, y: 0 })).toBe("2.25 -0.5 5.5 5.5");
  });
});

describe("확대·이동 후 좌표 → 변 판정", () => {
  const g = createGrid(10);
  const W = 343; // 375px 모바일의 보드 프레임

  /** 보드 좌표 (bx, by)가 지금 뷰포트에서 화면 어디에 그려지는지 (프레임 안 px) */
  const screenOf = (v: { scale: number; x: number; y: number }, bx: number, by: number) => {
    const u = (bx + 0.5) / 11;
    const w = (by + 0.5) / 11;
    return { px: (u * v.scale + v.x) * W, py: (w * v.scale + v.y) * W };
  };

  it("맞춤 배율에서는 기존 toBoardPoint와 같다", () => {
    const { x, y } = toBoardPointInView(g, W, FIT_VIEW, W / 2, W / 2);
    close(x, 5);
    close(y, 5);
  });

  it("확대·이동한 화면에서 변 중점을 누르면 그 변이 선택된다", () => {
    const views = [
      zoomAt(FIT_VIEW, 2, { x: 0.8, y: 0.2 }, 2.05),
      panBy({ scale: 2.05, x: -0.3, y: -0.9 }, 0.1, -0.1, 2.05),
      { scale: 1.5, x: -0.5, y: -0.25 },
    ];
    for (const v of views) {
      for (const [bx, by, edge] of [
        [3.5, 4, hEdge(g, 4, 3)],
        [7, 8.5, vEdge(g, 8, 7)],
        [9.5, 10, hEdge(g, 10, 9)],
      ] as const) {
        const { px, py } = screenOf(v, bx, by);
        if (px < 0 || py < 0 || px > W || py > W) continue; // 화면 밖
        const p = toBoardPointInView(g, W, v, px, py);
        close(p.x, bx);
        close(p.y, by);
        expect(hitTestEdge(g, p.x, p.y)).toBe(edge);
      }
    }
  });

  it("확대해도 판정 영역은 마름모 그대로: 칸 안 삼각형, 점 중앙은 무시", () => {
    const v = { scale: 2, x: -0.5, y: -0.5 };
    // 칸 (5, 5) 가운데보다 약간 위 → 위쪽 변
    const top = screenOf(v, 5.5, 5.3);
    const p1 = toBoardPointInView(g, W, v, top.px, top.py);
    expect(hitTestEdge(g, p1.x, p1.y)).toBe(hEdge(g, 5, 5));
    // 점 (5, 5) 정중앙 → 무시
    const dot = screenOf(v, 5, 5);
    const p2 = toBoardPointInView(g, W, v, dot.px, dot.py);
    expect(hitTestEdge(g, p2.x, p2.y)).toBe(NONE);
  });

  it("최대 배율에서 셀 한 칸은 화면에서 약 64px (판정 최소 44px 이상)", () => {
    const cell = W / 11;
    const max = maxScaleFor(cell);
    const a = screenOf({ scale: max, x: 0, y: 0 }, 0, 0);
    const b = screenOf({ scale: max, x: 0, y: 0 }, 1, 0);
    close(b.px - a.px, ZOOM_MAX_CELL_PX);
  });
});
