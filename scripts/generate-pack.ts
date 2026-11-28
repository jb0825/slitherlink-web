// 사용법:
//   pnpm gen:pack --size 5 --difficulty easy --count 100 --seed 1 [--out public/packs/5-easy.json]
//   pnpm gen:pack --all        # scripts/pack-plan.ts 목록대로 public/packs/ 전부 다시 만들기
// 시작 시드부터 1씩 늘려 가며 퍼즐을 만들어 묶음 JSON(AGENTS.md §5.5)으로 저장한다.
// 같은 힌트나 같은 정답 루프의 퍼즐이 나오면 건너뛰고 다음 시드를 쓴다. 같은 인자 → 같은 묶음.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { isDifficulty } from "../src/core/config";
import { clueRatio, generatePuzzleDetailed } from "../src/core/generator";
import { createGrid } from "../src/core/grid";
import { createPack, packFileName } from "../src/core/pack";
import { parseClues } from "../src/core/serialize";
import type { Difficulty, Puzzle } from "../src/core/types";
import { PACK_PLAN } from "./pack-plan";

const PACK_DIR = join("public", "packs");

function fail(message: string): never {
  console.error(message);
  console.error(
    "사용법: pnpm gen:pack --size <N> --difficulty <easy|hard> --count <개수> [--seed <시작 시드>] [--out <경로>]\n" +
      "        pnpm gen:pack --all",
  );
  process.exit(2);
}

function generate(
  size: number,
  difficulty: Difficulty,
  count: number,
  startSeed: number,
  out: string,
): void {
  const grid = createGrid(size);
  const puzzles: Puzzle[] = [];
  const seenClues = new Set<string>();
  const seenLoops = new Set<string>();
  let seed = startSeed;
  let skipped = 0;
  let ratioSum = 0;
  const started = performance.now();
  while (puzzles.length < count) {
    if (seed > 0xffffffff) fail("시드 범위를 넘었습니다");
    const { puzzle } = generatePuzzleDetailed(size, difficulty, seed++);
    const key = puzzle.clues.join("/");
    if (seenClues.has(key) || seenLoops.has(puzzle.solution)) {
      skipped++;
      continue;
    }
    seenClues.add(key);
    seenLoops.add(puzzle.solution);
    puzzles.push(puzzle);
    ratioSum += clueRatio(parseClues(puzzle.clues, grid));
  }
  const elapsed = performance.now() - started;

  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(createPack(size, difficulty, puzzles)) + "\n");
  console.log(
    `${out}: ${puzzles.length}개 (시드 ${startSeed}–${seed - 1}, 중복 건너뜀 ${skipped}), ` +
      `평균 힌트 비율 ${((ratioSum / puzzles.length) * 100).toFixed(1)}%, ` +
      `평균 생성 ${(elapsed / puzzles.length).toFixed(1)}ms`,
  );
}

const { values } = parseArgs({
  options: {
    all: { type: "boolean", default: false },
    size: { type: "string" },
    difficulty: { type: "string" },
    count: { type: "string" },
    seed: { type: "string", default: "1" },
    out: { type: "string" },
  },
});

if (values.all) {
  for (const p of PACK_PLAN) {
    generate(
      p.size,
      p.difficulty,
      p.count,
      p.seed,
      join(PACK_DIR, packFileName(p.size, p.difficulty)),
    );
  }
} else {
  const size = Number(values.size);
  const count = Number(values.count);
  const startSeed = Number(values.seed);
  const difficulty = values.difficulty;
  if (!Number.isInteger(size) || size < 2) fail(`잘못된 크기: ${values.size}`);
  if (!isDifficulty(difficulty)) fail(`잘못된 난이도: ${values.difficulty}`);
  if (!Number.isInteger(count) || count < 1) fail(`잘못된 개수: ${values.count}`);
  if (!Number.isInteger(startSeed) || startSeed < 0 || startSeed > 0xffffffff) {
    fail(`잘못된 시작 시드: ${values.seed}`);
  }
  generate(
    size,
    difficulty,
    count,
    startSeed,
    values.out ?? join(PACK_DIR, packFileName(size, difficulty)),
  );
}
