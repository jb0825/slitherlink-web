import { afterEach, describe, expect, it, vi } from "vitest";
import { EdgeState } from "@/core/types";
import * as store from "@/state/store";
import { makePuzzle, nonSolutionEdge, solutionEdges } from "./fixtures";

const T0 = 1_000_000;

afterEach(() => store.resetStoreForTests());

describe("store 기본 동작", () => {
  it("초기 스냅샷: 퍼즐 없음, 기본 설정. 서버 스냅샷은 항상 같은 객체", () => {
    expect(store.getSnapshot().game).toBeNull();
    expect(store.getServerSnapshot()).toBe(store.getServerSnapshot());
    expect(store.getElapsedMs(T0)).toBe(0);
    store.tap(0, T0); // 퍼즐 없음 → 무시
    expect(store.getSnapshot().game).toBeNull();
  });

  it("변경 시에만 구독자에게 알리고 스냅샷이 바뀐다", () => {
    const listener = vi.fn();
    const unsub = store.subscribe(listener);
    store.startPuzzle(makePuzzle(), T0);
    expect(listener).toHaveBeenCalledTimes(1);
    const snap = store.getSnapshot();
    store.pauseTimer(T0);
    store.pauseTimer(T0); // 이미 멈춤 → 알림 없음
    expect(listener).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot()).not.toBe(snap);
    unsub();
    store.resumeTimer(T0);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("현재 입력 모드로 탭한다", () => {
    store.startPuzzle(makePuzzle(), T0);
    const e = nonSolutionEdge(store.getSnapshot().game!.puzzle);
    store.setMode("cross");
    expect(store.getSnapshot().settings.mode).toBe("cross");
    store.tap(e, T0);
    expect(store.getSnapshot().game!.edges[e]).toBe(EdgeState.Cross);
    store.setMode("line");
    store.tap(e, T0);
    store.tap(e, T0);
    expect(store.getSnapshot().game!.edges[e]).toBe(EdgeState.Line);
  });

  it("같은 설정으로 바꾸면 알림 없음", () => {
    const listener = vi.fn();
    store.subscribe(listener);
    store.updateSettings({ size: 5 });
    expect(listener).not.toHaveBeenCalled();
    store.updateSettings({ size: 7, difficulty: "hard" });
    expect(store.getSnapshot().settings).toEqual({ size: 7, difficulty: "hard", mode: "line" });
  });

  it("클리어 후에는 입력·초기화·정답 확인이 잠긴다", () => {
    const p = makePuzzle();
    store.startPuzzle(p, T0);
    for (const e of solutionEdges(p)) store.tap(e, T0 + 2000);
    const snap = store.getSnapshot();
    expect(snap.game!.status).toBe("cleared");
    expect(store.getElapsedMs(T0 + 9000)).toBe(2000);
    store.tap(0, T0);
    store.reset(T0);
    store.reveal(T0);
    expect(store.getSnapshot()).toBe(snap);
  });

  it("정답 확인과 초기화", () => {
    store.startPuzzle(makePuzzle(), T0);
    store.tap(0, T0);
    store.reset(T0 + 1000);
    expect(store.getSnapshot().game!.edges.every((s) => s === 0)).toBe(true);
    expect(store.getElapsedMs(T0 + 1500)).toBe(500);
    store.reveal(T0 + 2000);
    expect(store.getSnapshot().game!.status).toBe("revealed");
  });
});
