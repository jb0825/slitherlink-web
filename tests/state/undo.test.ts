// 되돌리기 store 흐름 (§3.12): 탭·초기화 되돌리기, 이력 비움 시점, 통계 플래그, 저장
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countsOf } from "@/core/stats";
import { EdgeState, type Difficulty, type Puzzle } from "@/core/types";
import { undoStep } from "@/state/game";
import { STORAGE_KEYS, setStorageBackendForTests } from "@/state/storage";
import * as store from "@/state/store";
import { isUndoShortcut } from "@/ui/game/shortcuts";
import { makePuzzle, nonSolutionEdge, solutionEdges } from "./fixtures";
import { MemoryStorage } from "./memoryStorage";

const T0 = 1_700_000_000_000;
let mem: MemoryStorage;

const provider = vi.fn(async (size: number, difficulty: Difficulty): Promise<Puzzle> => ({
  ...makePuzzle(`new-${size}-${difficulty}`),
  difficulty,
}));

const game = () => store.getSnapshot().game!;
const can = () => store.canUndo(store.getSnapshot());
const counts = () => countsOf(store.getSnapshot().stats, 5, "easy");
const savedEdges = () => JSON.parse(mem.getItem(STORAGE_KEYS.current) ?? "null")?.edges;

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

describe("되돌리기 (§3.12)", () => {
  it("새 퍼즐에서는 되돌릴 것이 없다", () => {
    store.startPuzzle(makePuzzle(), T0);
    expect(can()).toBe(false);
    const snap = store.getSnapshot();
    store.undo(T0);
    expect(store.getSnapshot()).toBe(snap);
  });

  it("탭을 역순으로 한 단계씩 되돌린다(선·X·지우기 모두)", () => {
    store.startPuzzle(makePuzzle(), T0);
    const e = nonSolutionEdge(game().puzzle);
    const [a] = solutionEdges(game().puzzle);
    store.tap(a!, T0); // 선
    store.setMode("cross");
    store.tap(e, T0); // X
    store.tap(a!, T0); // 선 지우기

    store.undo(T0);
    expect(game().edges[a!]).toBe(EdgeState.Line);
    store.undo(T0);
    expect(game().edges[e]).toBe(EdgeState.Empty);
    store.undo(T0);
    expect(game().edges[a!]).toBe(EdgeState.Empty);
    expect(can()).toBe(false);
  });

  it("초기화도 한 단계: 되돌리면 선·X가 돌아오고 경과 시간은 그대로", () => {
    store.startPuzzle(makePuzzle(), T0);
    const [a, b] = solutionEdges(game().puzzle);
    store.tap(a!, T0);
    store.tap(b!, T0);
    store.reset(T0 + 10_000);
    expect(game().edges.every((s) => s === EdgeState.Empty)).toBe(true);

    store.undo(T0 + 15_000);
    expect(game().edges[a!]).toBe(EdgeState.Line);
    expect(game().edges[b!]).toBe(EdgeState.Line);
    expect(store.getElapsedMs(T0 + 15_000)).toBe(5_000);
    store.undo(T0 + 15_000);
    expect(game().edges[b!]).toBe(EdgeState.Empty);
  });

  it("빈 보드 초기화는 기록하지 않는다", () => {
    store.startPuzzle(makePuzzle(), T0);
    store.reset(T0);
    expect(can()).toBe(false);
  });

  it("되돌리기로 선을 모두 지워도 플레이 횟수·플래그는 그대로", () => {
    store.startPuzzle(makePuzzle(), T0);
    store.tap(nonSolutionEdge(game().puzzle), T0);
    expect(counts().played).toBe(1);
    store.undo(T0);
    expect(game().edges.every((s) => s === EdgeState.Empty)).toBe(true);
    expect(game().playCounted).toBe(true);
    expect(counts().played).toBe(1);
    store.tap(nonSolutionEdge(game().puzzle), T0);
    expect(counts().played).toBe(1);
  });

  it("되돌리기는 디바운스 저장 경로를 탄다", () => {
    store.startPuzzle(makePuzzle(), T0);
    const e = nonSolutionEdge(game().puzzle);
    store.tap(e, T0); // 첫 입력은 통계 때문에 즉시 저장
    expect(savedEdges()[e]).toBe("1");
    store.undo(T0);
    expect(savedEdges()[e]).toBe("1");
    vi.advanceTimersByTime(store.EDGE_SAVE_DEBOUNCE_MS);
    expect(savedEdges()[e]).toBe("0");
  });

  it("클리어·정답 확인·다시 풀기·새 퍼즐 뒤에는 이력이 비고 되돌릴 수 없다", () => {
    const p = makePuzzle();
    store.startPuzzle(p, T0);
    for (const e of solutionEdges(p)) store.tap(e, T0);
    expect(game().status).toBe("cleared");
    expect(can()).toBe(false);
    expect(store.getSnapshot().history).toBeNull();

    store.replay(T0);
    store.tap(solutionEdges(p)[0]!, T0);
    expect(can()).toBe(true);
    store.reveal(T0);
    expect(can()).toBe(false);
    expect(store.getSnapshot().history).toBeNull();

    store.replay(T0);
    store.tap(solutionEdges(p)[0]!, T0);
    store.replay(T0); // playing이면 변화 없음 → 이력 유지
    expect(can()).toBe(true);
    store.startPuzzle(makePuzzle("other"), T0);
    expect(can()).toBe(false);
  });

  it("새로고침하면 이력은 비어 있다(메모리에만 보존)", async () => {
    store.startPuzzle(makePuzzle(), T0);
    store.tap(nonSolutionEdge(game().puzzle), T0);
    store.saveCurrentNow();
    store.resetStoreForTests();
    expect(await store.initGame(provider)).toBe("restored");
    expect(game().edges.some((s) => s !== EdgeState.Empty)).toBe(true);
    expect(can()).toBe(false);
  });

  it("undoStep: playing이 아니면 그대로", () => {
    const p = makePuzzle();
    store.startPuzzle(p, T0);
    store.reveal(T0);
    const g = game();
    expect(undoStep(g, [{ edge: 0, from: EdgeState.Line }], T0)).toBe(g);
  });
});

describe("되돌리기 단축키", () => {
  const key = (over: Partial<KeyboardEvent>) =>
    ({
      key: "z",
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      altKey: false,
      isComposing: false,
      ...over,
    }) as KeyboardEvent;

  it("Ctrl+Z·⌘+Z만, Shift·Alt 조합과 Ctrl+Y는 아니다", () => {
    expect(isUndoShortcut(key({ ctrlKey: true }))).toBe(true);
    expect(isUndoShortcut(key({ metaKey: true }))).toBe(true);
    expect(isUndoShortcut(key({ metaKey: true, key: "Z" }))).toBe(true);
    expect(isUndoShortcut(key({}))).toBe(false);
    expect(isUndoShortcut(key({ ctrlKey: true, shiftKey: true, key: "Z" }))).toBe(false);
    expect(isUndoShortcut(key({ ctrlKey: true, altKey: true }))).toBe(false);
    expect(isUndoShortcut(key({ ctrlKey: true, key: "y" }))).toBe(false);
    expect(isUndoShortcut(key({ ctrlKey: true, isComposing: true }))).toBe(false);
  });
});
