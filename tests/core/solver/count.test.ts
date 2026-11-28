import { describe, expect, it } from "vitest";
import { createGrid } from "@/core/grid";
import { createRng } from "@/core/rng";
import { isSolved, sameLines } from "@/core/rules";
import { parseClues, parseSolution } from "@/core/serialize";
import { countSolutions, findSolutions } from "@/core/solver/count";
import type { Clue } from "@/core/types";
import { FIXTURES, fixture } from "./fixtures";
import { bruteCount, bruteCountClues, enumerateLoops } from "./helpers";

const problemOf = (name: string) => {
  const f = fixture(name);
  const grid = createGrid(f.n);
  return { f, grid, clues: parseClues(f.clues, grid) };
};

describe("해 개수 세기 (§6.1)", () => {
  it("4×4 무작위 힌트 600개: 완전 탐색과 해 개수(최대 2)가 일치", () => {
    const cat = enumerateLoops(4, 4);
    const rng = createRng(20261128);
    const seen = [0, 0, 0];
    for (let t = 0; t < 600; t++) {
      const base = cat.counts[rng.int(0, cat.counts.length - 1)];
      const keep = rng.next();
      const clues: Clue[] = Array.from(base, (v) => (rng.next() < keep ? (v as Clue) : null));
      // 일부는 힌트 하나를 무작위로 바꿔 모순(해 0개) 사례를 섞는다
      if (rng.next() < 0.15) clues[rng.int(0, 15)] = rng.int(0, 3) as Clue;
      const expected = Math.min(bruteCount(cat, clues), 2);
      seen[expected]++;
      expect(countSolutions({ grid: cat.grid, clues })).toBe(expected);
    }
    // 0·1·2 모든 경우가 충분히 섞였는지
    expect(Math.min(...seen)).toBeGreaterThan(20);
  });

  it("힌트 없는 3×3: 모든 루프 수를 정확히 센다 (limit 충분히 크게)", () => {
    const cat = enumerateLoops(3, 3);
    const clues = new Array<Clue>(9).fill(null);
    expect(countSolutions({ grid: cat.grid, clues }, 10_000)).toBe(cat.loops.length);
  });

  it("limit개를 찾으면 즉시 멈춘다", () => {
    const grid = createGrid(5);
    const clues = new Array<Clue>(25).fill(null);
    const one = findSolutions({ grid, clues }, 1);
    expect(one.count).toBe(1);
    expect(one.solutions).toHaveLength(1);
    const two = findSolutions({ grid, clues }, 2);
    expect(two.count).toBe(2);
    expect(countSolutions({ grid, clues })).toBe(2); // 기본 limit = 2
    expect(() => countSolutions({ grid, clues }, 0)).toThrow(RangeError);
  });

  it("maxNodes를 넘으면 aborted로 멈춘다 (count는 하한)", () => {
    const grid = createGrid(6);
    const clues = new Array<Clue>(36).fill(null);
    const res = findSolutions({ grid, clues }, { limit: 1000, maxNodes: 50 });
    expect(res.aborted).toBe(true);
    expect(res.nodes).toBe(50);
    expect(res.count).toBeLessThan(1000);
    const full = findSolutions(problemOf("basic5"), { maxNodes: 1000 });
    expect(full.aborted).toBe(false);
    expect(full.count).toBe(1);
  });

  it("유일해 샘플(5·7·10) → 1, 찾은 해 == 저장된 정답이고 규칙 판정 통과", () => {
    for (const f of FIXTURES) {
      const { grid, clues } = problemOf(f.name);
      const res = findSolutions({ grid, clues });
      expect(res.count, f.name).toBe(1);
      expect(sameLines(res.solutions[0], parseSolution(f.solution, grid)), f.name).toBe(true);
      expect(isSolved(grid, clues, res.solutions[0]), f.name).toBe(true);
    }
  });

  it("Puzzle JSON 형식도 그대로 받는다", () => {
    const f = fixture("basic5");
    const puzzle = {
      id: "5x5-easy-test",
      rows: 5,
      cols: 5,
      difficulty: "easy" as const,
      clues: f.clues,
      solution: f.solution,
      seed: 12,
      generatorVersion: 1,
    };
    expect(countSolutions(puzzle)).toBe(1);
  });

  it("5×5 유일해 샘플은 2^25 완전 탐색으로도 해가 1개", () => {
    for (const name of ["u5", "basic5"]) {
      const { grid, clues } = problemOf(name);
      expect(bruteCountClues(grid, clues), name).toBe(1);
    }
  }, 180_000); // 2^25 완전 탐색: CI 2코어 러너에서 다른 무거운 테스트와 병렬로 돌면 40초 이상 걸린다

  it("다중해 샘플 → 2 이상: 최소 힌트 퍼즐에서 힌트 하나를 지우면 서로 다른 두 해가 나온다", () => {
    for (const name of ["u5", "u10"]) {
      const { grid, clues } = problemOf(name);
      const i = clues.findIndex((k) => k !== null);
      const removed = clues.slice();
      removed[i] = null;
      const res = findSolutions({ grid, clues: removed });
      expect(res.count, name).toBe(2);
      const [a, b] = res.solutions;
      expect(sameLines(a, b)).toBe(false);
      expect(isSolved(grid, removed, a)).toBe(true);
      expect(isSolved(grid, removed, b)).toBe(true);
    }
    // 5×5는 완전 탐색으로도 2개 이상
    const { grid, clues } = problemOf("u5");
    const removed = clues.slice();
    removed[clues.findIndex((k) => k !== null)] = null;
    expect(bruteCountClues(grid, removed)).toBeGreaterThanOrEqual(2);
  }, 180_000); // 5×5 완전 탐색: CI(커버리지 수집, 병렬 실행)에서 수십 초 걸릴 수 있다

  it("모순 샘플 → 0", () => {
    const g5 = createGrid(5);
    // 0으로 둘러싸인 3: 세 변이 필요하지만 네 변 모두 X
    expect(
      countSolutions({
        grid: g5,
        clues: parseClues([".....", "..0..", ".030.", "..0..", "....."], g5),
      }),
    ).toBe(0);
    // 1×1 격자의 유일한 루프는 4변 → 3은 불가능
    const g1 = createGrid(1);
    expect(countSolutions({ grid: g1, clues: [3] })).toBe(0);
    expect(countSolutions({ grid: g1, clues: [0] })).toBe(0);
    expect(countSolutions({ grid: g1, clues: [null] })).toBe(1);
    // 유일해 퍼즐의 힌트 하나를 바꿔 모순 만들기 (완전 탐색으로 확인)
    const { grid, clues } = problemOf("basic5");
    const broken = clues.slice();
    const i = broken.findIndex((k) => k === 2);
    broken[i] = 0;
    expect(bruteCountClues(grid, broken)).toBe(0);
    expect(countSolutions({ grid, clues: broken })).toBe(0);
  }, 180_000); // 5×5 완전 탐색

  it("10×10 샘플 해 개수 세기 시간 측정 (t2-6)", () => {
    const rows: string[] = [];
    for (const f of FIXTURES.filter((x) => x.n === 10)) {
      const { grid, clues } = problemOf(f.name);
      const runs = 5;
      const t0 = performance.now();
      let nodes = 0;
      for (let i = 0; i < runs; i++) nodes = findSolutions({ grid, clues }).nodes;
      const ms = (performance.now() - t0) / runs;
      const ratio = clues.filter((k) => k !== null).length / clues.length;
      rows.push(`${f.name} (힌트 ${Math.round(ratio * 100)}%): ${ms.toFixed(1)}ms, 노드 ${nodes}`);
      // 생성기는 힌트를 지울 때마다 해 세기를 반복하므로 한 번에 수십 ms 이내여야 한다
      expect(ms, f.name).toBeLessThan(500);
    }
    console.log(`[측정] 10×10 countSolutions 평균\n  ${rows.join("\n  ")}`);
  });
});
