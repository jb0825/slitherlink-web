import { describe, expect, it } from "vitest";
import { createGrid, type Grid } from "@/core/grid";
import { boundaryEdges, generateLoop } from "@/core/generator";
import { createRng } from "@/core/rng";
import { dotDegrees, isSingleLoop } from "@/core/rules";
import { EdgeState } from "@/core/types";

/** 안쪽 칸이 4방향으로 연결되어 있는가 */
function insideConnected(grid: Grid, inside: Uint8Array): boolean {
  const cells = [...inside.keys()].filter((i) => inside[i]);
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length) {
    const x = stack.pop()!;
    const r = Math.floor(x / grid.cols);
    const c = x % grid.cols;
    for (const [rr, cc] of [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ]) {
      if (rr < 0 || rr >= grid.rows || cc < 0 || cc >= grid.cols) continue;
      const nb = rr * grid.cols + cc;
      if (inside[nb] && !seen.has(nb)) {
        seen.add(nb);
        stack.push(nb);
      }
    }
  }
  return seen.size === cells.length;
}

/** 바깥 칸이 모두 격자 바깥과 이어지는가 (구멍 없음) */
function noHoles(grid: Grid, inside: Uint8Array): boolean {
  const seen = new Uint8Array(grid.cellCount);
  const stack: number[] = [];
  for (let i = 0; i < grid.cellCount; i++) {
    const r = Math.floor(i / grid.cols);
    const c = i % grid.cols;
    const border = r === 0 || c === 0 || r === grid.rows - 1 || c === grid.cols - 1;
    if (border && !inside[i]) {
      seen[i] = 1;
      stack.push(i);
    }
  }
  while (stack.length) {
    const x = stack.pop()!;
    const r = Math.floor(x / grid.cols);
    const c = x % grid.cols;
    for (const [rr, cc] of [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ]) {
      if (rr < 0 || rr >= grid.rows || cc < 0 || cc >= grid.cols) continue;
      const nb = rr * grid.cols + cc;
      if (!inside[nb] && !seen[nb]) {
        seen[nb] = 1;
        stack.push(nb);
      }
    }
  }
  return [...inside.keys()].every((i) => inside[i] || seen[i]);
}

describe("루프 생성 (§5.2-1)", { timeout: 120_000 }, () => {
  it.each([5, 7, 10, 15, 30].map((n) => [n, n]))(
    "%i×%i: 안쪽 연결·구멍 없음·대각선 접촉 없음·단일 루프·면적 40~60%",
    (n) => {
      const grid = createGrid(n);
      const rng = createRng(n * 1000 + 7);
      const runs = n >= 15 ? 20 : 100;
      for (let t = 0; t < runs; t++) {
        const loop = generateLoop(grid, rng);
        expect(insideConnected(grid, loop.inside)).toBe(true);
        expect(noHoles(grid, loop.inside)).toBe(true);
        // 대각선 접촉이 있으면 차수 4인 점이 생긴다
        expect(Math.max(...dotDegrees(grid, loop.edges))).toBeLessThanOrEqual(2);
        expect(isSingleLoop(grid, loop.edges)).toBe(true);
        expect(loop.area).toBe(loop.inside.reduce((a, b) => a + b, 0));
        const fill = loop.area / grid.cellCount;
        expect(fill).toBeGreaterThanOrEqual(0.4 - 1 / grid.cellCount);
        expect(fill).toBeLessThanOrEqual(0.6 + 1 / grid.cellCount);
      }
    },
  );

  it("작은 격자(2×2, 3×3)와 직사각형에서도 단일 루프", () => {
    for (const [r, c] of [
      [2, 2],
      [3, 3],
      [3, 6],
    ]) {
      const grid = createGrid(r, c);
      const rng = createRng(r * 10 + c);
      for (let t = 0; t < 50; t++)
        expect(isSingleLoop(grid, generateLoop(grid, rng).edges)).toBe(true);
    }
  });

  it("면적 비율 옵션을 따른다", () => {
    const grid = createGrid(10);
    const rng = createRng(1);
    for (let t = 0; t < 30; t++) {
      const { area } = generateLoop(grid, rng, { minFill: 0.2, maxFill: 0.25 });
      expect(area).toBeGreaterThanOrEqual(20);
      expect(area).toBeLessThanOrEqual(25);
    }
  });

  it("같은 시드 → 같은 루프, 다른 시드 → 대체로 다른 루프", () => {
    const grid = createGrid(10);
    const a = generateLoop(grid, createRng(42)).edges;
    const b = generateLoop(grid, createRng(42)).edges;
    expect(b).toEqual(a);
    const distinct = new Set(
      Array.from({ length: 20 }, (_, s) => generateLoop(grid, createRng(s)).edges.join("")),
    );
    expect(distinct.size).toBe(20);
  });

  it("잘못된 크기·면적 비율은 예외", () => {
    expect(() => generateLoop(createGrid(1), createRng(1))).toThrow(RangeError);
    expect(() => generateLoop(createGrid(2, 1), createRng(1))).toThrow(RangeError);
    const g = createGrid(5);
    expect(() => generateLoop(g, createRng(1), { minFill: 0 })).toThrow(RangeError);
    expect(() => generateLoop(g, createRng(1), { minFill: 0.7, maxFill: 0.5 })).toThrow(RangeError);
    expect(() => generateLoop(g, createRng(1), { maxFill: 1 })).toThrow(RangeError);
  });

  it("boundaryEdges: 안쪽·바깥 경계 변만 선", () => {
    const grid = createGrid(3);
    const inside = new Uint8Array(9);
    inside[4] = 1; // 가운데 칸
    const edges = boundaryEdges(grid, inside);
    const lines = [...edges.keys()].filter((e) => edges[e] === EdgeState.Line);
    expect(lines.sort((x, y) => x - y)).toEqual(
      [...grid.cellEdges.slice(16, 20)].sort((x, y) => x - y),
    );
  });
});
