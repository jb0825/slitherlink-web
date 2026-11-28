// §12.2 표의 각 상황을 store 수준(실제 입력·저장·복원 흐름)으로 확인한다.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countsOf } from "@/core/stats";
import type { Difficulty, Puzzle } from "@/core/types";
import { STORAGE_KEYS, setStorageBackendForTests } from "@/state/storage";
import * as store from "@/state/store";
import { makePuzzle, nonSolutionEdge, solutionEdges } from "./fixtures";
import { MemoryStorage, ThrowingStorage } from "./memoryStorage";

const T0 = 1_700_000_000_000;
let mem: MemoryStorage;

const provider = vi.fn(async (size: number, difficulty: Difficulty): Promise<Puzzle> => ({
  ...makePuzzle(`new-${size}-${difficulty}-${provider.mock.calls.length}`),
  difficulty,
}));

const counts = () => countsOf(store.getSnapshot().stats, 5, "easy");
const savedStats = () => JSON.parse(mem.getItem(STORAGE_KEYS.stats) ?? "null");

/** 새로고침 흉내: 대기 중 저장을 기록하고 store를 비운 뒤 저장소에서 다시 시작한다 */
async function reload() {
  store.saveCurrentNow();
  store.resetStoreForTests();
  await store.initGame(provider);
}

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  mem = new MemoryStorage();
  setStorageBackendForTests(mem);
  provider.mockClear();
});

afterEach(() => {
  store.resetStoreForTests();
  setStorageBackendForTests(undefined);
  vi.useRealTimers();
});

describe("통계 집계 흐름 (§12.2)", () => {
  it("아무것도 그리지 않고 새로고침·새 게임 → 변화 없음", async () => {
    await store.initGame(provider);
    await reload();
    store.startPuzzle(await provider(5, "easy"));
    store.updateSettings({ size: 7, difficulty: "hard" });
    store.startPuzzle(await provider(7, "hard"));
    expect(store.getSnapshot().stats).toEqual({ bySize: {} });
    expect(mem.getItem(STORAGE_KEYS.stats)).toBeNull();
  });

  it("첫 입력 → 플레이 +1, 같은 퍼즐의 이후 입력·새로고침은 다시 세지 않음", async () => {
    await store.initGame(provider);
    const p = store.getSnapshot().game!.puzzle;
    store.setMode("cross");
    store.tap(nonSolutionEdge(p));
    expect(counts()).toEqual({ played: 1, cleared: 0 });
    expect(store.getSnapshot().game!.playCounted).toBe(true);
    store.tap(0);
    store.tap(0);
    await reload();
    expect(store.getSnapshot().game!.playCounted).toBe(true);
    store.tap(1);
    expect(counts()).toEqual({ played: 1, cleared: 0 });
    expect(savedStats()).toEqual({ bySize: { "5": { easy: { played: 1, cleared: 0 } } } });
  });

  it("선을 모두 지우거나 초기화해도 줄지 않고, 다시 그려도 늘지 않음", () => {
    store.startPuzzle(makePuzzle());
    store.tap(0);
    store.tap(0); // 지움
    expect(counts().played).toBe(1);
    store.tap(0);
    store.reset();
    expect(store.getSnapshot().game!.playCounted).toBe(true);
    store.tap(0);
    expect(counts()).toEqual({ played: 1, cleared: 0 });
  });

  it("미완성 상태로 새 게임 → 새 퍼즐에서 다시 그리면 그 퍼즐을 +1", () => {
    store.startPuzzle(makePuzzle("a"));
    store.tap(0);
    store.startPuzzle(makePuzzle("b"));
    expect(counts().played).toBe(1);
    store.tap(0);
    expect(counts().played).toBe(2);
  });

  it("완전히 클리어 → 클리어 +1 한 번, 새로고침 후에도 그대로", async () => {
    await store.initGame(provider);
    const p = store.getSnapshot().game!.puzzle;
    for (const e of solutionEdges(p)) store.tap(e);
    expect(store.getSnapshot().game!.status).toBe("cleared");
    expect(store.getSnapshot().game!.clearCounted).toBe(true);
    expect(counts()).toEqual({ played: 1, cleared: 1 });
    expect(savedStats()).toEqual({ bySize: { "5": { easy: { played: 1, cleared: 1 } } } });
    await reload();
    expect(store.getSnapshot().game!.status).toBe("cleared");
    store.tap(0); // 잠김
    expect(counts()).toEqual({ played: 1, cleared: 1 });
  });

  it("그린 뒤 정답 확인 → 플레이만 셈, 클리어는 세지 않음", () => {
    store.startPuzzle(makePuzzle());
    store.tap(0);
    store.reveal();
    expect(store.getSnapshot().game!.status).toBe("revealed");
    expect(counts()).toEqual({ played: 1, cleared: 0 });
  });

  it("아무것도 그리지 않고 정답 확인 → 플레이로 세지 않음", async () => {
    store.startPuzzle(makePuzzle());
    store.reveal();
    expect(counts()).toEqual({ played: 0, cleared: 0 });
    await reload();
    expect(store.getSnapshot().game!.status).toBe("revealed");
    expect(counts()).toEqual({ played: 0, cleared: 0 });
  });

  it("클리어 → 다시 풀기 → 첫 입력 +1 → 클리어 +1, 새로고침 후 중복 집계 없음 (§3.11)", async () => {
    await store.initGame(provider);
    const p = store.getSnapshot().game!.puzzle;
    for (const e of solutionEdges(p)) store.tap(e);
    expect(counts()).toEqual({ played: 1, cleared: 1 });

    store.setMode("cross");
    store.replay();
    const g = store.getSnapshot().game!;
    expect(g.status).toBe("playing");
    expect(g.puzzle.id).toBe(p.id);
    expect(g).toMatchObject({ playCounted: false, clearCounted: false });
    expect(store.getSnapshot().settings.mode).toBe("cross"); // 입력 모드 유지
    expect(counts()).toEqual({ played: 1, cleared: 1 }); // 다시 풀기만으로는 세지 않음

    // 즉시 저장되어 새로고침하면 playing으로 복원
    await reload();
    expect(store.getSnapshot().game!.status).toBe("playing");
    expect(store.getSnapshot().game!.puzzle.id).toBe(p.id);
    expect(counts()).toEqual({ played: 1, cleared: 1 });

    store.setMode("line");
    store.tap(solutionEdges(p)[0]!);
    expect(counts()).toEqual({ played: 2, cleared: 1 });
    for (const e of solutionEdges(p).slice(1)) store.tap(e);
    expect(store.getSnapshot().game!.status).toBe("cleared");
    expect(counts()).toEqual({ played: 2, cleared: 2 });
    await reload();
    expect(counts()).toEqual({ played: 2, cleared: 2 });
    expect(savedStats()).toEqual({ bySize: { "5": { easy: { played: 2, cleared: 2 } } } });
  });

  it("정답 확인 → 다시 풀기 → 클리어도 센다", async () => {
    store.startPuzzle(makePuzzle());
    store.tap(0);
    store.reveal();
    await reload();
    expect(store.getSnapshot().game!.status).toBe("revealed");
    store.replay();
    const p = store.getSnapshot().game!.puzzle;
    for (const e of solutionEdges(p)) store.tap(e);
    expect(store.getSnapshot().game!.status).toBe("cleared");
    expect(counts()).toEqual({ played: 2, cleared: 1 });
  });

  it("진행 중에는 다시 풀기가 아무 일도 하지 않음", () => {
    store.startPuzzle(makePuzzle());
    store.tap(0);
    const g = store.getSnapshot().game;
    store.replay();
    expect(store.getSnapshot().game).toBe(g);
  });

  it("저장된 통계를 시작할 때 읽어 이어서 센다. 손상된 통계는 버리고 0부터", async () => {
    mem.setItem(
      STORAGE_KEYS.stats,
      JSON.stringify({ bySize: { "5": { easy: { played: 3, cleared: 2 } } } }),
    );
    await store.initGame(provider);
    store.tap(0);
    expect(counts()).toEqual({ played: 4, cleared: 2 });

    store.resetStoreForTests();
    mem.setItem(STORAGE_KEYS.stats, "{oops");
    await store.initGame(provider);
    expect(store.getSnapshot().stats).toEqual({ bySize: {} });
    expect(mem.getItem(STORAGE_KEYS.stats)).toBeNull();
  });

  it("저장소를 쓸 수 없어도 화면의 통계는 센다", async () => {
    setStorageBackendForTests(new ThrowingStorage());
    await store.initGame(provider);
    store.tap(0);
    expect(counts().played).toBe(1);
  });
});
