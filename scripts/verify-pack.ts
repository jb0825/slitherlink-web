// 사용법: pnpm verify:pack [묶음 파일 ...]
// 인자가 없으면 public/packs/*.json 전부를 검사한다. 모든 퍼즐을 솔버로 재검증하고(AGENTS.md §5.1, §5.5)
// 같은 크기의 다른 묶음(쉬움·어려움)과 정답 루프가 겹쳐도 실패로 본다. 하나라도 실패하면 종료 코드 1.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { packFileName, verifyPack } from "../src/core/pack";

const PACK_DIR = join("public", "packs");

const files =
  process.argv.length > 2
    ? process.argv.slice(2)
    : readdirSync(PACK_DIR)
        .filter((f) => f.endsWith(".json"))
        .sort()
        .map((f) => join(PACK_DIR, f));

if (files.length === 0) {
  console.log(`${PACK_DIR}에 묶음이 없습니다.`);
  process.exit(0);
}

let failed = 0;
let total = 0;
/** 크기별 정답 루프 → 처음 나온 묶음 파일 */
const loopsBySize = new Map<number, Map<string, string>>();
for (const file of files) {
  const started = performance.now();
  let data: unknown;
  const errors: string[] = [];
  let count = 0;
  try {
    data = JSON.parse(readFileSync(file, "utf8"));
    const result = verifyPack(data);
    count = result.count;
    errors.push(...result.errors);
    const { size, difficulty } = data as { size: number; difficulty: "easy" | "hard" };
    if (result.errors.length === 0) {
      if (basename(file) !== packFileName(size, difficulty)) {
        errors.push(`파일 이름이 ${packFileName(size, difficulty)}이어야 합니다`);
      }
      const loops = loopsBySize.get(size) ?? new Map<string, string>();
      loopsBySize.set(size, loops);
      for (const p of (data as { puzzles: { id: string; solution: string }[] }).puzzles) {
        const other = loops.get(p.solution);
        if (other !== undefined) errors.push(`${p.id}: ${other}와 정답 루프가 같음`);
        else loops.set(p.solution, `${basename(file)}의 퍼즐`);
      }
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }
  total += count;
  const ms = (performance.now() - started).toFixed(0);
  if (errors.length === 0) {
    console.log(`✓ ${file}: ${count}개 통과 (${ms}ms)`);
  } else {
    failed++;
    console.error(`✗ ${file}: ${errors.length}건 실패`);
    for (const e of errors) console.error(`  - ${e}`);
  }
}

console.log(`묶음 ${files.length}개, 퍼즐 ${total}개 검사, 실패 묶음 ${failed}개`);
process.exit(failed === 0 ? 0 : 1);
