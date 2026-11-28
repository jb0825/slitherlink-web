import { describe, expect, it } from "vitest";
import { createGrid } from "@/core/grid";
import {
  GENERATOR_VERSION,
  clueRatio,
  computeClues,
  generatePuzzle,
  generatePuzzleDetailed,
  puzzleId,
  verifyGenerated,
} from "@/core/generator";
import { isSolved, sameLines } from "@/core/rules";
import { parseClues, parseSolution } from "@/core/serialize";
import { findSolutions, solveLogically } from "@/core/solver";
import type { Clue, Difficulty } from "@/core/types";
import { enumerateLoops, bruteCount } from "../solver/helpers";

const DIFFS: readonly Difficulty[] = ["easy", "hard"];

/** 생성된 퍼즐을 생성기와 별개의 경로로 검증 (노드 상한 없는 탐색, 규칙 판정, 논리 풀이기) */
function checkPuzzle(size: number, difficulty: Difficulty, seed: number) {
  const p = generatePuzzle(size, difficulty, seed);
  const grid = createGrid(p.rows, p.cols);
  const clues = parseClues(p.clues, grid);
  const solution = parseSolution(p.solution, grid);
  const search = findSolutions({ grid, clues }, { limit: 2 });
  expect(search.aborted).toBe(false);
  expect(search.count, `${p.id} 해 개수`).toBe(1);
  expect(sameLines(search.solutions[0], solution)).toBe(true);
  expect(isSolved(grid, clues, solution)).toBe(true);
  const basic = solveLogically(p, "basic").solved;
  if (difficulty === "easy") expect(basic, `${p.id} 기본 기법으로 풀림`).toBe(true);
  else {
    expect(basic, `${p.id} 기본 기법으로 막힘`).toBe(false);
    const adv = solveLogically(p, "advanced");
    expect(adv.solved).toBe(true);
    expect(adv.maxLevel).toBe(2);
  }
  return { p, ratio: clueRatio(clues) };
}

describe("생성기 속성 테스트 (§6.3)", { timeout: 120_000 }, () => {
  // 크기·난이도마다 시드 200개 → 전부 해 개수 1, 난이도 조건 통과, 정답 == 루프
  for (const size of [5, 7, 10]) {
    for (const difficulty of DIFFS) {
      it(
        `${size}×${size} ${difficulty}: 시드 200개 전부 유일해·난이도 통과`,
        { timeout: 300_000 },
        () => {
          const ratios: number[] = [];
          for (let seed = 1; seed <= 200; seed++) {
            ratios.push(checkPuzzle(size, difficulty, seed * 7919 + size).ratio);
          }
          const avg = ratios.reduce((a, b) => a + b, 0) / ratios.length;
          // t3-4: 힌트 비율이 참고 범위(쉬움 45~60%, 어려움 25~40%) 근처인지 로그로 확인
          console.info(
            `[t3-4] ${size}×${size} ${difficulty} 힌트 비율 평균 ${(avg * 100).toFixed(1)}% ` +
              `(최소 ${(Math.min(...ratios) * 100).toFixed(0)}%, 최대 ${(Math.max(...ratios) * 100).toFixed(0)}%)`,
          );
          if (difficulty === "easy") {
            expect(avg).toBeGreaterThanOrEqual(0.45);
            expect(avg).toBeLessThanOrEqual(0.6);
          } else {
            expect(avg).toBeGreaterThanOrEqual(0.25);
            expect(avg).toBeLessThanOrEqual(0.42);
          }
        },
      );
    }
  }

  it("4×4: 생성된 퍼즐의 해 개수를 솔버와 독립된 완전 탐색으로 확인", () => {
    const cat = enumerateLoops(4, 4);
    for (let seed = 1; seed <= 100; seed++) {
      const p = generatePuzzle(4, "easy", seed);
      expect(bruteCount(cat, parseClues(p.clues, cat.grid))).toBe(1);
    }
  });
});

describe("generatePuzzle 출력 (§4.3, §5.2-4)", { timeout: 120_000 }, () => {
  it("같은 시드 → 같은 퍼즐 (재현성)", () => {
    for (const difficulty of DIFFS) {
      for (const size of [5, 7, 10]) {
        expect(generatePuzzle(size, difficulty, 123)).toEqual(
          generatePuzzle(size, difficulty, 123),
        );
      }
    }
  });

  it("다른 시드 → 다른 퍼즐", () => {
    const ids = new Set(
      Array.from({ length: 30 }, (_, s) => generatePuzzle(7, "hard", s).clues.join("/")),
    );
    expect(ids.size).toBe(30);
  });

  it("§4.3 형식: id·크기·힌트·정답·시드·버전", () => {
    const p = generatePuzzle(10, "hard", 123);
    expect(p.id).toBe("10x10-hard-000123");
    expect(p.rows).toBe(10);
    expect(p.cols).toBe(10);
    expect(p.difficulty).toBe("hard");
    expect(p.clues).toHaveLength(10);
    p.clues.forEach((row) => expect(row).toMatch(/^[0-3.]{10}$/));
    expect(p.solution).toMatch(/^[01]{220}$/);
    expect(p.seed).toBe(123);
    expect(p.generatorVersion).toBe(GENERATOR_VERSION);
  });

  it("시드는 부호 없는 32비트로 정규화된다", () => {
    const p = generatePuzzle(5, "easy", -1);
    expect(p.seed).toBe(4294967295);
    expect(p.id).toBe("5x5-easy-4294967295");
    expect(generatePuzzle(5, "easy", 2 ** 32 + 5)).toEqual(generatePuzzle(5, "easy", 5));
    expect(puzzleId(7, "easy", 42)).toBe("7x7-easy-000042");
  });

  it("generatePuzzleDetailed: 시도 횟수·힌트 비율·면적 통계", () => {
    const { puzzle, stats } = generatePuzzleDetailed(7, "easy", 1);
    expect(stats.attempts).toBeGreaterThanOrEqual(1);
    const grid = createGrid(7);
    expect(stats.clueRatio).toBe(clueRatio(parseClues(puzzle.clues, grid)));
    expect(stats.fill).toBeGreaterThanOrEqual(0.4);
    expect(stats.fill).toBeLessThanOrEqual(0.6);
  });

  it("잘못된 크기, 시도 횟수 소진은 예외", () => {
    expect(() => generatePuzzle(1, "easy", 1)).toThrow(RangeError);
    expect(() => generatePuzzle(5.5, "easy", 1)).toThrow(RangeError);
    expect(() => generatePuzzle(5, "easy", 1, { maxAttempts: 0 })).toThrow(/생성 실패/);
  });

  it("어려움 조건을 못 맞추면 새 루프로 다시 시작한다 (3×3 어려움)", () => {
    // 3×3은 기본 기법만으로 풀리는 경우가 많아 재시작이 일어난다
    let restarted = false;
    for (let seed = 1; seed <= 30 && !restarted; seed++) {
      try {
        restarted = generatePuzzleDetailed(3, "hard", seed, { maxAttempts: 50 }).stats.attempts > 1;
      } catch {
        restarted = true; // 50번 모두 실패 = 50번 재시작
      }
    }
    expect(restarted).toBe(true);
  });
});

describe("verifyGenerated (§5.2-4)", { timeout: 120_000 }, () => {
  const p = generatePuzzle(7, "easy", 77);
  const grid = createGrid(7);
  const clues = parseClues(p.clues, grid);
  const solution = parseSolution(p.solution, grid);

  it("통과하면 null", () => {
    expect(verifyGenerated(grid, clues, solution, "easy")).toBeNull();
  });

  it("쉬움 퍼즐을 어려움으로 검증하면 difficulty", () => {
    expect(verifyGenerated(grid, clues, solution, "hard")).toBe("difficulty");
  });

  it("정답이 힌트와 맞지 않으면 rules", () => {
    const wrong = solution.slice();
    wrong.fill(0);
    expect(verifyGenerated(grid, clues, wrong, "easy")).toBe("rules");
  });

  it("다중해면 not-unique, 탐색 상한 초과도 not-unique", () => {
    const sparse: Clue[] = clues.map(() => null);
    // 정답 루프와 맞는 힌트 한 개만 남기면 해가 여러 개
    const full = computeClues(grid, solution);
    sparse[0] = full[0];
    expect(verifyGenerated(grid, sparse, solution, "easy")).toBe("not-unique");
    expect(verifyGenerated(grid, clues, solution, "easy", 0)).toBe("not-unique");
  });

  it("어려움 퍼즐: 기본 기법만으로는 막히고 고급 기법으로 풀린다", () => {
    const h = generatePuzzle(7, "hard", 77);
    const hg = createGrid(7);
    const hc = parseClues(h.clues, hg);
    const hs = parseSolution(h.solution, hg);
    expect(verifyGenerated(hg, hc, hs, "hard")).toBeNull();
    expect(verifyGenerated(hg, hc, hs, "easy")).toBe("difficulty");
  });
});

describe("생성 시간 측정 (§5.4, t3-6)", { timeout: 120_000 }, () => {
  it("5·7·10 크기별 평균 생성 시간 (목표 1초 이내)", { timeout: 300_000 }, () => {
    for (const size of [5, 7, 10]) {
      for (const difficulty of DIFFS) {
        const runs = 30;
        let total = 0;
        let worst = 0;
        for (let seed = 1; seed <= runs; seed++) {
          const t = performance.now();
          generatePuzzle(size, difficulty, 1_000_000 + seed);
          const dt = performance.now() - t;
          total += dt;
          worst = Math.max(worst, dt);
        }
        const avg = total / runs;
        console.info(
          `[t3-6] ${size}×${size} ${difficulty}: 평균 ${avg.toFixed(1)}ms, 최악 ${worst.toFixed(0)}ms (${runs}회)`,
        );
        // CI(커버리지 수집 포함)에서도 넉넉히 지켜야 하는 상한. 목표는 1초
        expect(avg).toBeLessThan(1000);
      }
    }
  });
});
