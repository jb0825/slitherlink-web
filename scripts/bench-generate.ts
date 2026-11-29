// 사용법: pnpm bench:gen --size 12 --difficulty easy --count 20 [--seed 1]
// 시드를 1씩 늘려 가며 퍼즐을 생성하고 생성 시간(평균·중앙값·최대)과 루프 재시도 수를 출력한다 (t15-1).
import { parseArgs } from "node:util";
import { isDifficulty } from "../src/core/config";
import { generatePuzzleDetailed } from "../src/core/generator";

const { values } = parseArgs({
  options: {
    size: { type: "string" },
    difficulty: { type: "string" },
    count: { type: "string", default: "20" },
    seed: { type: "string", default: "1" },
  },
});
const size = Number(values.size);
const count = Number(values.count);
const start = Number(values.seed);
const difficulty = values.difficulty;
if (!Number.isInteger(size) || !isDifficulty(difficulty) || !Number.isInteger(count)) {
  console.error("사용법: --size <N> --difficulty <easy|hard> --count <개수> [--seed <시작 시드>]");
  process.exit(2);
}

const times: number[] = [];
let attempts = 0;
let ratio = 0;
for (let seed = start; seed < start + count; seed++) {
  const t0 = performance.now();
  const { stats } = generatePuzzleDetailed(size, difficulty, seed);
  const ms = performance.now() - t0;
  times.push(ms);
  attempts += stats.attempts;
  ratio += stats.clueRatio;
  if (process.env.VERBOSE) console.log(`seed ${seed}: ${ms.toFixed(0)}ms, 시도 ${stats.attempts}`);
}
times.sort((a, b) => a - b);
const avg = times.reduce((a, b) => a + b, 0) / times.length;
console.log(
  `${size}×${size} ${difficulty} ×${count}: 평균 ${avg.toFixed(0)}ms, 중앙값 ${times[times.length >> 1].toFixed(0)}ms, ` +
    `최대 ${times[times.length - 1].toFixed(0)}ms, 평균 시도 ${(attempts / count).toFixed(1)}, ` +
    `평균 힌트 비율 ${((ratio / count) * 100).toFixed(1)}%`,
);
