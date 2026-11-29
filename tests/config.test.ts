import { describe, expect, it } from "vitest";
import {
  DEFAULT_DIFFICULTY,
  DEFAULT_SIZE,
  DIFFICULTIES,
  SIZES,
  enabledSizes,
  isDifficulty,
  isEnabledSize,
  puzzleSource,
} from "@/core/config";

describe("크기·난이도 설정 (§8)", () => {
  it("5·7·10·12·15·30이 모두 활성화되어 있다 (t15)", () => {
    expect(enabledSizes()).toEqual([5, 7, 10, 12, 15, 30]);
    expect(SIZES.every((s) => s.enabled)).toBe(true);
  });

  it("목록에 없는 크기는 비활성이다", () => {
    expect(isEnabledSize(6)).toBe(false);
  });

  it("난이도는 easy·hard 두 가지다", () => {
    expect(DIFFICULTIES).toEqual(["easy", "hard"]);
    expect(isDifficulty("easy")).toBe(true);
    expect(isDifficulty("hard")).toBe(true);
    expect(isDifficulty("normal")).toBe(false);
    expect(isDifficulty(undefined)).toBe(false);
  });

  it("기본값은 활성 크기·유효 난이도다", () => {
    expect(isEnabledSize(DEFAULT_SIZE)).toBe(true);
    expect(isDifficulty(DEFAULT_DIFFICULTY)).toBe(true);
  });

  it("크기별 공급 방식 (§5.5): 30을 뺀 크기는 묶음 → 런타임, 30은 묶음만", () => {
    for (const n of [5, 7, 10, 12, 15])
      expect(puzzleSource(n)).toEqual({ pack: true, runtime: true });
    expect(puzzleSource(30)).toEqual({ pack: true, runtime: false });
    expect(puzzleSource(6)).toEqual({ pack: false, runtime: true });
  });
});
