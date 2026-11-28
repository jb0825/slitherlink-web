// 새 문제 요청 (AGENTS.md §5.4, t8-2). React와 무관한 작은 상태 기계라 단위 테스트로 검증한다.
//
// - 요청은 한 번에 하나: 새 요청이 오면 이전 요청을 취소(abort)하고, 늦게 도착한 이전 결과는 버린다
// - 취소(cancel): 진행 중인 요청을 abort하고 idle로. 현재 퍼즐은 그대로 둔다
//   런타임 생성 중이면 supply → client가 Worker를 terminate한다(§5.4)
// - 실패: abort가 아닌 오류만 error 상태로 알린다

import type { Difficulty, Puzzle } from "@/core/types";
import { isAbortError } from "@/worker/client";

export type RequestState =
  | { readonly kind: "idle" }
  | {
      readonly kind: "loading";
      /** 요청마다 늘어나는 번호. 로딩 표시(취소 버튼 지연)를 요청 단위로 다시 시작하는 데 쓴다 */
      readonly id: number;
      readonly size: number;
      readonly difficulty: Difficulty;
    }
  | { readonly kind: "error"; readonly message: string };

export const IDLE: RequestState = { kind: "idle" };

export type RequestProvider = (
  size: number,
  difficulty: Difficulty,
  options: { signal: AbortSignal },
) => Promise<Puzzle>;

export interface PuzzleRequester {
  request(size: number, difficulty: Difficulty): Promise<void>;
  cancel(): void;
  getState(): RequestState;
}

export function createPuzzleRequester({
  provide,
  onPuzzle,
  onChange,
}: {
  provide: RequestProvider;
  /** 요청한 퍼즐이 도착했을 때 (취소·대체된 요청의 결과는 부르지 않는다) */
  onPuzzle: (puzzle: Puzzle, size: number, difficulty: Difficulty) => void;
  onChange: (state: RequestState) => void;
}): PuzzleRequester {
  let state: RequestState = IDLE;
  let current: AbortController | null = null;
  let nextId = 1;

  const set = (next: RequestState) => {
    state = next;
    onChange(next);
  };

  return {
    async request(size, difficulty) {
      current?.abort();
      const controller = new AbortController();
      current = controller;
      set({ kind: "loading", id: nextId++, size, difficulty });
      try {
        const puzzle = await provide(size, difficulty, { signal: controller.signal });
        if (current !== controller) return; // 취소됐거나 다른 요청으로 대체됨
        current = null;
        onPuzzle(puzzle, size, difficulty);
        set(IDLE);
      } catch (err) {
        if (current !== controller) return;
        current = null;
        set(isAbortError(err) ? IDLE : { kind: "error", message: errorMessage(err) });
      }
    },
    cancel() {
      const controller = current;
      if (!controller) return;
      current = null;
      controller.abort();
      set(IDLE);
    },
    getState: () => state,
  };
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
