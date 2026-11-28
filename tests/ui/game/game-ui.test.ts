import { describe, expect, it } from "vitest";
import { createGrid } from "@/core/grid";
import { assertMatchesSolution, createGame, puzzleData, tapEdge } from "@/state/game";
import { describeElapsed, formatElapsed } from "@/ui/game/format";
import { nextPuzzleKind } from "@/ui/game/nextPuzzle";
import { makePuzzle, solutionEdges } from "../../state/fixtures";

describe("경과 시간 표시", () => {
  it("m:ss / h:mm:ss", () => {
    expect(formatElapsed(0)).toBe("0:00");
    expect(formatElapsed(65_999)).toBe("1:05");
    expect(formatElapsed(3_600_000 + 61_000)).toBe("1:01:01");
    expect(formatElapsed(-5)).toBe("0:00");
  });

  it("낭독용", () => {
    expect(describeElapsed(5_000)).toBe("5초");
    expect(describeElapsed(185_000)).toBe("3분 5초");
    expect(describeElapsed(3_600_000)).toBe("1시간 0분 0초");
  });
});

describe("다음 문제 (§3.4)", () => {
  const sizes = [5, 7, 10];
  it("쉬움 → 같은 크기 어려움", () => {
    expect(nextPuzzleKind({ size: 7, difficulty: "easy" }, sizes)).toEqual({
      size: 7,
      difficulty: "hard",
    });
  });
  it("어려움 → 다음 크기 쉬움", () => {
    expect(nextPuzzleKind({ size: 5, difficulty: "hard" }, sizes)).toEqual({
      size: 7,
      difficulty: "easy",
    });
  });
  it("가장 큰 크기 어려움 → 그대로", () => {
    expect(nextPuzzleKind({ size: 10, difficulty: "hard" }, sizes)).toEqual({
      size: 10,
      difficulty: "hard",
    });
  });
});

describe("개발 빌드 정답 일치 assert (§2.3)", () => {
  it("정답대로 클리어하면 통과하고 cleared", () => {
    const puzzle = makePuzzle();
    let g = createGame(puzzle, 0);
    for (const e of solutionEdges(puzzle)) g = tapEdge(g, e, "line", 10);
    expect(g.status).toBe("cleared");
  });

  it("규칙상 풀렸지만 저장된 정답과 다르면 예외", () => {
    const puzzle = makePuzzle();
    const { solution } = puzzleData(puzzle);
    const other = new Uint8Array(createGrid(5).edgeCount);
    expect(() => assertMatchesSolution(puzzle, solution, solution)).not.toThrow();
    expect(() => assertMatchesSolution(puzzle, other, solution)).toThrow(/유일해 보장 위반/);
  });
});
