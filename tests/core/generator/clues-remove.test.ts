import { describe, expect, it } from "vitest";
import { createGrid } from "@/core/grid";
import {
  clueRatio,
  computeClues,
  generateLoop,
  isUnique,
  logicAcceptor,
  logicSolves,
  removeClues,
  uniqueAcceptor,
} from "@/core/generator";
import { createRng } from "@/core/rng";
import { cellLineCount } from "@/core/rules";
import { countSolutions } from "@/core/solver";
import { EdgeState, type Clue } from "@/core/types";

describe("힌트 계산 (§5.2-2)", { timeout: 120_000 }, () => {
  it("모든 칸의 숫자 = 주변 정답 선 개수 (0~3)", () => {
    const grid = createGrid(10);
    const rng = createRng(3);
    for (let t = 0; t < 20; t++) {
      const { edges } = generateLoop(grid, rng);
      const clues = computeClues(grid, edges);
      expect(clues).toHaveLength(100);
      clues.forEach((k, i) => {
        expect(k).toBe(cellLineCount(grid, edges, i));
        expect(k).toBeLessThanOrEqual(3);
      });
      expect(clueRatio(clues)).toBe(1);
    }
  });

  it("선 4개인 칸은 단일 루프가 아니므로 예외", () => {
    const grid = createGrid(1);
    const edges = new Uint8Array(grid.edgeCount).fill(EdgeState.Line);
    expect(() => computeClues(grid, edges)).toThrow();
  });

  it("clueRatio", () => {
    expect(clueRatio([1, null, 2, null])).toBe(0.5);
    expect(clueRatio([])).toBe(0);
  });
});

describe("힌트 제거 (§5.2-3)", { timeout: 120_000 }, () => {
  it("유일성 acceptor: 결과는 유일해, 남은 힌트를 하나 더 지우면 유일하지 않음(극소)", () => {
    const grid = createGrid(5);
    const rng = createRng(11);
    for (let t = 0; t < 10; t++) {
      const { edges } = generateLoop(grid, rng);
      const full = computeClues(grid, edges);
      const clues = removeClues(grid, full, rng, uniqueAcceptor(grid, 50_000));
      expect(countSolutions({ grid, clues })).toBe(1);
      expect(clueRatio(clues)).toBeLessThan(1);
      for (let i = 0; i < clues.length; i++) {
        if (clues[i] === null) continue;
        const fewer = clues.slice();
        fewer[i] = null;
        expect(countSolutions({ grid, clues: fewer })).toBe(2);
      }
      // 남은 힌트는 원래 값 그대로
      clues.forEach((k, i) => k !== null && expect(k).toBe(full[i]));
    }
  });

  it("accept가 거부하면 되돌린다 (입력 배열은 바꾸지 않음)", () => {
    const grid = createGrid(5);
    const full = computeClues(grid, generateLoop(grid, createRng(1)).edges);
    const copy = full.slice();
    const out = removeClues(grid, full, createRng(2), () => false);
    expect(out).toEqual(full);
    expect(full).toEqual(copy);
  });

  it("minRatio 아래로는 지우지 않는다", () => {
    const grid = createGrid(10);
    const full = computeClues(grid, generateLoop(grid, createRng(5)).edges);
    const out = removeClues(grid, full, createRng(6), () => true, { minRatio: 0.3 });
    expect(clueRatio(out)).toBe(0.3);
    const none = removeClues(grid, full, createRng(6), () => true);
    expect(clueRatio(none)).toBe(0);
  });

  it("이미 지워진 칸은 건너뛴다", () => {
    const grid = createGrid(2);
    const clues: Clue[] = [null, 1, null, 1];
    let calls = 0;
    removeClues(grid, clues, createRng(1), () => {
      calls++;
      return false;
    });
    expect(calls).toBe(2);
  });

  it("논리 acceptor: 기본 기법으로 지운 결과는 기본 기법만으로 풀린다", () => {
    const grid = createGrid(7);
    const rng = createRng(9);
    const { edges } = generateLoop(grid, rng);
    const clues = removeClues(grid, computeClues(grid, edges), rng, logicAcceptor(grid, "basic"));
    expect(logicSolves(grid, clues, "basic")).toBe(true);
    expect(isUnique(grid, clues, 100_000)).toBe(true);
  });

  it("isUnique: 탐색 상한을 넘으면 확인 안 됨 = false", () => {
    const grid = createGrid(6);
    const empty = new Array<Clue>(36).fill(null);
    expect(isUnique(grid, empty, 100_000)).toBe(false); // 다중해
    const { edges } = generateLoop(grid, createRng(4));
    const full = computeClues(grid, edges);
    expect(isUnique(grid, full, 100_000)).toBe(true);
    expect(isUnique(grid, full, 0)).toBe(false); // 상한 0 → aborted
  });
});
