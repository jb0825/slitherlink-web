import { describe, expect, it, vi } from "vitest";
import type { Difficulty, Puzzle } from "@/core/types";
import { createPuzzleRequester, type RequestState } from "@/ui/game/puzzleRequest";
import { CONFIRM_COPY } from "@/ui/game/confirmCopy";
import { makePuzzle } from "../../state/fixtures";

/** 바깥에서 끝낼 수 있는 provide. abort 신호가 오면 AbortError로 거부한다(Worker terminate와 같은 동작) */
function controllableProvider() {
  const calls: {
    size: number;
    difficulty: Difficulty;
    signal: AbortSignal;
    resolve: (p: Puzzle) => void;
    reject: (e: unknown) => void;
  }[] = [];
  const provide = (size: number, difficulty: Difficulty, { signal }: { signal: AbortSignal }) =>
    new Promise<Puzzle>((resolve, reject) => {
      signal.addEventListener("abort", () =>
        reject(new DOMException("생성이 취소되었습니다", "AbortError")),
      );
      calls.push({ size, difficulty, signal, resolve, reject });
    });
  return { provide, calls };
}

function setup() {
  const { provide, calls } = controllableProvider();
  const states: RequestState[] = [];
  const onPuzzle = vi.fn();
  const r = createPuzzleRequester({ provide, onPuzzle, onChange: (s) => states.push(s) });
  return { r, calls, states, onPuzzle };
}

describe("새 문제 요청 (§5.4, t8-2)", () => {
  it("요청 → loading → 도착하면 onPuzzle 후 idle", async () => {
    const { r, calls, onPuzzle } = setup();
    const done = r.request(7, "hard");
    expect(r.getState()).toMatchObject({ kind: "loading", size: 7, difficulty: "hard" });
    const p = makePuzzle();
    calls[0].resolve(p);
    await done;
    expect(onPuzzle).toHaveBeenCalledWith(p, 7, "hard");
    expect(r.getState()).toEqual({ kind: "idle" });
  });

  it("취소하면 abort 신호를 보내고 idle, 퍼즐은 바꾸지 않는다", async () => {
    const { r, calls, onPuzzle, states } = setup();
    const done = r.request(10, "hard");
    r.cancel();
    expect(calls[0].signal.aborted).toBe(true);
    await done;
    expect(onPuzzle).not.toHaveBeenCalled();
    expect(r.getState()).toEqual({ kind: "idle" });
    expect(states.filter((s) => s.kind === "error")).toEqual([]);
  });

  it("취소 뒤 늦게 도착한 결과는 버린다", async () => {
    const { r, calls, onPuzzle } = setup();
    const done = r.request(5, "easy");
    const c = calls[0];
    r.cancel();
    c.resolve(makePuzzle()); // 이미 거부된 promise라 무시되지만, 결과가 와도 쓰지 않아야 한다
    await done;
    expect(onPuzzle).not.toHaveBeenCalled();
  });

  it("새 요청은 이전 요청을 취소하고 이전 결과를 쓰지 않는다", async () => {
    const { r, calls, onPuzzle } = setup();
    const first = r.request(5, "easy");
    const second = r.request(7, "easy");
    expect(calls[0].signal.aborted).toBe(true);
    const p = makePuzzle("second");
    calls[1].resolve(p);
    await Promise.all([first, second]);
    expect(onPuzzle).toHaveBeenCalledTimes(1);
    expect(onPuzzle).toHaveBeenCalledWith(p, 7, "easy");
    expect(r.getState()).toEqual({ kind: "idle" });
  });

  it("요청마다 loading id가 달라 로딩 표시를 새로 시작한다", () => {
    const { r } = setup();
    void r.request(5, "easy");
    const a = r.getState();
    void r.request(5, "easy");
    const b = r.getState();
    expect(a.kind === "loading" && b.kind === "loading" && a.id !== b.id).toBe(true);
    r.cancel();
  });

  it("abort가 아닌 실패는 error", async () => {
    const { r, calls, onPuzzle } = setup();
    const done = r.request(5, "easy");
    calls[0].reject(new Error("네트워크 오류"));
    await done;
    expect(onPuzzle).not.toHaveBeenCalled();
    expect(r.getState()).toEqual({ kind: "error", message: "네트워크 오류" });
  });

  it("진행 중인 요청이 없으면 취소는 아무 일도 하지 않는다", () => {
    const { r, states } = setup();
    r.cancel();
    expect(states).toEqual([]);
  });
});

describe("확인 대화상자 문구 (§3.5, §3.6, §3.7)", () => {
  it("정답 확인", () => {
    expect(CONFIRM_COPY.reveal).toEqual({
      title: "정답을 확인하시겠습니까?",
      description: "정답을 보면 이 퍼즐은 종료됩니다.",
      confirmLabel: "정답 보기",
      danger: true,
    });
  });
  it("초기화", () => {
    expect(CONFIRM_COPY.reset).toMatchObject({
      title: "현재 퍼즐을 처음부터 다시 푸시겠습니까?",
      confirmLabel: "초기화",
      danger: true,
    });
  });
  it("진행 중 새 문제", () => {
    expect(CONFIRM_COPY.leave).toMatchObject({
      title: "진행 중인 퍼즐을 그만두시겠습니까?",
      description: "지금까지 푼 내용은 사라집니다.",
      confirmLabel: "새 문제",
    });
  });
});
