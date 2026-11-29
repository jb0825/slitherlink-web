import { describe, expect, it } from "vitest";
import {
  countProgress,
  countsOf,
  emptyStats,
  parseStats,
  recordClear,
  recordPlay,
  totalCounts,
  type PlayProgress,
} from "@/core/stats";

const fresh: PlayProgress = {
  size: 5,
  difficulty: "easy",
  marked: false,
  cleared: false,
  playCounted: false,
  clearCounted: false,
};

describe("통계 기본 연산 (§12.3)", () => {
  it("없는 크기·난이도는 0", () => {
    expect(countsOf(emptyStats(), 7, "hard")).toEqual({ played: 0, cleared: 0 });
  });

  it("플레이 +1, 클리어 +1은 해당 항목만 바꾸고 입력은 그대로", () => {
    const a = emptyStats();
    const b = recordPlay(a, 5, "easy");
    const c = recordClear(recordPlay(b, 5, "hard"), 5, "easy");
    expect(a).toEqual({ bySize: {} });
    expect(c).toEqual({
      bySize: { "5": { easy: { played: 1, cleared: 1 }, hard: { played: 1, cleared: 0 } } },
    });
    expect(countsOf(c, 7, "easy")).toEqual({ played: 0, cleared: 0 });
  });

  it("합계는 주어진 크기만 더한다", () => {
    let s = recordPlay(emptyStats(), 5, "easy");
    s = recordPlay(s, 7, "hard");
    s = recordClear(s, 7, "hard");
    s = recordPlay(s, 30, "easy"); // 주어진 목록에 없는 크기
    expect(totalCounts(s, [5, 7, 10])).toEqual({ played: 2, cleared: 1 });
  });
});

describe("저장 형식 읽기 (§12.3)", () => {
  it("정상 형식 그대로, 없는 항목은 0", () => {
    const raw = {
      bySize: {
        "5": { easy: { played: 12, cleared: 11 }, hard: { played: 4, cleared: 2 } },
        "7": { easy: { played: 3, cleared: 3 } },
      },
    };
    const s = parseStats(raw)!;
    expect(s).toEqual(raw);
    expect(countsOf(s, 7, "hard")).toEqual({ played: 0, cleared: 0 });
  });

  it("최상위 형식이 어긋나면 손상(null)", () => {
    for (const v of [null, 1, "x", [], {}, { bySize: [] }, { bySize: 3 }]) {
      expect(parseStats(v)).toBeNull();
    }
  });

  it("항목 단위 오류는 버리고 나머지는 살린다", () => {
    const s = parseStats({
      bySize: {
        "5": { easy: { played: 2, cleared: -1 }, hard: "x", normal: { played: 9, cleared: 9 } },
        "7": { hard: { played: 1.5, cleared: 1 } },
        abc: { easy: { played: 1, cleared: 1 } },
        "10": null,
      },
    })!;
    expect(countsOf(s, 5, "easy")).toEqual({ played: 2, cleared: 0 });
    expect(countsOf(s, 5, "hard")).toEqual({ played: 0, cleared: 0 });
    expect(countsOf(s, 7, "hard")).toEqual({ played: 0, cleared: 1 });
    expect(Object.keys(s.bySize).sort()).toEqual(["5", "7"]);
  });
});

describe("집계 규칙 (§12.2 표)", () => {
  it("아무것도 그리지 않음(새로고침·새 게임·크기·난이도 변경) → 변화 없음", () => {
    const stats = emptyStats();
    const r = countProgress(stats, fresh);
    expect(r).toEqual({ stats, playCounted: false, clearCounted: false, changed: false });
    expect(r.stats).toBe(stats);
  });

  it("선/X를 처음 그림 → 플레이 +1, playCounted", () => {
    const r = countProgress(emptyStats(), { ...fresh, marked: true });
    expect(r.changed).toBe(true);
    expect(r.playCounted).toBe(true);
    expect(r.clearCounted).toBe(false);
    expect(countsOf(r.stats, 5, "easy")).toEqual({ played: 1, cleared: 0 });
  });

  it("그린 뒤 새로고침·계속 입력 → 이미 셈", () => {
    const stats = recordPlay(emptyStats(), 5, "easy");
    const r = countProgress(stats, { ...fresh, marked: true, playCounted: true });
    expect(r.changed).toBe(false);
    expect(r.stats).toBe(stats);
  });

  it("선을 모두 지움·초기화 → 플래그를 되돌리지 않고 다시 그려도 세지 않음", () => {
    const stats = recordPlay(emptyStats(), 5, "easy");
    const erased = countProgress(stats, { ...fresh, marked: false, playCounted: true });
    expect(erased).toMatchObject({ changed: false, playCounted: true });
    const redrawn = countProgress(stats, { ...fresh, marked: true, playCounted: true });
    expect(redrawn.changed).toBe(false);
  });

  it("완전히 클리어 → 클리어 +1, 플레이는 이미 셈", () => {
    const stats = recordPlay(emptyStats(), 5, "easy");
    const r = countProgress(stats, { ...fresh, marked: true, cleared: true, playCounted: true });
    expect(r).toMatchObject({ changed: true, playCounted: true, clearCounted: true });
    expect(countsOf(r.stats, 5, "easy")).toEqual({ played: 1, cleared: 1 });
  });

  it("클리어를 이미 셈 → 변화 없음", () => {
    const stats = recordClear(recordPlay(emptyStats(), 5, "easy"), 5, "easy");
    const r = countProgress(stats, {
      ...fresh,
      marked: true,
      cleared: true,
      playCounted: true,
      clearCounted: true,
    });
    expect(r.changed).toBe(false);
  });

  it("플레이를 세지 않은 채 클리어(이전 버전 저장 데이터) → 플레이·클리어 모두 +1", () => {
    const r = countProgress(emptyStats(), { ...fresh, marked: true, cleared: true });
    expect(countsOf(r.stats, 5, "easy")).toEqual({ played: 1, cleared: 1 });
  });

  it("다시 풀기(플래그 false) 뒤 첫 입력 → 플레이 +1, 클리어 → 클리어 +1 (§3.11 새 시도)", () => {
    const before = recordClear(recordPlay(emptyStats(), 5, "easy"), 5, "easy");
    const replayed = countProgress(before, { ...fresh, marked: false });
    expect(replayed.changed).toBe(false);
    const drawn = countProgress(before, { ...fresh, marked: true });
    expect(drawn).toMatchObject({ changed: true, playCounted: true, clearCounted: false });
    expect(countsOf(drawn.stats, 5, "easy")).toEqual({ played: 2, cleared: 1 });
    const cleared = countProgress(drawn.stats, {
      ...fresh,
      marked: true,
      cleared: true,
      playCounted: true,
    });
    expect(countsOf(cleared.stats, 5, "easy")).toEqual({ played: 2, cleared: 2 });
  });

  it("크기·난이도별로 따로 센다", () => {
    const r = countProgress(emptyStats(), { ...fresh, size: 10, difficulty: "hard", marked: true });
    expect(countsOf(r.stats, 10, "hard").played).toBe(1);
    expect(countsOf(r.stats, 5, "easy").played).toBe(0);
  });
});
