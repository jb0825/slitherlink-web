import { describe, expect, it } from "vitest";
import { generatePuzzle, GENERATOR_VERSION } from "@/core/generator";
import {
  PACK_FORMAT_VERSION,
  checkPuzzleShape,
  createPack,
  packFileName,
  parsePack,
  verifyPack,
} from "@/core/pack";
import type { Puzzle } from "@/core/types";

const easy = [1, 2, 3].map((s) => generatePuzzle(5, "easy", s));
const hard = generatePuzzle(5, "hard", 1_000_001);

describe("문제 묶음 (t4-2, t4-3)", () => {
  it("파일 이름과 머리 정보", () => {
    expect(packFileName(10, "hard")).toBe("10-hard.json");
    expect(createPack(5, "easy", easy)).toEqual({
      formatVersion: PACK_FORMAT_VERSION,
      size: 5,
      difficulty: "easy",
      generatorVersion: GENERATOR_VERSION,
      puzzles: easy,
    });
  });

  it("생성한 묶음은 재검증 통과", () => {
    expect(verifyPack(createPack(5, "easy", easy))).toEqual({ count: 3, errors: [] });
    expect(verifyPack(createPack(5, "hard", [hard])).errors).toEqual([]);
  });

  it("머리 정보 오류", () => {
    const base = createPack(5, "easy", easy);
    expect(verifyPack(null).errors[0]).toMatch("객체가 아님");
    expect(verifyPack({ ...base, formatVersion: 99 }).errors[0]).toMatch("formatVersion");
    expect(verifyPack({ ...base, size: 1 }).errors[0]).toMatch("size");
    expect(verifyPack({ ...base, difficulty: "x" }).errors[0]).toMatch("difficulty");
    expect(verifyPack({ ...base, generatorVersion: "1" }).errors[0]).toMatch("generatorVersion");
    expect(verifyPack({ ...base, puzzles: {} }).errors[0]).toMatch("puzzles");
  });

  it("다른 난이도로 표시한 퍼즐은 난이도 검증 실패", () => {
    // 쉬움 퍼즐을 어려움 묶음에 넣으면(id·difficulty만 바꿔서) 난이도 판정에서 떨어진다
    const p = easy[0];
    const asHard: Puzzle = { ...p, difficulty: "hard", id: p.id.replace("easy", "hard") };
    expect(verifyPack(createPack(5, "hard", [asHard])).errors).toEqual([
      `#0 (${asHard.id}): 검증 실패 (difficulty)`,
    ]);
  });

  it("힌트를 지워 다중해가 된 퍼즐은 실패", () => {
    const p = easy[0];
    const blank: Puzzle = { ...p, clues: p.clues.map((l) => ".".repeat(l.length)) };
    const errors = verifyPack(createPack(5, "easy", [blank])).errors;
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/검증 실패 \((rules|not-unique)\)/);
  });

  it("정답이 힌트와 맞지 않으면 실패", () => {
    const p = easy[0];
    const zeros: Puzzle = { ...p, solution: "0".repeat(p.solution.length) };
    expect(verifyPack(createPack(5, "easy", [zeros])).errors[0]).toMatch("검증 실패 (rules)");
  });

  it("중복 id·힌트·루프는 실패", () => {
    const errors = verifyPack(createPack(5, "easy", [easy[0], easy[0]])).errors;
    expect(errors).toEqual([
      `#1 (${easy[0].id}): id 중복`,
      `#1 (${easy[0].id}): 같은 힌트의 퍼즐이 이미 있음`,
      `#1 (${easy[0].id}): 같은 정답 루프의 퍼즐이 이미 있음`,
    ]);
  });

  it("형식 오류 퍼즐", () => {
    const p = easy[0];
    const cases: [unknown, string][] = [
      [null, "객체가 아님"],
      [{ ...p, id: "" }, "id 없음"],
      [{ ...p, rows: 7 }, "크기"],
      [{ ...p, difficulty: "hard" }, "난이도"],
      [{ ...p, seed: -1 }, "seed"],
      [{ ...p, seed: 1.5 }, "seed"],
      [{ ...p, id: "5x5-easy-999999" }, "id가 시드와"],
      [{ ...p, generatorVersion: undefined }, "generatorVersion"],
      [{ ...p, clues: "..." }, "clues"],
      [{ ...p, solution: 1 }, "solution"],
      [{ ...p, clues: ["x"] }, "힌트 행 수"],
      [{ ...p, solution: "2" + p.solution.slice(1) }, "잘못된 문자"],
    ];
    for (const [value, msg] of cases) expect(checkPuzzleShape(value, 5, "easy")).toMatch(msg);
    expect(checkPuzzleShape(p, 5, "easy")).toBeNull();
    expect(verifyPack(createPack(5, "easy", [null as unknown as Puzzle])).errors).toEqual([
      "#0: 객체가 아님",
    ]);
  });

  it("parsePack: 크기·난이도가 맞을 때만, 형식이 잘못된 퍼즐은 뺌", () => {
    const pack = createPack(5, "easy", [...easy, { ...easy[0], id: "" }]);
    expect(parsePack(pack, 5, "easy")?.puzzles).toEqual(easy);
    expect(parsePack(pack, 7, "easy")).toBeNull();
    expect(parsePack(pack, 5, "hard")).toBeNull();
    expect(parsePack("nope", 5, "easy")).toBeNull();
  });
});
