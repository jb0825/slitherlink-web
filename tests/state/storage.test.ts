import { afterEach, describe, expect, it } from "vitest";
import {
  STORAGE_KEYS,
  purgeOtherVersions,
  readJSON,
  readRaw,
  removeKey,
  setStorageBackendForTests,
  writeJSON,
  writeRaw,
} from "@/state/storage";
import { MemoryStorage, ThrowingStorage } from "./memoryStorage";

afterEach(() => setStorageBackendForTests(undefined));

const isNumber = (v: unknown) => (typeof v === "number" ? v : null);

describe("storage 키", () => {
  it("§11.2 키 이름과 스키마 버전 v1", () => {
    expect(STORAGE_KEYS).toEqual({
      current: "slitherlink:v1:current",
      settings: "slitherlink:v1:settings",
      theme: "slitherlink:v1:theme",
      stats: "slitherlink:v1:stats",
      served: "slitherlink:v1:served",
    });
  });
});

describe("정상 저장소", () => {
  it("원시 문자열·JSON 왕복과 삭제", () => {
    const mem = new MemoryStorage();
    setStorageBackendForTests(mem);
    expect(readRaw(STORAGE_KEYS.theme)).toBeNull();
    expect(writeRaw(STORAGE_KEYS.theme, '"dark"')).toBe(true);
    expect(readRaw(STORAGE_KEYS.theme)).toBe('"dark"');
    expect(writeJSON(STORAGE_KEYS.stats, 42)).toBe(true);
    expect(readJSON(STORAGE_KEYS.stats, isNumber)).toBe(42);
    removeKey(STORAGE_KEYS.stats);
    expect(readJSON(STORAGE_KEYS.stats, isNumber)).toBeNull();
  });

  it("JSON 문법 오류·형식 불일치는 null이고 손상 데이터를 지운다", () => {
    const mem = new MemoryStorage();
    setStorageBackendForTests(mem);
    mem.setItem(STORAGE_KEYS.stats, "{broken");
    expect(readJSON(STORAGE_KEYS.stats, isNumber)).toBeNull();
    expect(mem.getItem(STORAGE_KEYS.stats)).toBeNull();
    mem.setItem(STORAGE_KEYS.stats, '"text"');
    expect(readJSON(STORAGE_KEYS.stats, isNumber)).toBeNull();
    expect(mem.getItem(STORAGE_KEYS.stats)).toBeNull();
  });

  it("parse가 예외를 던져도 손상으로 처리", () => {
    const mem = new MemoryStorage();
    setStorageBackendForTests(mem);
    mem.setItem(STORAGE_KEYS.stats, "1");
    const value = readJSON(STORAGE_KEYS.stats, () => {
      throw new Error("bad");
    });
    expect(value).toBeNull();
    expect(mem.getItem(STORAGE_KEYS.stats)).toBeNull();
  });

  it("직렬화할 수 없는 값은 쓰지 않는다", () => {
    setStorageBackendForTests(new MemoryStorage());
    expect(writeJSON(STORAGE_KEYS.stats, BigInt(1))).toBe(false);
  });

  it("다른 스키마 버전 키만 지운다", () => {
    const mem = new MemoryStorage();
    setStorageBackendForTests(mem);
    mem.setItem("slitherlink:v0:current", "{}");
    mem.setItem("slitherlink:v2:settings", "{}");
    mem.setItem("slitherlink:legacy", "1");
    mem.setItem(STORAGE_KEYS.current, "{}");
    mem.setItem("other-app:v0", "x");
    purgeOtherVersions();
    expect([...mem.data.keys()].sort()).toEqual([STORAGE_KEYS.current, "other-app:v0"].sort());
  });
});

describe("저장소를 쓸 수 없는 환경", () => {
  it("서버 렌더(window 없음)에서는 접근하지 않고 null/false", () => {
    expect(typeof window).toBe("undefined");
    expect(readRaw(STORAGE_KEYS.theme)).toBeNull();
    expect(writeRaw(STORAGE_KEYS.theme, "x")).toBe(false);
    expect(readJSON(STORAGE_KEYS.stats, isNumber)).toBeNull();
    expect(() => removeKey(STORAGE_KEYS.stats)).not.toThrow();
    expect(() => purgeOtherVersions()).not.toThrow();
  });

  it("모든 접근이 예외를 던져도 조용히 실패", () => {
    setStorageBackendForTests(new ThrowingStorage());
    expect(readRaw(STORAGE_KEYS.theme)).toBeNull();
    expect(writeRaw(STORAGE_KEYS.theme, "x")).toBe(false);
    expect(writeJSON(STORAGE_KEYS.stats, 1)).toBe(false);
    expect(readJSON(STORAGE_KEYS.stats, isNumber)).toBeNull();
    expect(() => removeKey(STORAGE_KEYS.stats)).not.toThrow();
    expect(() => purgeOtherVersions()).not.toThrow();
  });

  it("window.localStorage 속성 접근 자체가 예외여도 null", () => {
    const g = globalThis as Record<string, unknown>;
    Object.defineProperty(g, "window", {
      configurable: true,
      value: {
        get localStorage() {
          throw new Error("SecurityError");
        },
      },
    });
    try {
      expect(readRaw(STORAGE_KEYS.theme)).toBeNull();
      expect(writeRaw(STORAGE_KEYS.theme, "x")).toBe(false);
    } finally {
      delete g.window;
    }
  });

  it("window.localStorage가 있으면 실제로 사용", () => {
    const mem = new MemoryStorage();
    const g = globalThis as Record<string, unknown>;
    g.window = { localStorage: mem };
    try {
      writeRaw(STORAGE_KEYS.theme, '"light"');
      expect(mem.getItem(STORAGE_KEYS.theme)).toBe('"light"');
    } finally {
      delete g.window;
    }
  });
});
