// 사용법: pnpm check:css
// src/ 아래 모든 *.css(토큰 파일 제외)에서 스케일 밖 크기 값을 찾아 보고하고, 있으면 종료 코드 1.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { checkCssScale } from "./css-scale";

const ROOT = process.cwd();
const TOKEN_FILE = join("src", "ui", "theme", "tokens.css");

function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (entry.name.endsWith(".css")) yield path;
  }
}

let count = 0;
let files = 0;
for (const file of walk(join(ROOT, "src"))) {
  const rel = relative(ROOT, file);
  if (rel === TOKEN_FILE) continue;
  files++;
  for (const v of checkCssScale(readFileSync(file, "utf8"))) {
    count++;
    console.error(
      `${rel.split(sep).join("/")}:${v.line}  ${v.property}: ${v.value}\n  → ${v.message}`,
    );
  }
}

if (count > 0) {
  console.error(`\nCSS 스케일 검사 실패: ${count}건`);
  process.exit(1);
}
console.log(`CSS 스케일 검사 통과 (${files}개 파일)`);
