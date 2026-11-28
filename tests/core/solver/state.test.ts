import { describe, expect, it } from "vitest";
import { createGrid, dotIndex, hEdge, vEdge } from "@/core/grid";
import { parseClues } from "@/core/serialize";
import { CROSS, LINE, SolverState, UNKNOWN, toProblem } from "@/core/solver/state";
import type { Clue, Puzzle } from "@/core/types";

const empty = (n: number) => {
  const grid = createGrid(n);
  return new SolverState({ grid, clues: new Array<Clue>(grid.cellCount).fill(null) });
};

/** 비교용: 공개 카운터 전부 */
const dump = (s: SolverState) => ({
  edge: Array.from(s.edge),
  cellLine: Array.from(s.cellLine),
  cellCross: Array.from(s.cellCross),
  dotLine: Array.from(s.dotLine),
  dotCross: Array.from(s.dotCross),
  lineCount: s.lineCount,
  unknownCount: s.unknownCount,
  closed: s.closed,
  roots: Array.from({ length: s.grid.dotCount }, (_, d) => s.find(d)),
  comp: Array.from({ length: s.grid.dotCount }, (_, d) => s.componentLines(d)),
});

describe("풀이 상태 (§6.1)", () => {
  it("toProblem: Puzzle JSON → 격자·힌트", () => {
    const puzzle: Puzzle = {
      id: "t",
      rows: 2,
      cols: 3,
      difficulty: "easy",
      clues: ["3.0", "..1"],
      solution: "0".repeat(17),
      seed: 1,
      generatorVersion: 1,
    };
    const p = toProblem(puzzle);
    expect(p.grid.rows).toBe(2);
    expect(p.grid.cols).toBe(3);
    expect(p.clues).toEqual([3, null, 0, null, null, 1]);
    expect(toProblem(p)).toBe(p);
    expect(new SolverState(p).clue[1]).toBe(-1);
  });

  it("힌트 개수가 격자와 다르면 예외", () => {
    expect(() => new SolverState({ grid: createGrid(2), clues: [null] })).toThrow();
  });

  it("선·X 카운터 갱신, 같은 값 재설정은 무시, 다른 값은 모순", () => {
    const s = empty(2);
    const g = s.grid;
    const e = hEdge(g, 1, 0); // 칸 (0,0)과 (1,0) 사이
    expect(s.set(e, LINE)).toBe(true);
    expect(s.cellLine[0]).toBe(1);
    expect(s.cellLine[2]).toBe(1);
    expect(s.dotLine[dotIndex(g, 1, 0)]).toBe(1);
    expect(s.lineCount).toBe(1);
    expect(s.set(e, LINE)).toBe(true);
    expect(s.lineCount).toBe(1);
    expect(s.set(e, CROSS)).toBe(false);

    const x = vEdge(g, 0, 0);
    expect(s.set(x, CROSS)).toBe(true);
    expect(s.cellCross[0]).toBe(1);
    expect(s.dotCross[dotIndex(g, 0, 0)]).toBe(1);
    expect(s.unknownCount).toBe(g.edgeCount - 2);
  });

  it("작은 루프는 즉시 모순, 전체 루프는 닫힘", () => {
    // 2×2: 왼쪽 위 칸 둘레를 닫으면서 다른 선이 있으면 작은 루프
    const s = empty(2);
    const g = s.grid;
    expect(s.set(hEdge(g, 2, 1), LINE)).toBe(true); // 떨어진 선
    expect(s.set(hEdge(g, 0, 0), LINE)).toBe(true);
    expect(s.set(vEdge(g, 0, 1), LINE)).toBe(true);
    expect(s.set(hEdge(g, 1, 0), LINE)).toBe(true);
    expect(s.set(vEdge(g, 0, 0), LINE)).toBe(false); // 닫으면 고리 4개 ≠ 전체 선 5개
    expect(s.closed).toBe(false);

    const t = empty(1);
    const g1 = t.grid;
    for (const e of [hEdge(g1, 0, 0), vEdge(g1, 0, 1), hEdge(g1, 1, 0)]) t.set(e, LINE);
    const before = t.mark();
    expect(t.set(vEdge(g1, 0, 0), LINE)).toBe(true);
    expect(t.closed).toBe(true);
    expect(t.isSolved()).toBe(true);
    t.undo(before);
    expect(t.closed).toBe(false);
  });

  it("루프가 닫힌 뒤 새 선은 모순 (같은 연결 요소·다른 연결 요소 모두)", () => {
    const s = empty(3);
    const g = s.grid;
    // 왼쪽 위 칸 둘레 닫기
    for (const e of [hEdge(g, 0, 0), vEdge(g, 0, 1), hEdge(g, 1, 0), vEdge(g, 0, 0)]) {
      expect(s.set(e, LINE)).toBe(true);
    }
    expect(s.closed).toBe(true);
    const m = s.mark();
    expect(s.set(hEdge(g, 3, 2), LINE)).toBe(false); // 떨어진 새 선
    s.undo(m);
    expect(s.closed).toBe(true);
    expect(s.set(hEdge(g, 0, 1), LINE)).toBe(false); // 루프에 붙는 선
    s.undo(m);
    expect(s.closed).toBe(true);
  });

  it("undo는 모든 카운터와 Union-Find를 정확히 되돌린다", () => {
    const s = empty(3);
    const g = s.grid;
    s.set(hEdge(g, 0, 0), LINE);
    s.set(vEdge(g, 2, 3), CROSS);
    const base = dump(s);
    const m = s.mark();
    s.set(hEdge(g, 0, 1), LINE);
    s.set(vEdge(g, 0, 2), LINE);
    s.set(hEdge(g, 3, 0), LINE);
    s.set(vEdge(g, 0, 0), LINE);
    s.set(hEdge(g, 1, 1), CROSS);
    s.set(vEdge(g, 1, 0), LINE);
    s.set(hEdge(g, 2, 0), LINE); // 왼쪽 열을 따라 이어 붙임
    expect(dump(s)).not.toEqual(base);
    s.undo(m);
    expect(dump(s)).toEqual(base);
  });

  it("칸 제약 전파: 3 칸에 X가 하나면 나머지 세 변은 선", () => {
    const grid = createGrid(3);
    const s = new SolverState({ grid, clues: parseClues(["...", ".3.", "..."], grid) });
    s.set(hEdge(grid, 1, 1), CROSS);
    expect(s.propagate()).toBe(true);
    expect(s.edge[hEdge(grid, 2, 1)]).toBe(LINE);
    expect(s.edge[vEdge(grid, 1, 1)]).toBe(LINE);
    expect(s.edge[vEdge(grid, 1, 2)]).toBe(LINE);
  });

  it("칸 제약 위반은 모순: 1 칸에 선 2개", () => {
    const grid = createGrid(2);
    const s = new SolverState({ grid, clues: [1, null, null, null] });
    s.set(hEdge(grid, 0, 0), LINE);
    s.set(vEdge(grid, 0, 0), LINE);
    expect(s.propagate()).toBe(false);
  });

  it("점 제약 전파: 모서리 점에 선 하나면 나머지 변도 선, 막다른 점은 모순", () => {
    const s = empty(2);
    const g = s.grid;
    s.set(hEdge(g, 0, 0), LINE);
    expect(s.propagate()).toBe(true);
    expect(s.edge[vEdge(g, 0, 0)]).toBe(LINE);

    const t = empty(2);
    t.set(vEdge(g, 0, 0), CROSS);
    t.set(hEdge(g, 0, 0), LINE);
    expect(t.propagate()).toBe(false);
  });

  it("점 차수 3은 모순", () => {
    const s = empty(2);
    const g = s.grid;
    s.set(hEdge(g, 1, 0), LINE);
    s.set(hEdge(g, 1, 1), LINE);
    s.set(vEdge(g, 0, 1), LINE);
    expect(s.checkDot(dotIndex(g, 1, 1))).toBe(false);
  });

  it("루프가 닫히면 남은 미정 변은 모두 X", () => {
    const grid = createGrid(2);
    const s = new SolverState({ grid, clues: new Array<Clue>(4).fill(null) });
    for (const e of [hEdge(grid, 0, 0), vEdge(grid, 0, 1), hEdge(grid, 1, 0), vEdge(grid, 0, 0)]) {
      s.set(e, LINE);
    }
    expect(s.propagate()).toBe(true);
    expect(s.unknownCount).toBe(0);
    expect(s.isSolved()).toBe(true);
    expect(Array.from(s.snapshot()).filter((v) => v === UNKNOWN)).toHaveLength(0);
  });

  it("propagate(budget)은 상한만큼만 처리하고 모순 없이 멈춘다", () => {
    const grid = createGrid(5);
    const s = new SolverState({ grid, clues: new Array<Clue>(25).fill(0) });
    s.set(hEdge(grid, 0, 0), CROSS);
    expect(s.propagate(1)).toBe(true);
    const partial = s.unknownCount;
    expect(s.propagate()).toBe(true);
    expect(s.unknownCount).toBeLessThan(partial);
  });

  it("propagateAll: 초기 힌트만으로 전파 (0 칸 주변 X)", () => {
    const grid = createGrid(3);
    const s = new SolverState({ grid, clues: parseClues(["...", ".0.", "..."], grid) });
    expect(s.propagateAll()).toBe(true);
    expect(s.edge[hEdge(grid, 1, 1)]).toBe(CROSS);
    expect(s.edge[vEdge(grid, 1, 2)]).toBe(CROSS);
  });
});
