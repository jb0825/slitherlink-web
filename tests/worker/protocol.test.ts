import { describe, expect, it } from "vitest";
import { generatePuzzle } from "@/core/generator";
import { handleMessage } from "@/worker/protocol";

describe("Worker 메시지 처리 (t4-1)", () => {
  it("생성 요청 → 같은 id의 결과, generatePuzzle과 같은 퍼즐", () => {
    const res = handleMessage({ type: "generate", id: 7, size: 5, difficulty: "easy", seed: 42 });
    expect(res.type).toBe("result");
    if (res.type !== "result") return;
    expect(res.id).toBe(7);
    expect(res.puzzle).toEqual(generatePuzzle(5, "easy", 42));
    expect(res.attempts).toBeGreaterThanOrEqual(1);
    expect(res.elapsedMs).toBeGreaterThanOrEqual(0);
  });

  it("잘못된 요청 → error (id를 알 수 있으면 그대로)", () => {
    expect(handleMessage({ type: "generate", id: 3, size: 5, difficulty: "x", seed: 1 })).toEqual({
      type: "error",
      id: 3,
      message: "잘못된 요청",
    });
    expect(handleMessage(null)).toMatchObject({ type: "error", id: -1 });
    expect(handleMessage("generate")).toMatchObject({ type: "error", id: -1 });
  });

  it("생성 실패(잘못된 크기) → error 메시지", () => {
    const res = handleMessage({ type: "generate", id: 1, size: 1, difficulty: "easy", seed: 1 });
    expect(res).toMatchObject({ type: "error", id: 1 });
  });
});
