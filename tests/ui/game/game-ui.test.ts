import { describe, expect, it } from "vitest";
import { createGrid } from "@/core/grid";
import { assertMatchesSolution, createGame, puzzleData, tapEdge } from "@/state/game";
import { describeElapsed, formatElapsed } from "@/ui/game/format";
import { selectPopup } from "@/ui/game/popup";
import { makePuzzle, solutionEdges } from "../../state/fixtures";

describe("경과 시간 표시", () => {
  it("m:ss / h:mm:ss", () => {
    expect(formatElapsed(0)).toBe("0:00");
    expect(formatElapsed(65_999)).toBe("1:05");
    expect(formatElapsed(3_600_000 + 61_000)).toBe("1:01:01");
    expect(formatElapsed(-5)).toBe("0:00");
  });

  it("낭독용", () => {
    expect(describeElapsed(5_000)).toBe("5초");
    expect(describeElapsed(185_000)).toBe("3분 5초");
    expect(describeElapsed(3_600_000)).toBe("1시간 0분 0초");
  });
});

describe("개발 빌드 정답 일치 assert (§2.3)", () => {
  it("정답대로 클리어하면 통과하고 cleared", () => {
    const puzzle = makePuzzle();
    let g = createGame(puzzle, 0);
    for (const e of solutionEdges(puzzle)) g = tapEdge(g, e, "line", 10);
    expect(g.status).toBe("cleared");
  });

  it("규칙상 풀렸지만 저장된 정답과 다르면 예외", () => {
    const puzzle = makePuzzle();
    const { solution } = puzzleData(puzzle);
    const other = new Uint8Array(createGrid(5).edgeCount);
    expect(() => assertMatchesSolution(puzzle, solution, solution)).not.toThrow();
    expect(() => assertMatchesSolution(puzzle, other, solution)).toThrow(/유일해 보장 위반/);
  });
});

describe("보드 팝업 선택 (§3.4~§3.8)", () => {
  const base = { confirm: null, paused: false, status: "playing" as const, clearClosed: false };

  it("진행 중이고 아무 요청도 없으면 팝업 없음", () => {
    expect(selectPopup(base)).toBeNull();
  });

  it("확인 요청이 일시정지보다 먼저 (한 번에 하나)", () => {
    expect(selectPopup({ ...base, paused: true, confirm: { kind: "reset" } })).toEqual({
      kind: "confirm",
      request: { kind: "reset" },
    });
    expect(selectPopup({ ...base, paused: true })).toEqual({ kind: "paused" });
  });

  it("정답 확인: 정답 보기 후에는 팝업 없음", () => {
    expect(selectPopup({ ...base, confirm: { kind: "reveal" } })?.kind).toBe("confirm");
    expect(selectPopup({ ...base, status: "revealed" })).toBeNull();
  });

  it("클리어 결과, 닫으면 팝업 없음", () => {
    expect(selectPopup({ ...base, status: "cleared" })).toEqual({ kind: "cleared" });
    expect(selectPopup({ ...base, status: "cleared", clearClosed: true })).toBeNull();
  });
});
