import { describe, expect, it } from "vitest";
import { createRng, normalizeSeed } from "@/core/rng";

const take = (seed: number, n: number) => {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => rng.nextUint32());
};

describe("시드 난수 (§5.2)", () => {
  it("같은 시드 → 같은 수열", () => {
    expect(take(123456789, 100)).toEqual(take(123456789, 100));
  });

  it("다른 시드 → 다른 수열", () => {
    expect(take(1, 20)).not.toEqual(take(2, 20));
  });

  it("알고리즘 고정: 시드 1의 첫 값이 바뀌면 generatorVersion을 올려야 한다", () => {
    // mulberry32(1) 기준값. 이 테스트가 깨지면 기존 시드로 만든 퍼즐이 재현되지 않는다.
    expect(take(1, 3)).toEqual([2693262067, 11749833, 2265367787]);
  });

  it("next()는 [0, 1) 범위", () => {
    const rng = createRng(42);
    for (let i = 0; i < 10000; i++) {
      const x = rng.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it("int(min, max)는 양 끝을 포함하고 모든 값이 나온다", () => {
    const rng = createRng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const x = rng.int(-2, 3);
      expect(x).toBeGreaterThanOrEqual(-2);
      expect(x).toBeLessThanOrEqual(3);
      seen.add(x);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2, 3]);
  });

  it("int 잘못된 범위는 예외", () => {
    const rng = createRng(1);
    expect(() => rng.int(3, 2)).toThrow(RangeError);
    expect(() => rng.int(0, 1.5)).toThrow(RangeError);
  });

  it("shuffle은 같은 원소를 유지하고 시드에 따라 재현된다", () => {
    const a = createRng(9).shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
    const b = createRng(9).shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(a).toEqual(b);
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(createRng(9).shuffle([])).toEqual([]);
  });

  it("pick은 배열 원소를 반환, 빈 배열은 예외", () => {
    const rng = createRng(3);
    for (let i = 0; i < 50; i++) expect(["a", "b", "c"]).toContain(rng.pick(["a", "b", "c"]));
    expect(() => rng.pick([])).toThrow(RangeError);
  });

  it("state로 이어서 같은 수열을 재현한다", () => {
    const rng = createRng(555);
    rng.next();
    rng.next();
    const resumed = createRng(rng.state);
    expect(resumed.nextUint32()).toBe(rng.nextUint32());
  });

  it("시드 정규화: 음수·실수·2^32 이상도 32비트로, 유한하지 않은 값은 예외", () => {
    expect(normalizeSeed(-1)).toBe(4294967295);
    expect(normalizeSeed(3.9)).toBe(3);
    expect(normalizeSeed(2 ** 32 + 5)).toBe(5);
    expect(take(-1, 5)).toEqual(take(4294967295, 5));
    expect(() => normalizeSeed(NaN)).toThrow(RangeError);
    expect(() => normalizeSeed(Infinity)).toThrow(RangeError);
  });
});
