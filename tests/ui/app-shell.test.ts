import { describe, expect, it } from "vitest";
import { toggleSidebar } from "@/ui/app/App";
import { nextThemePreference } from "@/ui/controls/ThemeSelect";
import { shouldRunTimer } from "@/ui/game/useGameController";

describe("사이드바 접기/펼치기", () => {
  it("데스크톱: 기본(펼침) → 접힘 → 펼침", () => {
    expect(toggleSidebar("auto", false)).toBe("collapsed");
    expect(toggleSidebar("collapsed", false)).toBe("expanded");
    expect(toggleSidebar("expanded", false)).toBe("collapsed");
  });

  it("모바일: 기본(접힘) → 펼침 → 기본으로 닫힘", () => {
    expect(toggleSidebar("auto", true)).toBe("expanded");
    expect(toggleSidebar("expanded", true)).toBe("auto");
    // 데스크톱에서 접은 채 좁아진 경우
    expect(toggleSidebar("collapsed", true)).toBe("expanded");
  });
});

describe("접힌 사이드바의 테마 버튼", () => {
  it("라이트 → 다크 → 자동 → 라이트", () => {
    expect(nextThemePreference("light")).toBe("dark");
    expect(nextThemePreference("dark")).toBe("system");
    expect(nextThemePreference("system")).toBe("light");
  });
});

describe("타이머 진행 조건", () => {
  it("게임 화면·탭 보임·일시정지 아님일 때만 돈다", () => {
    expect(shouldRunTimer({ active: true, visible: true, paused: false })).toBe(true);
    expect(shouldRunTimer({ active: false, visible: true, paused: false })).toBe(false); // 통계 화면
    expect(shouldRunTimer({ active: true, visible: false, paused: false })).toBe(false); // 탭 숨김
    expect(shouldRunTimer({ active: true, visible: true, paused: true })).toBe(false); // 일시정지
  });
});
