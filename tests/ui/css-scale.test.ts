import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkCssScale } from "../../scripts/css-scale";

describe("checkCssScale", () => {
  it("토큰만 쓰는 CSS는 통과", () => {
    const css = `
      .a { padding: var(--space-2) var(--space-3); margin: 0 auto; font-size: var(--font-sm); }
      .b { border: 1px solid var(--color-border); border-radius: var(--radius-md); outline-offset: 2px; }
      .c { min-height: var(--size-touch); line-height: 1.5; width: 100%; }
    `;
    expect(checkCssScale(css)).toEqual([]);
  });

  it("간격·글자 크기에 임의 px/rem 값을 쓰면 실패", () => {
    const css = `.a {\n  padding: 13px;\n  font-size: 1.25rem;\n  gap: 2px;\n}`;
    const v = checkCssScale(css);
    expect(v.map((x) => [x.line, x.property])).toEqual([
      [2, "padding"],
      [3, "font-size"],
      [4, "gap"],
    ]);
  });

  it("간격 외 속성도 1px·2px 외 리터럴은 실패", () => {
    expect(checkCssScale(".a { width: 22px; border-width: 1px; }")).toHaveLength(1);
  });

  it("토큰 파일 밖에서 길이 토큰을 정의하면 실패", () => {
    expect(checkCssScale(":root { --gutter: 18px; }")).toHaveLength(1);
  });

  it("주석과 @media 조건부는 검사하지 않음", () => {
    const css = `/* padding: 13px */\n@media (min-width: 768px) { .a { padding: var(--space-6); } }`;
    expect(checkCssScale(css)).toEqual([]);
  });

  it("색상 hex·식별자 안의 숫자는 길이로 보지 않음", () => {
    expect(checkCssScale(".a { color: #123px; grid-area: a1em; }")).toEqual([]);
  });
});

describe("tokens.css 스케일 (AGENTS.md §10)", () => {
  const tokens = readFileSync("src/ui/theme/tokens.css", "utf8");
  const value = (name: string) => tokens.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1];

  it.each([
    ["--space-1", "4px"],
    ["--space-2", "8px"],
    ["--space-3", "12px"],
    ["--space-4", "16px"],
    ["--space-5", "24px"],
    ["--space-6", "32px"],
    ["--space-7", "48px"],
    ["--font-xs", "12px"],
    ["--font-sm", "14px"],
    ["--font-md", "16px"],
    ["--font-lg", "20px"],
    ["--font-xl", "28px"],
    ["--radius-sm", "6px"],
    ["--radius-md", "10px"],
  ])("%s = %s", (name, expected) => {
    expect(value(name)).toBe(expected);
  });
});
