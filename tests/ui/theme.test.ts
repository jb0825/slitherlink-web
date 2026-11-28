import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  parseThemePreference,
  resolveTheme,
} from "@/ui/theme/theme";

describe("parseThemePreference", () => {
  it("저장값 없음 → 기본값 system", () => {
    expect(parseThemePreference(null)).toBe("system");
    expect(DEFAULT_THEME).toBe("system");
  });
  it.each(["light", "dark", "system"])("%s 왕복", (v) => {
    expect(parseThemePreference(JSON.stringify(v))).toBe(v);
  });
  it.each(['"blue"', "dark", "{", "1", "null"])("잘못된 값 %s → 기본값", (raw) => {
    expect(parseThemePreference(raw)).toBe("system");
  });
});

describe("resolveTheme", () => {
  it("system은 OS 설정을 따름", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
  it("명시 설정은 OS 설정과 무관", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});

/** 인라인 스크립트를 가짜 브라우저 환경에서 실행하고 지정된 data-theme을 돌려준다. */
function runInitScript(opts: {
  stored?: string | null;
  systemDark?: boolean;
  storageThrows?: boolean;
  noMatchMedia?: boolean;
}) {
  const attrs: Record<string, string> = {};
  const context = {
    localStorage: {
      getItem(key: string) {
        if (opts.storageThrows) throw new Error("SecurityError");
        return key === THEME_STORAGE_KEY ? (opts.stored ?? null) : null;
      },
    },
    matchMedia: opts.noMatchMedia ? undefined : () => ({ matches: !!opts.systemDark }),
    document: { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } },
  };
  runInNewContext(THEME_INIT_SCRIPT, context);
  return attrs["data-theme"];
}

describe("THEME_INIT_SCRIPT (첫 로드 깜빡임 방지)", () => {
  const cases: Array<[string | null, boolean]> = [
    [null, false],
    [null, true],
    ['"light"', true],
    ['"dark"', false],
    ['"system"', true],
    ['"system"', false],
    ['"bogus"', true],
    ["not json", false],
  ];
  it.each(cases)("저장값 %s, OS 다크 %s → parse/resolve와 같은 결과", (stored, systemDark) => {
    expect(runInitScript({ stored, systemDark })).toBe(
      resolveTheme(parseThemePreference(stored), systemDark),
    );
  });

  it("저장소 접근 실패 시 system으로 처리", () => {
    expect(runInitScript({ storageThrows: true, systemDark: true })).toBe("dark");
  });

  it("matchMedia가 없으면 light", () => {
    expect(runInitScript({ noMatchMedia: true })).toBe("light");
  });
});
