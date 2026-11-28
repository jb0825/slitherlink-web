import { describe, expect, it } from "vitest";
import { toggleSidebar } from "@/ui/app/App";
import { nextThemePreference } from "@/ui/controls/ThemeSelect";
import { shouldRunTimer } from "@/ui/game/useGameController";

describe("사이드바 접기/펼치기 (768px 이상, 모바일은 상단 바라 없음)", () => {
  it("기본(펼침) → 접힘 → 펼침 → 접힘", () => {
    expect(toggleSidebar("auto")).toBe("collapsed");
    expect(toggleSidebar("collapsed")).toBe("expanded");
    expect(toggleSidebar("expanded")).toBe("collapsed");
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
    expect(shouldRunTimer({ view: "game", visible: true, paused: false })).toBe(true);
    expect(shouldRunTimer({ view: "stats", visible: true, paused: false })).toBe(false); // 통계 화면
    expect(shouldRunTimer({ view: "help", visible: true, paused: false })).toBe(false); // 도움말 화면
    expect(shouldRunTimer({ view: "game", visible: false, paused: false })).toBe(false); // 탭 숨김
    expect(shouldRunTimer({ view: "game", visible: true, paused: true })).toBe(false); // 일시정지
  });
});
