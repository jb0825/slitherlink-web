// 색상 토큰 대비 검사 (AGENTS.md §9 — WCAG AA 4.5:1, TASKS.md t5-2)
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const tokens = readFileSync("src/ui/theme/tokens.css", "utf8");

/** 선택자로 시작하는 블록 안의 --color-* 토큰을 읽는다. */
function themeBlock(selectorEnd: string): Record<string, string> {
  const start = tokens.indexOf(`${selectorEnd} {`);
  if (start < 0) throw new Error(`블록 없음: ${selectorEnd}`);
  const body = tokens.slice(start, tokens.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/(--color-[a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]),
  );
}

function luminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`hex 색이 아님: ${hex}`);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const themes = {
  light: themeBlock(':root[data-theme="light"]'),
  dark: themeBlock(':root[data-theme="dark"]'),
};

const REQUIRED = [
  "--color-bg",
  "--color-surface",
  "--color-text",
  "--color-text-muted",
  "--color-dot",
  "--color-line",
  "--color-cross",
  "--color-clue-satisfied",
  "--color-clue-error",
  "--color-clue-cleared",
  "--color-accent",
  "--color-hover",
  "--color-solution",
];

describe.each(Object.entries(themes))("%s 테마", (_name, t) => {
  it("§9.1 토큰을 모두 정의", () => {
    for (const name of REQUIRED) expect(t[name], name).toBeDefined();
  });

  // 텍스트·힌트 숫자·초과 색: 배경과 보드 표면 모두에서 4.5:1 이상
  it.each(["--color-text", "--color-text-muted", "--color-clue-error", "--color-clue-cleared"])(
    "%s 대비 ≥ 4.5:1",
    (fg) => {
      for (const bg of ["--color-bg", "--color-surface"]) {
        expect(contrast(t[fg], t[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  // 버튼 글자: 강조·위험 버튼 배경 위 글자 4.5:1 이상
  it.each(["--color-accent", "--color-clue-error"])("--color-on-accent on %s ≥ 4.5:1", (bg) => {
    expect(contrast(t["--color-on-accent"], t[bg])).toBeGreaterThanOrEqual(4.5);
  });

  // 충족 숫자: 다 채운 칸이라 일부러 연하게 물러나 보이게 한다. 보드 표면 위 3:1 이상 (§3.3)
  it("--color-clue-satisfied 대비 ≥ 3:1", () => {
    expect(contrast(t["--color-clue-satisfied"], t["--color-surface"])).toBeGreaterThanOrEqual(3);
  });

  // 비텍스트 그래픽(선·정답 선·점·강조): WCAG 1.4.11 기준 3:1 이상
  it.each(["--color-line", "--color-solution", "--color-dot", "--color-accent"])(
    "%s 대비 ≥ 3:1",
    (fg) => {
      expect(contrast(t[fg], t["--color-surface"])).toBeGreaterThanOrEqual(3);
    },
  );

  it("정답 선은 일반 선과 구분되는 색", () => {
    expect(t["--color-solution"]).not.toBe(t["--color-line"]);
  });
});
