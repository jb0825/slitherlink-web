// 되돌리기 이력 (§3.12)
import { describe, expect, it } from "vitest";
import { EdgeState } from "@/core/types";
import { EMPTY_HISTORY, canUndo, diffEdges, push, undo } from "@/state/history";

describe("history", () => {
  it("빈 이력에서 undo → null", () => {
    expect(undo(EMPTY_HISTORY)).toBeNull();
    expect(canUndo(EMPTY_HISTORY)).toBe(false);
  });

  it("빈 단계는 기록하지 않는다", () => {
    expect(push(EMPTY_HISTORY, [])).toBe(EMPTY_HISTORY);
  });

  it("연속 undo는 기록의 역순으로 꺼내고, 이전 이력 객체를 바꾸지 않는다", () => {
    const a = [{ edge: 1, from: EdgeState.Empty }];
    const b = [{ edge: 2, from: EdgeState.Line }];
    const h1 = push(EMPTY_HISTORY, a);
    const h2 = push(h1, b);
    expect(h2?.size).toBe(2);

    const u1 = undo(h2)!;
    expect(u1.step).toBe(b);
    expect(u1.history).toBe(h1);
    const u2 = undo(u1.history)!;
    expect(u2.step).toBe(a);
    expect(u2.history).toBe(EMPTY_HISTORY);
    expect(undo(u2.history)).toBeNull();

    expect(h2?.size).toBe(2); // 불변
    expect(canUndo(h1)).toBe(true);
  });

  it("diffEdges: 달라진 변마다 이전 상태", () => {
    const before = Uint8Array.from([0, 1, 2, 0]);
    const after = Uint8Array.from([0, 0, 0, 1]);
    expect(diffEdges(before, after)).toEqual([
      { edge: 1, from: EdgeState.Line },
      { edge: 2, from: EdgeState.Cross },
      { edge: 3, from: EdgeState.Empty },
    ]);
    expect(diffEdges(before, before)).toEqual([]);
  });
});
