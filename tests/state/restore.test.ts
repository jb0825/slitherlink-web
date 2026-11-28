import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Difficulty, Puzzle } from "@/core/types";
import { createGame, revealSolution, serializeGame, tapEdge } from "@/state/game";
import { STORAGE_KEYS, setStorageBackendForTests } from "@/state/storage";
import * as store from "@/state/store";
import { makePuzzle, nonSolutionEdge, solutionEdges } from "./fixtures";
import { MemoryStorage, ThrowingStorage } from "./memoryStorage";

const T0 = 1_700_000_000_000;
let mem: MemoryStorage;

const provider = () =>
  vi.fn(async (size: number, difficulty: Difficulty): Promise<Puzzle> => ({
    ...makePuzzle(`new-${size}-${difficulty}`),
    difficulty,
  }));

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

describe("저장 → 복원 왕복 (§11.4)", () => {
  it("playing: 보드·경과 시간 복원 후 타이머 재개, 새 퍼즐 요청 없음", async () => {
    // 첫 세션: 입력 몇 개 + 7초 경과 후 탭 숨김 저장
    store.startPuzzle(makePuzzle("session-1"));
    store.setMode("cross");
    const x = nonSolutionEdge(makePuzzle());
    store.tap(x);
    store.setMode("line");
    store.tap(0);
    vi.advanceTimersByTime(7000);
    store.saveCurrentNow();
    const edgesBefore = [...store.getSnapshot().game!.edges];

    // 브라우저를 닫았다 다시 엶 (저장소만 남고 메모리 상태는 사라짐), 한참 뒤
    store.resetStoreForTests();
    vi.advanceTimersByTime(60 * 60 * 1000);
    const provide = provider();
    await expect(store.initGame(provide)).resolves.toBe("restored");
    expect(provide).not.toHaveBeenCalled();

    const { game, settings } = store.getSnapshot();
    expect(game!.puzzle.id).toBe("session-1");
    expect([...game!.edges]).toEqual(edgesBefore);
    expect(game!.status).toBe("playing");
    expect(settings.mode).toBe("line");
    expect(store.getElapsedMs()).toBe(7000); // 닫혀 있던 시간은 세지 않는다
    vi.advanceTimersByTime(2000);
    expect(store.getElapsedMs()).toBe(9000); // 타이머 재개
  });

  it("cleared: 종료 상태 그대로, 타이머 정지, 입력 잠금", async () => {
    const p = makePuzzle("done");
    store.startPuzzle(p);
    vi.advanceTimersByTime(3000);
    for (const e of solutionEdges(p)) store.tap(e);
    store.resetStoreForTests();

    await store.initGame(provider());
    const snap = store.getSnapshot();
    expect(snap.game!.status).toBe("cleared");
    vi.advanceTimersByTime(5000);
    expect(store.getElapsedMs()).toBe(3000);
    store.tap(0);
    expect(store.getSnapshot()).toBe(snap);
  });

  it("revealed: 새로고침해도 다시 풀 수 없다", async () => {
    store.startPuzzle(makePuzzle("given-up"));
    store.reveal();
    store.resetStoreForTests();

    await store.initGame(provider());
    const snap = store.getSnapshot();
    expect(snap.game!.status).toBe("revealed");
    store.tap(0);
    store.reset();
    expect(store.getSnapshot()).toBe(snap);
  });

  it("playCounted·clearCounted 플래그 유지", async () => {
    const g = { ...createGame(makePuzzle(), T0), playCounted: true };
    mem.setItem(STORAGE_KEYS.current, JSON.stringify(serializeGame(g, T0)));
    await store.initGame(provider());
    expect(store.getSnapshot().game!.playCounted).toBe(true);
    expect(store.getSnapshot().game!.clearCounted).toBe(false);
  });
});

describe("데이터 없음·손상 → 마지막 설정으로 새 게임", () => {
  it("아무 데이터도 없으면 기본 설정으로 새 게임를 받아 즉시 저장", async () => {
    const provide = provider();
    await expect(store.initGame(provide)).resolves.toBe("new");
    expect(provide).toHaveBeenCalledWith(5, "easy");
    expect(store.getSnapshot().game!.status).toBe("playing");
    expect(JSON.parse(mem.getItem(STORAGE_KEYS.current)!).puzzle.id).toBe("new-5-easy");
  });

  it("퍼즐 손상이면 지우고 저장된 마지막 설정으로 새 게임", async () => {
    mem.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({ size: 7, difficulty: "hard", mode: "cross" }),
    );
    mem.setItem(STORAGE_KEYS.current, '{"puzzle": 1');
    const provide = provider();
    await expect(store.initGame(provide)).resolves.toBe("new");
    expect(provide).toHaveBeenCalledWith(7, "hard");
    expect(store.getSnapshot().settings).toEqual({ size: 7, difficulty: "hard", mode: "cross" });
    expect(store.getSnapshot().game!.puzzle.id).toBe("new-7-hard");
  });

  it("풀리지 않은 보드를 cleared로 주장하는 데이터는 손상", async () => {
    const g = tapEdge(createGame(makePuzzle(), T0), 0, "line", T0);
    mem.setItem(
      STORAGE_KEYS.current,
      JSON.stringify({ ...serializeGame(g, T0), status: "cleared" }),
    );
    await expect(store.initGame(provider())).resolves.toBe("new");
  });

  it("설정 손상이면 기본 설정", async () => {
    mem.setItem(STORAGE_KEYS.settings, "[]");
    const provide = provider();
    await store.initGame(provide);
    expect(provide).toHaveBeenCalledWith(5, "easy");
  });

  it("다른 스키마 버전 데이터는 읽지 않고 지운다", async () => {
    const old = serializeGame(revealSolution(createGame(makePuzzle("old"), T0), T0), T0);
    mem.setItem("slitherlink:v0:current", JSON.stringify(old));
    await expect(store.initGame(provider())).resolves.toBe("new");
    expect(mem.getItem("slitherlink:v0:current")).toBeNull();
  });
});

describe("initGame 호출 규칙", () => {
  it("여러 번 불러도 한 번만 실행", async () => {
    const provide = provider();
    const [a, b] = await Promise.all([store.initGame(provide), store.initGame(provide)]);
    expect(a).toBe("new");
    expect(b).toBe("new");
    expect(provide).toHaveBeenCalledTimes(1);
  });

  it("공급 실패 시 예외를 전달하고 다시 시도할 수 있다", async () => {
    const failing = vi.fn(async () => {
      throw new Error("worker failed");
    });
    await expect(store.initGame(failing)).rejects.toThrow("worker failed");
    expect(store.getSnapshot().game).toBeNull();
    await expect(store.initGame(provider())).resolves.toBe("new");
  });
});

describe("저장소를 쓸 수 없는 환경 (시크릿 모드 등)", () => {
  it("예외 없이 새 게임로 시작하고 게임이 동작한다", async () => {
    setStorageBackendForTests(new ThrowingStorage());
    await expect(store.initGame(provider())).resolves.toBe("new");
    const p = store.getSnapshot().game!.puzzle;
    store.updateSettings({ mode: "cross" });
    store.setMode("line");
    for (const e of solutionEdges(p)) store.tap(e);
    vi.advanceTimersByTime(1000);
    expect(store.getSnapshot().game!.status).toBe("cleared");
    const env = {
      window: new EventTarget(),
      document: Object.assign(new EventTarget(), { visibilityState: "hidden" as const }),
    };
    const stop = store.startAutoSave(env);
    env.document.dispatchEvent(new Event("visibilitychange"));
    env.window.dispatchEvent(new Event("pagehide"));
    stop();
  });

  it("서버 환경(window 없음, 백엔드 없음)에서도 동작", async () => {
    setStorageBackendForTests(undefined);
    await expect(store.initGame(provider())).resolves.toBe("new");
    store.tap(0);
    vi.advanceTimersByTime(1000);
    expect(store.getSnapshot().game!.edges[0]).toBe(1);
  });
});
