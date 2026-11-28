// 생성기 공개 API (AGENTS.md §5). 순수 모듈 — Worker·Node 스크립트에서 재사용한다.

export { generateLoop, boundaryEdges, DEFAULT_MIN_FILL, DEFAULT_MAX_FILL } from "./loop";
export type { GeneratedLoop, LoopOptions } from "./loop";
export { computeClues, clueRatio } from "./clues";
export { removeClues, isUnique, uniqueAcceptor, logicSolves, logicAcceptor } from "./remove";
export type { ClueAcceptor, RemoveOptions } from "./remove";
export {
  generatePuzzle,
  generatePuzzleDetailed,
  verifyGenerated,
  puzzleId,
  GENERATOR_VERSION,
  CLUE_RATIO_FLOOR,
  VERIFY_MAX_NODES,
  DEFAULT_MAX_ATTEMPTS,
} from "./generate";
export type { GenerateOptions, GenerateStats, GenerateResult, VerifyFailure } from "./generate";
