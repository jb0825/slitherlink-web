import { describe, expect, it } from "vitest";
import { createGrid } from "@/core/grid";
import { createRng } from "@/core/rng";
import {
  createEdgeStates,
  parseClues,
  parseEdges,
  parseSolution,
  stringifyClues,
  stringifyEdges,
  stringifySolution,
} from "@/core/serialize";
import { EdgeState, type Clue } from "@/core/types";

describe("힌트 직렬화 (§4.3)", () => {
  const g = createGrid(3);

  it("행 문자열 → 칸 순서 배열", () => {
    expect(parseClues(["3.2", "...", "0.1"], g)).toEqual([
      3,
      null,
      2,
      null,
      null,
      null,
      0,
      null,
      1,
    ]);
  });

  it.each([1, 5, 30])("N=%i 무작위 힌트 왕복 변환", (n) => {
    const grid = createGrid(n);
    const rng = createRng(n);
    const choices: Clue[] = [null, 0, 1, 2, 3];
    const clues = Array.from({ length: grid.cellCount }, () => rng.pick(choices));
    const rows = stringifyClues(clues, grid);
    expect(rows).toHaveLength(n);
    rows.forEach((row) => expect(row).toMatch(new RegExp(`^[0-3.]{${n}}$`)));
    expect(parseClues(rows, grid)).toEqual(clues);
    expect(stringifyClues(parseClues(rows, grid), grid)).toEqual(rows);
  });

  it("잘못된 행 수·길이·문자는 예외", () => {
    expect(() => parseClues(["...", "..."], g)).toThrow();
    expect(() => parseClues(["...", "....", "..."], g)).toThrow();
    expect(() => parseClues(["...", ".4.", "..."], g)).toThrow();
    expect(() => parseClues(["...", ". .", "..."], g)).toThrow();
  });

  it("stringify: 잘못된 개수·값은 예외", () => {
    expect(() => stringifyClues([null], g)).toThrow();
    const bad = new Array(9).fill(null);
    bad[4] = 4;
    expect(() => stringifyClues(bad, g)).toThrow();
  });
});

describe("변 상태 직렬화 (§11.2)", () => {
  it.each([1, 5, 30])("N=%i 무작위 0/1/2 왕복 변환", (n) => {
    const grid = createGrid(n);
    const rng = createRng(1000 + n);
    const edges = createEdgeStates(grid);
    for (let i = 0; i < edges.length; i++) edges[i] = rng.int(0, 2);
    const text = stringifyEdges(edges);
    expect(text).toHaveLength(grid.edgeCount);
    expect(text).toMatch(/^[012]+$/);
    expect(parseEdges(text, grid)).toEqual(edges);
  });

  it("빈 상태는 전부 0", () => {
    const grid = createGrid(2);
    expect(stringifyEdges(createEdgeStates(grid))).toBe("0".repeat(grid.edgeCount));
  });

  it("잘못된 길이·문자·상태는 예외", () => {
    const grid = createGrid(1);
    expect(() => parseEdges("000", grid)).toThrow();
    expect(() => parseEdges("0003", grid)).toThrow();
    expect(() => stringifyEdges(new Uint8Array([0, 1, 3]))).toThrow();
  });

  it("정답 문자열은 0/1만 허용하고, X는 0으로 쓴다", () => {
    const grid = createGrid(1);
    expect(Array.from(parseSolution("1111", grid))).toEqual([1, 1, 1, 1]);
    expect(() => parseSolution("1112", grid)).toThrow();
    const edges = new Uint8Array([
      EdgeState.Line,
      EdgeState.Cross,
      EdgeState.Empty,
      EdgeState.Line,
    ]);
    expect(stringifySolution(edges)).toBe("1001");
    expect(stringifySolution(parseSolution("1001", grid))).toBe("1001");
  });
});
