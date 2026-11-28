import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generatePuzzle } from "@/core/generator";
import { createPack } from "@/core/pack";
import type { Difficulty, Puzzle } from "@/core/types";
import { STORAGE_KEYS, setStorageBackendForTests } from "@/state/storage";
import { createPuzzleSupply, fetchPack, parseServed, type SupplyDeps } from "@/state/supply";
import { MemoryStorage, ThrowingStorage } from "./memoryStorage";

const easy5 = [1, 2, 3].map((s) => generatePuzzle(5, "easy", s));
const runtimePuzzle = (size: number, difficulty: Difficulty, seed: number): Puzzle => ({
  id: `${size}x${size}-${difficulty}-${seed}`,
  rows: size,
  cols: size,
  difficulty,
  clues: [],
  solution: "",
  seed,
  generatorVersion: 1,
});

let mem: MemoryStorage;

beforeEach(() => {
  mem = new MemoryStorage();
  setStorageBackendForTests(mem);
});

afterEach(() => {
  setStorageBackendForTests(undefined);
  vi.unstubAllGlobals();
});

function deps(overrides: Partial<SupplyDeps> = {}) {
  return {
    loadPack: vi.fn(async (size: number, difficulty: Difficulty): Promise<unknown> =>
      size === 5 && difficulty === "easy" ? createPack(5, "easy", easy5) : null,
    ),
    generate: vi.fn(async (size: number, difficulty: Difficulty, seed: number) =>
      runtimePuzzle(size, difficulty, seed),
    ),
    random: () => 0,
    ...overrides,
  };
}

const served = () => JSON.parse(mem.getItem(STORAGE_KEYS.served) ?? "{}");

describe("문제 공급 (t4-5)", () => {
  it("묶음에서 먼저 꺼내고, 낸 문제는 다시 내지 않으며, 소진되면 런타임 생성", async () => {
    const d = deps();
    const supply = createPuzzleSupply(d);
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      const r = await supply.next(5, "easy");
      expect(r.origin).toBe("pack");
      ids.push(r.puzzle.id);
    }
    expect(new Set(ids).size).toBe(3);
    expect(served()["5-easy"].sort()).toEqual(easy5.map((p) => p.id).sort());
    const r = await supply.next(5, "easy");
    expect(r.origin).toBe("runtime");
    expect(d.generate).toHaveBeenCalledTimes(1);
    expect(d.loadPack).toHaveBeenCalledTimes(1); // 묶음은 캐시
  });

  it("출제 이력은 새로 만든 공급자(새로고침)에서도 유지된다", async () => {
    await createPuzzleSupply(deps()).next(5, "easy");
    const first = served()["5-easy"];
    const r = await createPuzzleSupply(deps()).next(5, "easy");
    expect(first).not.toContain(r.puzzle.id);
  });

  it("random으로 남은 문제 중 하나를 고른다", async () => {
    const r = await createPuzzleSupply(deps({ random: () => 0.99 })).next(5, "easy");
    expect(r.puzzle.id).toBe(easy5[2].id);
  });

  it("묶음이 없는 크기·난이도는 바로 런타임 생성", async () => {
    const d = deps();
    const r = await createPuzzleSupply(d).next(7, "hard");
    expect(r.origin).toBe("runtime");
    expect(d.generate).toHaveBeenCalledWith(7, "hard", expect.any(Number), {});
  });

  it("런타임 시드는 묶음·이력에 있는 시드를 피한다", async () => {
    // random 0 → 시드 0, 묶음의 시드 1·2·3 위치에 맞춘 값은 건너뛴다
    const seeds = [1, 2, 3, 77].map((s) => s / 0x1_0000_0000);
    let i = 0;
    const d = deps({
      loadPack: async () => createPack(5, "easy", easy5),
      random: () => seeds[Math.min(i++, seeds.length - 1)],
    });
    mem.setItem(STORAGE_KEYS.served, JSON.stringify({ "5-easy": easy5.map((p) => p.id) }));
    const r = await createPuzzleSupply(d).next(5, "easy");
    expect(r.origin).toBe("runtime");
    expect(r.puzzle.seed).toBe(77);
  });

  it("묶음 형식이 잘못되면 무시하고 생성", async () => {
    const d = deps({ loadPack: async () => ({ broken: true }) });
    expect((await createPuzzleSupply(d).next(5, "easy")).origin).toBe("runtime");
  });

  it("네트워크 오류는 캐시하지 않고 다음에 다시 시도", async () => {
    const loadPack = vi
      .fn<SupplyDeps["loadPack"]>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(createPack(5, "easy", easy5));
    const supply = createPuzzleSupply(deps({ loadPack }));
    expect((await supply.next(5, "easy")).origin).toBe("runtime");
    expect((await supply.next(5, "easy")).origin).toBe("pack");
    expect(loadPack).toHaveBeenCalledTimes(2);
  });

  it("런타임 생성을 쓰지 않는 크기: 소진되면 이력을 비우고 묶음을 다시 씀", async () => {
    const d = deps({ source: () => ({ pack: true, runtime: false }) });
    const supply = createPuzzleSupply(d);
    for (let i = 0; i < 3; i++) await supply.next(5, "easy");
    const r = await supply.next(5, "easy");
    expect(r.origin).toBe("pack");
    expect(served()["5-easy"]).toEqual([r.puzzle.id]);
    expect(d.generate).not.toHaveBeenCalled();
  });

  it("런타임 생성을 쓰지 않는데 묶음이 없으면 오류", async () => {
    const d = deps({ source: () => ({ pack: true, runtime: false }) });
    await expect(createPuzzleSupply(d).next(7, "easy")).rejects.toThrow("묶음");
    expect(d.generate).not.toHaveBeenCalled();
  });

  it("묶음을 쓰지 않는 크기는 묶음을 읽지 않는다", async () => {
    const d = deps({ source: () => ({ pack: false, runtime: true }) });
    expect((await createPuzzleSupply(d).next(5, "easy")).origin).toBe("runtime");
    expect(d.loadPack).not.toHaveBeenCalled();
  });

  it("취소된 signal → 생성하지 않고 AbortError", async () => {
    const d = deps();
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(createPuzzleSupply(d).next(7, "easy", { signal: ctrl.signal })).rejects.toThrow();
    expect(d.generate).not.toHaveBeenCalled();
  });

  it("signal을 생성기에 넘긴다", async () => {
    const d = deps();
    const ctrl = new AbortController();
    await createPuzzleSupply(d).next(7, "easy", { signal: ctrl.signal });
    expect(d.generate).toHaveBeenCalledWith(7, "easy", expect.any(Number), {
      signal: ctrl.signal,
    });
  });

  it("provide는 퍼즐만 돌려준다", async () => {
    expect(await createPuzzleSupply(deps()).provide(5, "easy")).toEqual(
      expect.objectContaining({ rows: 5, difficulty: "easy" }),
    );
  });

  it("묶음에서 사라진 id는 이력에서 정리", async () => {
    mem.setItem(STORAGE_KEYS.served, JSON.stringify({ "5-easy": ["old-id"], "7-hard": ["x"] }));
    await createPuzzleSupply(deps()).next(5, "easy");
    const h = served();
    expect(h["5-easy"]).toHaveLength(1);
    expect(h["5-easy"]).not.toContain("old-id");
    expect(h["7-hard"]).toEqual(["x"]);
  });

  it("저장소를 쓸 수 없어도 공급은 동작", async () => {
    setStorageBackendForTests(new ThrowingStorage());
    expect((await createPuzzleSupply(deps()).next(5, "easy")).origin).toBe("pack");
  });

  it("손상된 이력은 버린다", () => {
    expect(parseServed(null)).toBeNull();
    expect(parseServed([])).toBeNull();
    expect(parseServed({ a: "x" })).toBeNull();
    expect(parseServed({ a: [1] })).toBeNull();
    expect(parseServed({ a: ["x"] })).toEqual({ a: ["x"] });
  });
});

describe("fetchPack", () => {
  it("200 → JSON, 404 → null, 그 밖 → 예외", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ a: 1 }) });
    await expect(fetchPack(5, "easy")).resolves.toEqual({ a: 1 });
    expect(fetchMock).toHaveBeenCalledWith("/packs/5-easy.json");
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 });
    await expect(fetchPack(5, "easy")).resolves.toBeNull();
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    await expect(fetchPack(5, "easy")).rejects.toThrow("500");
  });
});
