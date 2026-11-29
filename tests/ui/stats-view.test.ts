import { describe, expect, it } from "vitest";
import { emptyStats, recordClear, recordPlay } from "@/core/stats";
import { summarizeStats } from "@/ui/stats/stats";

describe("통계 화면 데이터 (§12.1)", () => {
  it("빈 통계: 활성 크기마다 쉬움·어려움 행이 0으로 있다", () => {
    const s = summarizeStats(emptyStats());
    expect(s.total).toEqual({ played: 0, cleared: 0 });
    expect(s.groups.map((g) => g.size)).toEqual([5, 7, 10, 12, 15, 30]);
    for (const g of s.groups) {
      expect(g.rows).toEqual([
        { difficulty: "easy", counts: { played: 0, cleared: 0 } },
        { difficulty: "hard", counts: { played: 0, cleared: 0 } },
      ]);
    }
  });

  it("비활성 크기는 표·합계에 들어가지 않는다", () => {
    let st = recordClear(recordPlay(emptyStats(), 7, "hard"), 7, "hard");
    st = recordPlay(st, 20, "easy"); // SIZES에 없는 크기
    const s = summarizeStats(st);
    expect(s.total).toEqual({ played: 1, cleared: 1 });
    expect(s.groups.find((g) => g.size === 7)!.rows[1]!.counts).toEqual({ played: 1, cleared: 1 });
    expect(s.groups.some((g) => g.size === 20)).toBe(false);
    // 크기를 추가로 활성화하면 자동으로 행이 생긴다
    expect(summarizeStats(st, [5, 20]).groups.map((g) => g.size)).toEqual([5, 20]);
  });
});
