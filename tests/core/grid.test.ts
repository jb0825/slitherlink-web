import { describe, expect, it } from "vitest";
import {
  NONE,
  cellCoord,
  cellEdgesOf,
  cellIndex,
  createGrid,
  dotCoord,
  dotEdgesOf,
  dotIndex,
  edgeCellsOf,
  edgeCoord,
  edgeDotsOf,
  hEdge,
  isHorizontal,
  vEdge,
} from "@/core/grid";

describe("createGrid — 개수 (§2.1)", () => {
  it.each([1, 5, 30])("N=%i: 칸 N², 점 (N+1)², 가로 변 (N+1)N, 세로 변 N(N+1)", (n) => {
    const g = createGrid(n);
    expect(g.cellCount).toBe(n * n);
    expect(g.dotCount).toBe((n + 1) * (n + 1));
    expect(g.hCount).toBe((n + 1) * n);
    expect(g.vCount).toBe(n * (n + 1));
    expect(g.edgeCount).toBe(2 * n * (n + 1));
  });

  it("30×30 변 개수는 1,860개", () => {
    expect(createGrid(30).edgeCount).toBe(1860);
  });

  it("직사각형도 다룬다", () => {
    const g = createGrid(2, 3);
    expect(g.hCount).toBe(3 * 3);
    expect(g.vCount).toBe(2 * 4);
  });

  it.each([
    [0, 0],
    [-1, 3],
    [2.5, 2],
    [3, 0],
  ])("잘못된 크기 %i×%i는 예외", (r, c) => {
    expect(() => createGrid(r, c)).toThrow(RangeError);
  });
});

describe("인덱스 변환 (§4.1)", () => {
  const g = createGrid(5);

  it("가로 변이 먼저, 세로 변이 뒤에 이어진다", () => {
    expect(hEdge(g, 0, 0)).toBe(0);
    expect(hEdge(g, 5, 4)).toBe(g.hCount - 1);
    expect(vEdge(g, 0, 0)).toBe(g.hCount);
    expect(vEdge(g, 4, 5)).toBe(g.edgeCount - 1);
  });

  it("모든 변 인덱스가 좌표와 왕복 변환된다", () => {
    const seen = new Set<number>();
    for (let e = 0; e < g.edgeCount; e++) {
      const { dir, r, c } = edgeCoord(g, e);
      expect(dir === "h" ? hEdge(g, r, c) : vEdge(g, r, c)).toBe(e);
      expect(isHorizontal(g, e)).toBe(dir === "h");
      seen.add(e);
    }
    expect(seen.size).toBe(g.edgeCount);
  });

  it("칸·점 인덱스가 좌표와 왕복 변환된다", () => {
    for (let i = 0; i < g.cellCount; i++) {
      const { r, c } = cellCoord(g, i);
      expect(cellIndex(g, r, c)).toBe(i);
    }
    for (let i = 0; i < g.dotCount; i++) {
      const { r, c } = dotCoord(g, i);
      expect(dotIndex(g, r, c)).toBe(i);
    }
  });

  it("범위 밖 좌표는 예외", () => {
    expect(() => hEdge(g, 6, 0)).toThrow(RangeError);
    expect(() => hEdge(g, 0, 5)).toThrow(RangeError);
    expect(() => vEdge(g, 5, 0)).toThrow(RangeError);
    expect(() => vEdge(g, 0, 6)).toThrow(RangeError);
    expect(() => vEdge(g, -1, 0)).toThrow(RangeError);
    expect(() => cellIndex(g, 5, 0)).toThrow(RangeError);
    expect(() => dotIndex(g, 6, 0)).toThrow(RangeError);
    expect(() => edgeCoord(g, g.edgeCount)).toThrow(RangeError);
    expect(() => edgeCoord(g, -1)).toThrow(RangeError);
  });
});

describe("관계 조회", () => {
  it("칸 → 네 변 [위, 아래, 왼쪽, 오른쪽]", () => {
    const g = createGrid(5);
    expect(cellEdgesOf(g, cellIndex(g, 2, 3))).toEqual([
      hEdge(g, 2, 3),
      hEdge(g, 3, 3),
      vEdge(g, 2, 3),
      vEdge(g, 2, 4),
    ]);
  });

  it.each([1, 5, 30])("N=%i: 점 차수 — 모서리 2, 테두리 3, 내부 4", (n) => {
    const g = createGrid(n);
    for (let d = 0; d < g.dotCount; d++) {
      const { r, c } = dotCoord(g, d);
      const onRowEdge = r === 0 || r === n;
      const onColEdge = c === 0 || c === n;
      const expected = onRowEdge && onColEdge ? 2 : onRowEdge || onColEdge ? 3 : 4;
      expect(dotEdgesOf(g, d)).toHaveLength(expected);
    }
  });

  it.each([1, 5, 30])("N=%i: 변 → 양 끝 점이 그 변을 포함한다", (n) => {
    const g = createGrid(n);
    for (let e = 0; e < g.edgeCount; e++) {
      const [a, b] = edgeDotsOf(g, e);
      expect(a).not.toBe(b);
      expect(dotEdgesOf(g, a)).toContain(e);
      expect(dotEdgesOf(g, b)).toContain(e);
    }
  });

  it.each([1, 5, 30])("N=%i: 변 → 인접 칸 — 테두리 1개, 내부 2개, 칸의 변 목록과 일치", (n) => {
    const g = createGrid(n);
    for (let e = 0; e < g.edgeCount; e++) {
      const { dir, r, c } = edgeCoord(g, e);
      const border = dir === "h" ? r === 0 || r === n : c === 0 || c === n;
      const cells = edgeCellsOf(g, e);
      expect(cells).toHaveLength(border ? 1 : 2);
      for (const cell of cells) expect(cellEdgesOf(g, cell)).toContain(e);
    }
    // 역방향: 각 칸의 네 변은 모두 그 칸을 인접 칸으로 가진다
    for (let cell = 0; cell < g.cellCount; cell++) {
      for (const e of cellEdgesOf(g, cell)) expect(edgeCellsOf(g, e)).toContain(cell);
    }
  });

  it("N=1: 칸 하나의 네 변이 전체 변이다", () => {
    const g = createGrid(1);
    expect(cellEdgesOf(g, 0).sort()).toEqual([0, 1, 2, 3]);
    expect(g.dotEdges.filter((x) => x === NONE)).toHaveLength(8);
  });

  it("가로 변 인접 칸은 [위, 아래], 세로 변은 [왼쪽, 오른쪽] 순서다", () => {
    const g = createGrid(3);
    expect(Array.from(g.edgeCells.slice(hEdge(g, 1, 1) * 2, hEdge(g, 1, 1) * 2 + 2))).toEqual([
      cellIndex(g, 0, 1),
      cellIndex(g, 1, 1),
    ]);
    expect(Array.from(g.edgeCells.slice(vEdge(g, 1, 0) * 2, vEdge(g, 1, 0) * 2 + 2))).toEqual([
      NONE,
      cellIndex(g, 1, 0),
    ]);
  });
});
