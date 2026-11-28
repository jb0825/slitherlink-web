import { describe, expect, it } from "vitest";
import { createGrid } from "@/core/grid";
import { sameLines } from "@/core/rules";
import { parseClues, parseSolution } from "@/core/serialize";
import { LEVEL_RANK, solveLogically } from "@/core/solver/logic";
import { UNKNOWN } from "@/core/solver/state";
import type { Clue } from "@/core/types";
import { FIXTURES, fixture } from "./fixtures";

const load = (name: string) => {
  const f = fixture(name);
  const grid = createGrid(f.n);
  return { f, grid, clues: parseClues(f.clues, grid), truth: parseSolution(f.solution, grid) };
};

describe("논리 풀이기 (§6.2)", () => {
  it("쉬움 샘플: 기본 기법만으로 완성, 최고 레벨 1, 정답과 일치", () => {
    for (const f of FIXTURES.filter((x) => x.level === "basic")) {
      const { grid, clues, truth } = load(f.name);
      const res = solveLogically({ grid, clues }, "basic");
      expect(res.solved, f.name).toBe(true);
      expect(res.contradiction).toBe(false);
      expect(res.maxLevel).toBe(LEVEL_RANK.basic);
      expect(sameLines(res.edges, truth), f.name).toBe(true);
      expect(Object.keys(res.usage)).toContain("cellRule");
      // 고급 레벨을 허용해도 기본 기법만 쓴다 (기본이 막힐 때만 고급 기법 시도)
      expect(solveLogically({ grid, clues }, "advanced").maxLevel, f.name).toBe(1);
    }
  });

  it("어려움 샘플: 기본으로는 막히고 고급 기법으로 완성, 최고 레벨 2", () => {
    for (const f of FIXTURES.filter((x) => x.level === "advanced")) {
      const { grid, clues, truth } = load(f.name);
      const basic = solveLogically({ grid, clues }, "basic");
      expect(basic.solved, f.name).toBe(false);
      expect(basic.contradiction).toBe(false);
      const adv = solveLogically({ grid, clues }, "advanced");
      expect(adv.solved, f.name).toBe(true);
      expect(adv.maxLevel).toBe(LEVEL_RANK.advanced);
      expect(sameLines(adv.edges, truth), f.name).toBe(true);
    }
  });

  it("기본 레벨이 기본값이 아니라 advanced가 기본값", () => {
    const { grid, clues } = load("adv7a");
    expect(solveLogically({ grid, clues }).solved).toBe(true);
  });

  it("논리로 다 못 푸는 퍼즐: 완성 못 하지만 모순도 아니고, 정한 변은 모두 정답과 일치", () => {
    const { grid, clues, truth } = load("u10");
    const res = solveLogically({ grid, clues }, "advanced");
    expect(res.solved).toBe(false);
    expect(res.contradiction).toBe(false);
    for (let e = 0; e < truth.length; e++) {
      if (res.edges[e] === UNKNOWN) continue;
      expect(res.edges[e] === 1, `변 ${e}`).toBe(truth[e] === 1);
    }
  });

  it("모순 퍼즐: contradiction = true", () => {
    const grid = createGrid(5);
    const res = solveLogically({
      grid,
      clues: parseClues([".....", "..0..", ".030.", "..0..", "....."], grid),
    });
    expect(res.contradiction).toBe(true);
    expect(res.solved).toBe(false);
    // 1×1 격자의 3: 모서리 3 패턴 뒤 점 규칙에서 모순
    const one = createGrid(1);
    expect(solveLogically({ grid: one, clues: [3] }, "basic").contradiction).toBe(true);
  });

  it("모든 변이 정해졌지만 칸 제약이 틀린 경우도 모순으로 잡는다", () => {
    // 1×1 격자의 2: 기본 기법은 진전 없음(모순을 못 봄) → 고급 기법에서 모순 발견
    const grid = createGrid(1);
    expect(solveLogically({ grid, clues: [2] }, "basic").contradiction).toBe(false);
    expect(solveLogically({ grid, clues: [2] }, "advanced").contradiction).toBe(true);
  });

  it("힌트가 하나도 없으면 아무 기법도 진전이 없다: 최고 레벨 0", () => {
    const grid = createGrid(5);
    const res = solveLogically({ grid, clues: new Array<Clue>(25).fill(null) });
    expect(res.solved).toBe(false);
    expect(res.contradiction).toBe(false);
    expect(res.maxLevel).toBe(0);
    expect(res.usage).toEqual({});
  });

  it("Puzzle JSON 형식도 받는다", () => {
    const f = fixture("basic5");
    const res = solveLogically(
      {
        id: "x",
        rows: 5,
        cols: 5,
        difficulty: "easy",
        clues: f.clues,
        solution: f.solution,
        seed: 0,
        generatorVersion: 1,
      },
      "basic",
    );
    expect(res.solved).toBe(true);
  });
});
