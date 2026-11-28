// 게임 상태 store (AGENTS.md §11.2). 모듈 단위 단일 store이며 React에서는
// useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)로 구독한다.
// 상태 전이는 game.ts의 순수 함수가 맡고, 이 모듈은 현재 값 보관과 구독 알림만 한다.
//
// 경과 시간은 매 순간 바뀌므로 스냅샷에 넣지 않는다. 화면은 getElapsedMs()를 주기적으로 읽는다.
//
// 저장 시점 (§11.3)
// - 변 상태 변경: 300ms 디바운스
// - 상태 전이(클리어·정답 확인·초기화·다시 풀기·새 퍼즐)·타이머 정지·설정 변경: 즉시
// - 되돌리기(§3.12): 변 상태 변경과 같다(디바운스, 클리어·통계 변화가 있으면 즉시)
// - 경과 시간: startAutoSave()가 몇 초 간격 + visibilitychange(숨김)·pagehide 때 저장

import {
  DEFAULT_SETTINGS,
  applyStats,
  createGame,
  elapsedAt,
  pauseTimer as pauseTimerOf,
  replayGame,
  resetGame,
  resumeTimer as resumeTimerOf,
  revealSolution,
  tapEdge,
  undoStep,
  type GameState,
  type InputMode,
  type Settings,
  serializeGame,
  parseSavedGame,
  parseSettings,
} from "./game";
import { EMPTY_HISTORY, diffEdges, push, undo as popHistory, type History } from "./history";
import { STORAGE_KEYS, purgeOtherVersions, readJSON, writeJSON } from "./storage";
import { emptyStats, parseStats, type Stats } from "@/core/stats";
import type { Difficulty, EdgeState, Puzzle } from "@/core/types";

/** 변 상태 변경 저장 디바운스 (§11.3) */
export const EDGE_SAVE_DEBOUNCE_MS = 300;
/** 경과 시간 주기 저장 간격 (§11.3) */
export const ELAPSED_SAVE_INTERVAL_MS = 5000;

export interface StoreSnapshot {
  /** 현재 퍼즐. 첫 퍼즐을 불러오기 전에는 null */
  readonly game: GameState | null;
  readonly settings: Settings;
  /** 플레이·클리어 횟수 (§12) */
  readonly stats: Stats;
  /** 되돌리기 이력 (§3.12). 메모리에만 두고 새 퍼즐·다시 풀기·복원 때 비운다 */
  readonly history: History;
}

const SERVER_SNAPSHOT: StoreSnapshot = {
  game: null,
  settings: DEFAULT_SETTINGS,
  stats: emptyStats(),
  history: EMPTY_HISTORY,
};

let snapshot: StoreSnapshot = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();

export function getSnapshot(): StoreSnapshot {
  return snapshot;
}

/** 서버 렌더·하이드레이션 중 스냅샷. 항상 같은 객체다 */
export function getServerSnapshot(): StoreSnapshot {
  return SERVER_SNAPSHOT;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setSnapshot(next: StoreSnapshot): void {
  if (next === snapshot) return;
  snapshot = next;
  for (const l of listeners) l();
}

/** 게임 상태를 바꾼다. 변화가 없으면(같은 객체) 아무 것도 하지 않고 false */
function updateGame(fn: (game: GameState) => GameState): boolean {
  const game = snapshot.game;
  if (!game) return false;
  const next = fn(game);
  if (next === game) return false;
  setSnapshot({ ...snapshot, game: next });
  return true;
}

// ---------------------------------------------------------------------------
// 저장

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function cancelScheduledSave(): void {
  if (saveTimer != null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
}

/** 현재 퍼즐을 즉시 저장한다. 대기 중인 디바운스 저장은 취소한다 */
export function saveCurrentNow(now = Date.now()): void {
  cancelScheduledSave();
  const game = snapshot.game;
  if (game) writeJSON(STORAGE_KEYS.current, serializeGame(game, now));
}

function scheduleSave(): void {
  cancelScheduledSave();
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveCurrentNow();
  }, EDGE_SAVE_DEBOUNCE_MS);
}

function saveStatsNow(): void {
  writeJSON(STORAGE_KEYS.stats, snapshot.stats);
}

function saveSettingsNow(): void {
  writeJSON(STORAGE_KEYS.settings, snapshot.settings);
}

/** 자동 저장이 듣는 브라우저 이벤트 대상 (테스트에서 바꿔 끼운다) */
export interface AutoSaveEnv {
  readonly window: Pick<EventTarget, "addEventListener" | "removeEventListener">;
  readonly document: Pick<EventTarget, "addEventListener" | "removeEventListener"> & {
    readonly visibilityState: DocumentVisibilityState;
  };
}

/**
 * 경과 시간 자동 저장을 시작한다 (클라이언트에서 한 번, useEffect 안에서 호출).
 * - 타이머가 도는 동안 ELAPSED_SAVE_INTERVAL_MS마다 저장
 * - 탭이 숨겨질 때(visibilitychange)·페이지를 떠날 때(pagehide) 즉시 저장
 * 돌려준 함수를 호출하면 멈춘다. 대기 중인 디바운스 저장도 이때 바로 기록한다.
 */
export function startAutoSave(env?: AutoSaveEnv): () => void {
  const { window: win, document: doc } = env ?? { window, document };
  const interval = setInterval(() => {
    if (snapshot.game?.timerStartedAt != null) saveCurrentNow();
  }, ELAPSED_SAVE_INTERVAL_MS);
  const onVisibility = () => {
    if (doc.visibilityState === "hidden") saveCurrentNow();
  };
  const onPageHide = () => saveCurrentNow();
  doc.addEventListener("visibilitychange", onVisibility);
  win.addEventListener("pagehide", onPageHide);
  return () => {
    clearInterval(interval);
    doc.removeEventListener("visibilitychange", onVisibility);
    win.removeEventListener("pagehide", onPageHide);
    if (saveTimer != null) saveCurrentNow();
  };
}

// ---------------------------------------------------------------------------
// 액션

/** 현재 경과 시간(ms). 퍼즐이 없으면 0 */
export function getElapsedMs(now = Date.now()): number {
  return snapshot.game ? elapsedAt(snapshot.game, now) : 0;
}

/** 새 퍼즐로 교체하고 바로 시작한다 */
export function startPuzzle(puzzle: Puzzle, now = Date.now()): void {
  setSnapshot({ ...snapshot, game: createGame(puzzle, now), history: EMPTY_HISTORY });
  saveCurrentNow(now);
}

/**
 * 변 탭 (§3.1). 현재 입력 모드를 쓴다. `playing`일 때만 동작.
 * 통계(§12.2)도 여기서 반영한다: 첫 입력이면 플레이 +1, 클리어면 클리어 +1.
 */
export function tap(edge: number, now = Date.now()): void {
  const game = snapshot.game;
  if (!game) return;
  const tapped = tapEdge(game, edge, snapshot.settings.mode, now);
  if (tapped === game) return;
  commitEdit(tapped, push(snapshot.history, [{ edge, from: game.edges[edge] as EdgeState }]), now);
}

/** 되돌리기 (§3.12). `playing`이고 이력이 있을 때만. 경과 시간은 그대로 둔다 */
export function undo(now = Date.now()): void {
  const game = snapshot.game;
  const popped = popHistory(snapshot.history);
  if (!game || !popped) return;
  const undone = undoStep(game, popped.step, now);
  if (undone === game) return;
  commitEdit(undone, popped.history, now);
}

/** 되돌릴 수 있는가: 진행 중이고 이력이 남아 있음 */
export function canUndo(snap: StoreSnapshot): boolean {
  return snap.game?.status === "playing" && snap.history != null;
}

/**
 * 플레이어 입력(탭·되돌리기)으로 바뀐 보드를 반영한다. 통계(§12.2)도 함께: 첫 입력이면 플레이 +1, 클리어면 클리어 +1.
 * 종료되면 이력은 더 쓸 수 없으므로 비운다.
 */
function commitEdit(edited: GameState, history: History, now: number): void {
  const counted = applyStats(edited, snapshot.stats);
  setSnapshot({
    ...snapshot,
    game: counted.game,
    stats: counted.stats,
    history: counted.game.status === "playing" ? history : EMPTY_HISTORY,
  });
  // 통계가 바뀌었으면 플래그를 담은 현재 퍼즐과 통계를 같은 시점에 즉시 저장한다(중복 집계 방지).
  // 클리어도 즉시, 그 밖의 입력은 디바운스 저장
  if (counted.changed || counted.game.status !== "playing") {
    saveCurrentNow(now);
    if (counted.changed) saveStatsNow();
  } else {
    scheduleSave();
  }
}

/** 정답 확인 (§3.5) */
export function reveal(now = Date.now()): void {
  if (updateGame((g) => revealSolution(g, now))) {
    setSnapshot({ ...snapshot, history: EMPTY_HISTORY });
    saveCurrentNow(now);
  }
}

/** 현재 퍼즐 초기화 (§3.6). 초기화 직전의 선·X를 되돌리기 한 단계로 기록한다 (§3.12) */
export function reset(now = Date.now()): void {
  const game = snapshot.game;
  if (!game) return;
  const next = resetGame(game, now);
  if (next === game) return;
  setSnapshot({
    ...snapshot,
    game: next,
    history: push(snapshot.history, diffEdges(game.edges, next.edges)),
  });
  saveCurrentNow(now);
}

/** 종료된 퍼즐 다시 풀기 (§3.11). 입력 모드(설정)는 그대로 둔다 */
export function replay(now = Date.now()): void {
  if (updateGame((g) => replayGame(g, now))) {
    setSnapshot({ ...snapshot, history: EMPTY_HISTORY });
    saveCurrentNow(now);
  }
}

export function pauseTimer(now = Date.now()): void {
  if (updateGame((g) => pauseTimerOf(g, now))) saveCurrentNow(now);
}

export function resumeTimer(now = Date.now()): void {
  updateGame((g) => resumeTimerOf(g, now));
}

/** 마지막 크기·난이도·입력 모드 변경 */
export function updateSettings(patch: Partial<Settings>): void {
  const next = { ...snapshot.settings, ...patch };
  const cur = snapshot.settings;
  if (next.size === cur.size && next.difficulty === cur.difficulty && next.mode === cur.mode) {
    return;
  }
  setSnapshot({ ...snapshot, settings: next });
  saveSettingsNow();
}

export function setMode(mode: InputMode): void {
  updateSettings({ mode });
}

// ---------------------------------------------------------------------------
// 복원 (§11.4)

/**
 * 새 퍼즐 공급자. 유일해가 검증된 퍼즐만 돌려줘야 한다(§5.1).
 * 앱에서는 supply.ts의 getPuzzleSupply().provide(묶음 → 소진 시 Worker 생성)를 넘긴다.
 */
export type PuzzleProvider = (size: number, difficulty: Difficulty) => Promise<Puzzle>;

export type InitResult = "restored" | "new";

let initPromise: Promise<InitResult> | null = null;

/**
 * 앱 시작 시 한 번 호출한다 (클라이언트 전용). 여러 번 불러도 첫 호출의 결과를 공유한다.
 * - 다른 스키마 버전의 저장 데이터를 지운다
 * - 마지막 설정(없거나 손상이면 기본값)을 불러온다
 * - 저장된 퍼즐이 있으면 그대로 복원한다. `playing`이면 타이머를 재개하고,
 *   `cleared`/`revealed`면 종료된 상태 그대로 둔다(다시 풀려면 "다시 풀기" 버튼, §3.11)
 * - 저장된 퍼즐이 없거나 손상됐으면 마지막 설정으로 새 퍼즐을 받아 시작한다
 */
export function initGame(provide: PuzzleProvider): Promise<InitResult> {
  initPromise ??= (async () => {
    purgeOtherVersions();
    const settings = readJSON(STORAGE_KEYS.settings, parseSettings) ?? snapshot.settings;
    const stats = readJSON(STORAGE_KEYS.stats, parseStats) ?? snapshot.stats;
    const saved = readJSON(STORAGE_KEYS.current, parseSavedGame);
    if (saved) {
      const now = Date.now();
      setSnapshot({ settings, stats, game: resumeTimerOf(saved, now), history: EMPTY_HISTORY });
      return "restored";
    }
    setSnapshot({ ...snapshot, settings, stats });
    try {
      startPuzzle(await provide(settings.size, settings.difficulty));
    } catch (err) {
      initPromise = null; // 공급 실패 시 다시 시도할 수 있게 한다
      throw err;
    }
    return "new";
  })();
  return initPromise;
}

/** 테스트 전용: store를 초기 상태로 되돌린다 */
export function resetStoreForTests(): void {
  cancelScheduledSave();
  initPromise = null;
  snapshot = SERVER_SNAPSHOT;
  listeners.clear();
}
