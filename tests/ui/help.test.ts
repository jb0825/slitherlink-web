import { describe, expect, it } from "vitest";
import { dotDegrees, isSingleLoop, isSolved } from "@/core/rules";
import { clueColorExamples, ruleExamples } from "@/ui/help/examples";

const byKey = <T extends { key: string }>(list: T[]) =>
  Object.fromEntries(list.map((x) => [x.key, x]));

describe("도움말 규칙 예시 보드 (§3.10, §2.3 판정과 일치)", () => {
  const ex = byKey(ruleExamples());

  it("올바른 예만 정답 판정을 통과하고, 잘못된 예는 모두 실패한다", () => {
    for (const e of Object.values(ex)) {
      expect(isSolved(e.grid, e.clues, e.edges), e.key).toBe(e.ok);
    }
    expect(ex.loop.ok).toBe(true);
    expect(ex.loop.status).toBe("cleared");
  });

  it("갈라짐: 선 3개가 모이는 점이 있다", () => {
    expect(Array.from(dotDegrees(ex.branch.grid, ex.branch.edges))).toContain(3);
    expect(isSingleLoop(ex.branch.grid, ex.branch.edges)).toBe(false);
  });

  it("교차: 선 4개가 모이는 점이 있다", () => {
    expect(Array.from(dotDegrees(ex.cross.grid, ex.cross.edges))).toContain(4);
    expect(isSingleLoop(ex.cross.grid, ex.cross.edges)).toBe(false);
  });

  it("루프가 둘: 모든 점의 차수는 0·2지만 단일 루프가 아니다", () => {
    const deg = Array.from(dotDegrees(ex["two-loops"].grid, ex["two-loops"].edges));
    expect(deg.every((d) => d === 0 || d === 2)).toBe(true);
    expect(isSingleLoop(ex["two-loops"].grid, ex["two-loops"].edges)).toBe(false);
  });
});

describe("도움말 숫자 색 예시 (§3.3, §3.4)", () => {
  const ex = byKey(clueColorExamples());

  it("왼쪽 칸의 3이 각각 기본·충족·초과 상태다", () => {
    expect(ex.default.clueStatuses[0]).toBe("default");
    expect(ex.satisfied.clueStatuses[0]).toBe("satisfied");
    expect(ex.error.clueStatuses[0]).toBe("error");
    for (const k of ["default", "satisfied", "error"]) expect(ex[k].status).toBe("playing");
  });

  it("클리어 예는 실제로 클리어 판정을 통과하고 클리어 상태로 그린다", () => {
    expect(isSolved(ex.cleared.grid, ex.cleared.clues, ex.cleared.edges)).toBe(true);
    expect(ex.cleared.status).toBe("cleared");
  });
});
