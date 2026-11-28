// 게임 상태 store (AGENTS.md §11.2). 모듈 단위 단일 store이며 React에서는
// useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)로 구독한다.
// 상태 전이는 game.ts의 순수 함수가 맡고, 이 모듈은 현재 값 보관과 구독 알림만 한다.
//
// 경과 시간은 매 순간 바뀌므로 스냅샷에 넣지 않는다. 화면은 getElapsedMs()를 주기적으로 읽는다.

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
} from "./game";
import type { Puzzle } from "@/core/types";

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
// 액션

/** 현재 경과 시간(ms). 퍼즐이 없으면 0 */
export function getElapsedMs(now = Date.now()): number {
  return snapshot.game ? elapsedAt(snapshot.game, now) : 0;
}

/** 새 퍼즐로 교체하고 바로 시작한다 */
export function startPuzzle(puzzle: Puzzle, now = Date.now()): void {
  setSnapshot({ ...snapshot, game: createGame(puzzle, now) });
}

/** 변 탭 (§3.1). 현재 입력 모드를 쓴다. `playing`일 때만 동작 */
export function tap(edge: number, now = Date.now()): void {
  updateGame((g) => tapEdge(g, edge, snapshot.settings.mode, now));
}

/** 정답 확인 (§3.5) */
export function reveal(now = Date.now()): void {
  updateGame((g) => revealSolution(g, now));
}

/** 현재 퍼즐 초기화 (§3.6) */
export function reset(now = Date.now()): void {
  updateGame((g) => resetGame(g, now));
}

export function pauseTimer(now = Date.now()): void {
  updateGame((g) => pauseTimerOf(g, now));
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
}

export function setMode(mode: InputMode): void {
  updateSettings({ mode });
}

/** 테스트 전용: store를 초기 상태로 되돌린다 */
export function resetStoreForTests(): void {
  snapshot = SERVER_SNAPSHOT;
  listeners.clear();
}
