import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSavedGame } from "@/state/game";
import { STORAGE_KEYS, setStorageBackendForTests } from "@/state/storage";
import * as store from "@/state/store";
import { makePuzzle, nonSolutionEdge, solutionEdges } from "./fixtures";
import { MemoryStorage } from "./memoryStorage";

const T0 = 1_700_000_000_000;
let mem: MemoryStorage;

function savedGame() {
  const raw = mem.getItem(STORAGE_KEYS.current);
  return raw == null ? null : parseSavedGame(JSON.parse(raw));
}

function fakeEnv() {
  const doc = Object.assign(new EventTarget(), {
    visibilityState: "visible" as DocumentVisibilityState,
  });
  return { window: new EventTarget(), document: doc };
}

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  mem = new MemoryStorage();
  setStorageBackendForTests(mem);
});

afterEach(() => {
  store.resetStoreForTests();
  setStorageBackendForTests(undefined);
  vi.useRealTimers();
});

describe("저장 시점 (§11.3)", () => {
  it("새 퍼즐은 즉시 저장", () => {
    store.startPuzzle(makePuzzle());
    expect(savedGame()?.puzzle.id).toBe("5x5-easy-test");
  });

  it("변 상태 변경은 300ms 디바운스 — 연속 입력은 마지막에 한 번", () => {
    store.startPuzzle(makePuzzle());
    store.tap(3); // 첫 입력은 통계(§12.2)와 함께 즉시 저장된다
    const spy = vi.spyOn(mem, "setItem");
    store.tap(0);
    vi.advanceTimersByTime(200);
    store.tap(1);
    vi.advanceTimersByTime(299);
    expect(spy).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(spy).toHaveBeenCalledTimes(1);
    const g = savedGame()!;
    expect(g.edges[0]).toBe(1);
    expect(g.edges[1]).toBe(1);
  });

  it("첫 입력: 플래그를 담은 현재 퍼즐과 통계를 같은 시점에 즉시 저장 (§12.2)", () => {
    store.startPuzzle(makePuzzle());
    const spy = vi.spyOn(mem, "setItem");
    store.tap(0);
    expect(spy.mock.calls.map((c) => c[0])).toEqual([STORAGE_KEYS.current, STORAGE_KEYS.stats]);
    expect(savedGame()?.playCounted).toBe(true);
    expect(JSON.parse(mem.getItem(STORAGE_KEYS.stats)!)).toEqual({
      bySize: { "5": { easy: { played: 1, cleared: 0 } } },
    });
  });

  it("클리어 직후 즉시 저장", () => {
    const p = makePuzzle();
    store.startPuzzle(p);
    for (const e of solutionEdges(p)) store.tap(e);
    expect(savedGame()?.status).toBe("cleared");
  });

  it("정답 확인·초기화 직후 즉시 저장 (대기 중인 디바운스 저장은 취소)", () => {
    store.startPuzzle(makePuzzle());
    store.tap(nonSolutionEdge(makePuzzle()));
    store.reset();
    expect(savedGame()!.edges.every((s) => s === 0)).toBe(true);
    const spy = vi.spyOn(mem, "setItem");
    vi.advanceTimersByTime(1000);
    expect(spy).not.toHaveBeenCalled();
    store.reveal();
    expect(savedGame()?.status).toBe("revealed");
  });

  it("타이머 일시정지 시 경과 시간 즉시 저장", () => {
    store.startPuzzle(makePuzzle());
    vi.advanceTimersByTime(1234);
    store.pauseTimer();
    expect(savedGame()?.elapsedMs).toBe(1234);
  });

  it("설정 변경은 즉시 저장", () => {
    store.updateSettings({ size: 10, mode: "cross" });
    expect(JSON.parse(mem.getItem(STORAGE_KEYS.settings)!)).toEqual({
      size: 10,
      difficulty: "easy",
      mode: "cross",
    });
  });

  it("변화 없는 동작은 저장하지 않는다", () => {
    store.startPuzzle(makePuzzle());
    store.pauseTimer();
    const spy = vi.spyOn(mem, "setItem");
    store.pauseTimer();
    store.resumeTimer();
    store.resumeTimer();
    store.tap(-1);
    vi.advanceTimersByTime(1000);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("startAutoSave", () => {
  it("타이머가 도는 동안 주기적으로 경과 시간 저장", () => {
    const env = fakeEnv();
    store.startPuzzle(makePuzzle());
    const stop = store.startAutoSave(env);
    vi.advanceTimersByTime(store.ELAPSED_SAVE_INTERVAL_MS);
    expect(savedGame()?.elapsedMs).toBe(store.ELAPSED_SAVE_INTERVAL_MS);
    store.pauseTimer();
    const spy = vi.spyOn(mem, "setItem");
    vi.advanceTimersByTime(store.ELAPSED_SAVE_INTERVAL_MS * 3);
    expect(spy).not.toHaveBeenCalled(); // 멈춘 타이머는 저장할 것이 없음
    stop();
  });

  it("탭 숨김·pagehide 때 즉시 저장, 보이게 될 때는 저장 안 함", () => {
    const env = fakeEnv();
    store.startPuzzle(makePuzzle());
    const stop = store.startAutoSave(env);
    vi.advanceTimersByTime(1500);
    env.document.dispatchEvent(new Event("visibilitychange"));
    expect(savedGame()?.elapsedMs).toBe(0); // visible → 저장 없음
    env.document.visibilityState = "hidden";
    env.document.dispatchEvent(new Event("visibilitychange"));
    expect(savedGame()?.elapsedMs).toBe(1500);
    vi.advanceTimersByTime(500);
    env.window.dispatchEvent(new Event("pagehide"));
    expect(savedGame()?.elapsedMs).toBe(2000);
    stop();
  });

  it("멈추면 리스너를 떼고, 대기 중인 디바운스 저장을 바로 기록", () => {
    const env = fakeEnv();
    store.startPuzzle(makePuzzle());
    const stop = store.startAutoSave(env);
    store.tap(0);
    stop();
    expect(savedGame()!.edges[0]).toBe(1);
    const spy = vi.spyOn(mem, "setItem");
    env.window.dispatchEvent(new Event("pagehide"));
    vi.advanceTimersByTime(store.ELAPSED_SAVE_INTERVAL_MS * 2);
    expect(spy).not.toHaveBeenCalled();
  });

  it("env를 주지 않으면 전역 window·document를 쓴다", () => {
    const env = fakeEnv();
    const g = globalThis as Record<string, unknown>;
    g.window = env.window;
    g.document = env.document;
    try {
      store.startPuzzle(makePuzzle());
      const stop = store.startAutoSave();
      vi.advanceTimersByTime(700);
      env.window.dispatchEvent(new Event("pagehide"));
      expect(savedGame()?.elapsedMs).toBe(700);
      stop();
    } finally {
      delete g.window;
      delete g.document;
    }
  });
});
