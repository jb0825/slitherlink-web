// CSS 크기 스케일 검사 (AGENTS.md §10, TASKS.md t5-1).
// - px/rem/em 등 길이 리터럴은 토큰 파일(src/ui/theme/tokens.css)에서만 정의한다.
// - 그 밖의 CSS는 var(--space-*), var(--font-*), var(--radius-*) 등 토큰만 쓴다.
// - 예외: 0, 그리고 테두리·외곽선용 1px·2px (간격·글자 크기 속성에는 허용하지 않음).
// - @media 등 at-rule 조건부의 값(브레이크포인트)은 검사하지 않는다(CSS 변수를 쓸 수 없음).

export interface ScaleViolation {
  line: number;
  property: string;
  value: string;
  message: string;
}

/** 간격·글자 크기·모서리 속성: 0 이외의 길이 리터럴을 전혀 허용하지 않는다. */
const SCALE_PROPERTY =
  /^(margin|padding|gap|row-gap|column-gap|font-size|font|border-radius|inset|top|right|bottom|left|letter-spacing|text-indent)(-|$)|radius$/;

/** 숫자 + 길이 단위 (0 제외는 아래에서 처리) */
const LENGTH = /(?<![\w#-])(-?\d*\.?\d+)(px|rem|em|pt|vh|vw|vmin|vmax|ch|ex|cm|mm|in)\b/g;

const HAIRLINE = new Set(["1px", "2px"]);

/** 주석과 at-rule 조건부를 공백으로 바꾸되 줄 번호는 유지한다. */
function blank(source: string, pattern: RegExp): string {
  return source.replace(pattern, (m) => m.replace(/[^\n]/g, " "));
}

export function checkCssScale(source: string): ScaleViolation[] {
  let text = blank(source, /\/\*[\s\S]*?\*\//g);
  text = blank(text, /@[a-z-]+[^{;]*/gi);

  const violations: ScaleViolation[] = [];
  const decl = /([a-zA-Z-]+)\s*:\s*([^;{}]+)/g;
  for (const m of text.matchAll(decl)) {
    const property = m[1].toLowerCase();
    const value = m[2].trim();
    const line = text.slice(0, m.index).split("\n").length;
    const isScaleProp = SCALE_PROPERTY.test(property);
    for (const lit of value.matchAll(LENGTH)) {
      const literal = lit[0];
      if (Number(lit[1]) === 0) continue;
      if (!isScaleProp && !property.startsWith("--") && HAIRLINE.has(literal)) continue;
      violations.push({
        line,
        property,
        value,
        message: property.startsWith("--")
          ? `길이 토큰 '${property}'는 src/ui/theme/tokens.css에서만 정의합니다`
          : `'${literal}' 대신 스케일 토큰(var(--space-*), var(--font-*), var(--radius-*) 등)을 사용하세요`,
      });
    }
  }
  return violations;
}
