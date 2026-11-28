// 솔버 공개 API (AGENTS.md §6). UI와 분리된 순수 모듈 — 생성기·Worker·스크립트에서 재사용한다.

export { SolverState, toProblem, UNKNOWN, LINE, CROSS } from "./state";
export type { Problem, SolverInput } from "./state";
export { countSolutions, findSolutions, chooseBranchEdge } from "./count";
export type { SolutionSearch } from "./count";
export { solveLogically, runLogic, LEVEL_RANK } from "./logic";
export type { LogicResult, TechniqueLevel } from "./logic";
export { FAIL, basicTechniques, advancedTechniques, createChain, CHAIN_DEPTH } from "./techniques";
export type { Technique } from "./techniques";
