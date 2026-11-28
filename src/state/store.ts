// 게임 상태 store (AGENTS.md §11.2). 모듈 단위 단일 store이며 React에서는
// useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)로 구독한다.
// 상태 전이는 game.ts의 순수 함수가 맡고, 이 모듈은 현재 값 보관과 구독 알림만 한다.
//
// 경과 시간은 매 순간 바뀌므로 스냅샷에 넣지 않는다. 화면은 getElapsedMs()를 주기적으로 읽는다.
//
// 저장 시점 (§11.3)
// - 변 상태 변경: 300ms 디바운스
// - 상태 전이(클리어·정답 확인·초기화·새 퍼즐)·타이머 정지·설정 변경: 즉시
// - 경과 시간: startAutoSave()가 몇 초 간격 + visibilitychange(숨김)·pagehide 때 저장

import {
  DEFAULT_SETTINGS,
  createGame,
  elapsedAt,
  pauseTimer as pauseTimerOf,
  resetGame,
  resumeTimer as resumeTimerOf,
  revealSolution,
  tapEdge,
  type GameState,
  type InputMode,
  type Settings,
  serializeGame,
} from "./game";
import { STORAGE_KEYS, writeJSON } from "./storage";
import type { Puzzle } from "@/core/types";

/** 변 상태 변경 저장 디바운스 (§11.3) */
export const EDGE_SAVE_DEBOUNCE_MS = 300;
/** 경과 시간 주기 저장 간격 (§11.3) */
export const ELAPSED_SAVE_INTERVAL_MS = 5000;

export interface StoreSnapshot {
  /** 현재 퍼즐. 첫 퍼즐을 불러오기 전에는 null */
  readonly game: GameState | null;
  readonly settings: Settings;
}

const SERVER_SNAPSHOT: StoreSnapshot = { game: null, settings: DEFAULT_SETTINGS };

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
  setSnapshot({ ...snapshot, game: createGame(puzzle, now) });
  saveCurrentNow(now);
}

/** 변 탭 (§3.1). 현재 입력 모드를 쓴다. `playing`일 때만 동작 */
export function tap(edge: number, now = Date.now()): void {
  if (!updateGame((g) => tapEdge(g, edge, snapshot.settings.mode, now))) return;
  // 이 탭으로 클리어됐으면 즉시, 아니면 디바운스 저장
  if (snapshot.game?.status === "playing") scheduleSave();
  else saveCurrentNow(now);
}

/** 정답 확인 (§3.5) */
export function reveal(now = Date.now()): void {
  if (updateGame((g) => revealSolution(g, now))) saveCurrentNow(now);
}

/** 현재 퍼즐 초기화 (§3.6) */
export function reset(now = Date.now()): void {
  if (updateGame((g) => resetGame(g, now))) saveCurrentNow(now);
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

/** 테스트 전용: store를 초기 상태로 되돌린다 */
export function resetStoreForTests(): void {
  cancelScheduledSave();
  snapshot = SERVER_SNAPSHOT;
  listeners.clear();
}
