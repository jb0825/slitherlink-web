// 게임 상태와 전이 (AGENTS.md §3, §11.2). React·브라우저에 의존하지 않는 순수 함수만 둔다.
// 모든 함수는 새 상태 객체를 돌려주고 입력을 바꾸지 않는다(useSyncExternalStore 스냅샷용).
// 상태 변화가 없으면 같은 객체를 그대로 돌려준다.
//
// 시간은 호출하는 쪽이 `now`(ms, Date.now() 기준)로 넘긴다. 테스트에서 시계를 고정하기 위함이다.

import {
  DEFAULT_DIFFICULTY,
  DEFAULT_SIZE,
  SIZES,
  isDifficulty,
  isEnabledSize,
} from "@/core/config";
import { createGrid, type Grid } from "@/core/grid";
import { isSolved, sameLines } from "@/core/rules";
import { countProgress, type Stats } from "@/core/stats";
import {
  createEdgeStates,
  parseClues,
  parseEdges,
  parseSolution,
  stringifyEdges,
} from "@/core/serialize";
import {
  EdgeState,
  type Clue,
  type Difficulty,
  type EdgeStates,
  type Puzzle,
  type PuzzleStatus,
} from "@/core/types";
import type { HistoryStep } from "./history";

// ---------------------------------------------------------------------------
// 설정 (§11.2 settings)

/** 입력 모드 (§3.1). 기본 선 모드 */
export type InputMode = "line" | "cross";

export interface Settings {
  readonly size: number;
  readonly difficulty: Difficulty;
  readonly mode: InputMode;
}

export const DEFAULT_SETTINGS: Settings = {
  size: DEFAULT_SIZE,
  difficulty: DEFAULT_DIFFICULTY,
  mode: "line",
};

export function isInputMode(value: unknown): value is InputMode {
  return value === "line" || value === "cross";
}

/** 저장된 설정 → Settings. 항목별로 잘못된 값만 기본값으로 바꾼다. 객체가 아니면 null(손상). */
export function parseSettings(value: unknown): Settings | null {
  if (!isRecord(value)) return null;
  return {
    size:
      typeof value.size === "number" && isEnabledSize(value.size)
        ? value.size
        : DEFAULT_SETTINGS.size,
    difficulty: isDifficulty(value.difficulty) ? value.difficulty : DEFAULT_SETTINGS.difficulty,
    mode: isInputMode(value.mode) ? value.mode : DEFAULT_SETTINGS.mode,
  };
}

// ---------------------------------------------------------------------------
// 게임 상태

export interface GameState {
  /** 퍼즐 전체(힌트·정답 포함). 런타임 생성 퍼즐은 다시 만들 수 없으므로 통째로 저장한다 */
  readonly puzzle: Puzzle;
  readonly edges: EdgeStates;
  readonly status: PuzzleStatus;
  /** 타이머가 마지막으로 멈춘 시점까지 누적된 경과 시간(ms) */
  readonly elapsedMs: number;
  /** 타이머가 돌고 있으면 시작 시각(ms), 멈춰 있으면 null. 저장하지 않는다 */
  readonly timerStartedAt: number | null;
  /** 통계 중복 집계 방지 플래그 (§12.2). 통계 증가와 함께 켠다(applyStats). 초기화로는 되돌리지 않고, 다시 풀기(§3.11)로만 되돌린다 */
  readonly playCounted: boolean;
  readonly clearCounted: boolean;
}

interface PuzzleData {
  readonly grid: Grid;
  readonly clues: Clue[];
  readonly solution: EdgeStates;
}

// 퍼즐마다 격자·힌트·정답 파싱 결과를 캐시한다. 입력마다 다시 파싱하지 않기 위함이다.
const puzzleCache = new WeakMap<Puzzle, PuzzleData>();

/** 퍼즐의 격자·힌트·정답. 형식이 잘못되면 예외 */
export function puzzleData(puzzle: Puzzle): PuzzleData {
  let data = puzzleCache.get(puzzle);
  if (!data) {
    const grid = createGrid(puzzle.rows, puzzle.cols);
    data = {
      grid,
      clues: parseClues(puzzle.clues, grid),
      solution: parseSolution(puzzle.solution, grid),
    };
    puzzleCache.set(puzzle, data);
  }
  return data;
}

/** 새 퍼즐로 게임 시작: 빈 보드, 경과 0, 타이머 진행 */
export function createGame(puzzle: Puzzle, now: number): GameState {
  return {
    puzzle,
    edges: createEdgeStates(puzzleData(puzzle).grid),
    status: "playing",
    elapsedMs: 0,
    timerStartedAt: now,
    playCounted: false,
    clearCounted: false,
  };
}

/** 지금까지의 경과 시간(ms) */
export function elapsedAt(state: GameState, now: number): number {
  if (state.timerStartedAt == null) return state.elapsedMs;
  return state.elapsedMs + Math.max(0, now - state.timerStartedAt);
}

export function isTimerRunning(state: GameState): boolean {
  return state.timerStartedAt != null;
}

/** 타이머 일시정지 (탭 숨김, 통계 탭 등). 경과 시간을 누적해 둔다 */
export function pauseTimer(state: GameState, now: number): GameState {
  if (state.timerStartedAt == null) return state;
  return { ...state, elapsedMs: elapsedAt(state, now), timerStartedAt: null };
}

/** 타이머 재개. `playing`일 때만 동작한다 */
export function resumeTimer(state: GameState, now: number): GameState {
  if (state.status !== "playing" || state.timerStartedAt != null) return state;
  return { ...state, timerStartedAt: now };
}

/** 선이나 X가 하나라도 있는가 (§3.7 새 게임 확인 여부) */
export function hasMarks(state: GameState): boolean {
  return state.edges.some((s) => s !== EdgeState.Empty);
}

/**
 * 새 게임·크기·난이도 변경 전에 확인 대화상자가 필요한가 (§3.7).
 * 진행 중(`playing`)이고 선이나 X가 하나라도 있을 때만. 종료된 퍼즐·빈 보드는 바로 바꾼다.
 */
export function shouldConfirmLeave(state: GameState | null): boolean {
  return state != null && state.status === "playing" && hasMarks(state);
}

/**
 * 입력 뒤 통계 반영 (§12.2): 처음으로 선·X가 생기면 플레이 +1, 처음 클리어하면 클리어 +1.
 * 플래그도 함께 켠다. 변화가 없으면 같은 game·stats 객체를 돌려주고 changed = false.
 * 정답 확인(revealSolution) 뒤에는 부르지 않는다: 정답 선은 플레이어 입력이 아니다.
 */
export function applyStats(
  game: GameState,
  stats: Stats,
): { game: GameState; stats: Stats; changed: boolean } {
  const r = countProgress(stats, {
    size: game.puzzle.rows,
    difficulty: game.puzzle.difficulty,
    marked: hasMarks(game),
    cleared: game.status === "cleared",
    playCounted: game.playCounted,
    clearCounted: game.clearCounted,
  });
  if (!r.changed) return { game, stats, changed: false };
  return {
    game: { ...game, playCounted: r.playCounted, clearCounted: r.clearCounted },
    stats: r.stats,
    changed: true,
  };
}

/** 탭 후 변 상태 (§3.1): 빈 변 → 현재 모드 표시, 표시된 변 → 지움 */
export function nextEdgeState(current: EdgeState, mode: InputMode): EdgeState {
  if (current !== EdgeState.Empty) return EdgeState.Empty;
  return mode === "line" ? EdgeState.Line : EdgeState.Cross;
}

/**
 * 변 하나를 탭한다. `playing`이 아니거나 변 인덱스가 범위 밖이면 그대로 돌려준다.
 * 클리어 조건(§2.3)을 만족하면 즉시 `cleared`로 바꾸고 타이머를 멈춘다(§3.4).
 */
export function tapEdge(state: GameState, edge: number, mode: InputMode, now: number): GameState {
  if (state.status !== "playing") return state;
  if (!Number.isInteger(edge) || edge < 0 || edge >= state.edges.length) return state;

  const edges = state.edges.slice();
  edges[edge] = nextEdgeState(edges[edge] as EdgeState, mode);
  return withEdges(state, edges, now);
}

/**
 * 되돌리기 (§3.12): 이력 한 단계의 변들을 이전 상태로 돌린다. `playing`일 때만.
 * 경과 시간은 그대로 두고(초기화를 되돌려도), 되돌린 뒤에도 클리어 판정을 한다.
 */
export function undoStep(state: GameState, step: HistoryStep, now: number): GameState {
  if (state.status !== "playing" || step.length === 0) return state;
  const edges = state.edges.slice();
  for (const { edge, from } of step) {
    if (edge >= 0 && edge < edges.length) edges[edge] = from;
  }
  return withEdges(state, edges, now);
}

/** 변 상태를 바꾸고 클리어 조건(§2.3)을 만족하면 `cleared`, 타이머 정지(§3.4) */
function withEdges(state: GameState, edges: EdgeStates, now: number): GameState {
  const next: GameState = { ...state, edges };
  const { grid, clues, solution } = puzzleData(state.puzzle);
  if (!isSolved(grid, clues, edges)) return next;
  // 유일해가 보장되므로 규칙 판정 결과는 저장된 정답과 같아야 한다 (§2.3).
  // 개발 빌드에서만 확인하며, 프로덕션 번들에서는 이 분기가 제거된다.
  if (process.env.NODE_ENV !== "production") assertMatchesSolution(state.puzzle, edges, solution);
  return { ...pauseTimer(next, now), status: "cleared" };
}

/** 개발용 assert: 클리어된 보드의 선 배치 == 저장된 정답 (§2.3). 어긋나면 유일해 보장이 깨진 것 */
export function assertMatchesSolution(
  puzzle: Puzzle,
  edges: EdgeStates,
  solution: EdgeStates,
): void {
  if (!sameLines(edges, solution)) {
    throw new Error(
      `[slitherlink] 클리어한 보드가 저장된 정답과 다릅니다: ${puzzle.id} (유일해 보장 위반)`,
    );
  }
}

/**
 * 정답 확인 (§3.5): 플레이어 표시를 지우고 정답 선만 남긴 뒤 `revealed`, 타이머 정지.
 * `playing`이 아니면 그대로 돌려준다.
 */
export function revealSolution(state: GameState, now: number): GameState {
  if (state.status !== "playing") return state;
  return {
    ...pauseTimer(state, now),
    edges: puzzleData(state.puzzle).solution.slice(),
    status: "revealed",
  };
}

/**
 * 현재 퍼즐 초기화 (§3.6): 같은 퍼즐로 선·X를 모두 지우고 타이머를 0으로.
 * 타이머가 돌고 있었으면 0부터 다시 돈다. 통계 플래그는 유지한다. `playing`이 아니면 그대로.
 */
export function resetGame(state: GameState, now: number): GameState {
  if (state.status !== "playing") return state;
  return {
    ...state,
    edges: createEdgeStates(puzzleData(state.puzzle).grid),
    elapsedMs: 0,
    timerStartedAt: state.timerStartedAt == null ? null : now,
  };
}

/**
 * 다시 풀기 (§3.11): 종료된(`cleared`/`revealed`) 퍼즐을 같은 퍼즐로 처음부터.
 * 변 상태(정답 선 포함)를 비우고 경과 0, `playing`, 타이머 시작.
 * 새 시도이므로 통계 플래그를 되돌린다(첫 입력 시 플레이 +1, 클리어 시 클리어 +1, §12.2).
 * `playing`이면 그대로 돌려준다(진행 중 퍼즐은 초기화 §3.6을 쓴다).
 */
export function replayGame(state: GameState, now: number): GameState {
  if (state.status === "playing") return state;
  return createGame(state.puzzle, now);
}

// ---------------------------------------------------------------------------
// 직렬화 (§11.2 current)

/** `slitherlink:v1:current`에 저장하는 형식 */
export interface SavedGame {
  puzzle: Puzzle;
  /** 0/1/2 문자열, 가로 변 → 세로 변 (§4.1) */
  edges: string;
  elapsedMs: number;
  status: PuzzleStatus;
  playCounted: boolean;
  clearCounted: boolean;
}

export function serializeGame(state: GameState, now: number): SavedGame {
  return {
    puzzle: state.puzzle,
    edges: stringifyEdges(state.edges),
    elapsedMs: Math.round(elapsedAt(state, now)),
    status: state.status,
    playCounted: state.playCounted,
    clearCounted: state.clearCounted,
  };
}

/**
 * 저장 데이터 → 게임 상태. 형식이 하나라도 어긋나면 손상으로 보고 null.
 * 복원된 상태의 타이머는 멈춰 있다. `playing`이면 호출하는 쪽에서 resumeTimer로 재개한다(§11.4).
 */
export function parseSavedGame(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const puzzle = parsePuzzle(value.puzzle);
  if (!puzzle) return null;
  const { status, elapsedMs, playCounted, clearCounted } = value;
  if (status !== "playing" && status !== "cleared" && status !== "revealed") return null;
  if (typeof elapsedMs !== "number" || !Number.isFinite(elapsedMs) || elapsedMs < 0) return null;
  if (typeof playCounted !== "boolean" || typeof clearCounted !== "boolean") return null;
  if (typeof value.edges !== "string") return null;

  const { grid, clues, solution } = puzzleData(puzzle);
  let edges: EdgeStates;
  try {
    edges = parseEdges(value.edges, grid);
  } catch {
    return null;
  }
  // 종료 상태는 보드가 그 상태와 맞아야 한다. 정답을 본 퍼즐이 새로고침으로 다시 열리지 않도록
  // revealed는 정답 선과 같아야 하고, cleared는 규칙상 풀린 보드여야 한다.
  if (status === "cleared" && !isSolved(grid, clues, edges)) return null;
  if (status === "revealed" && !sameLines(edges, solution)) return null;

  return {
    puzzle,
    edges,
    status,
    elapsedMs,
    timerStartedAt: null,
    playCounted,
    clearCounted,
  };
}

/**
 * 퍼즐 JSON(§4.3) 검증. 지원 크기(SIZES)의 정사각형만, 힌트·정답 문자열 형식,
 * 그리고 정답이 실제로 그 힌트의 클리어 조건을 만족하는지까지 확인한다.
 */
export function parsePuzzle(value: unknown): Puzzle | null {
  if (!isRecord(value)) return null;
  const { id, rows, cols, difficulty, clues, solution, seed, generatorVersion } = value;
  if (typeof id !== "string" || id === "") return null;
  if (typeof rows !== "number" || rows !== cols) return null;
  if (!SIZES.some((s) => s.n === rows)) return null;
  if (!isDifficulty(difficulty)) return null;
  if (!Array.isArray(clues) || !clues.every((line) => typeof line === "string")) return null;
  if (typeof solution !== "string") return null;
  if (typeof seed !== "number" || !Number.isFinite(seed)) return null;
  if (typeof generatorVersion !== "number" || !Number.isInteger(generatorVersion)) return null;

  const puzzle: Puzzle = {
    id,
    rows,
    cols: rows,
    difficulty,
    clues: [...clues],
    solution,
    seed,
    generatorVersion,
  };
  try {
    const { grid, clues: parsed, solution: sol } = puzzleData(puzzle);
    if (!isSolved(grid, parsed, sol)) return null;
  } catch {
    return null;
  }
  return puzzle;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
