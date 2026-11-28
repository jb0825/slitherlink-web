// 생성 Worker 메시지 정의 (AGENTS.md §5.4).
//
// 메인 → Worker: GenerateRequest
// Worker → 메인: GenerateResponse (요청 id로 짝을 맞춘다)
//
// 취소: 생성은 Worker 안에서 동기로 돌기 때문에 생성 도중에는 메시지를 받을 수 없다.
// 그래서 취소 메시지를 보내는 대신, 메인 쪽 래퍼(client.ts)가 실행 중인 Worker를 terminate()하고
// 다음 요청 때 새 Worker를 만든다. 아직 보내지 않은 요청은 래퍼 대기열에서 빼기만 한다.

import { generatePuzzleDetailed } from "@/core/generator";
import { isDifficulty } from "@/core/config";
import type { Difficulty, Puzzle } from "@/core/types";

export interface GenerateRequest {
  readonly type: "generate";
  /** 요청 id. 응답에 그대로 돌려준다 */
  readonly id: number;
  readonly size: number;
  readonly difficulty: Difficulty;
  readonly seed: number;
}

export interface GenerateSuccess {
  readonly type: "result";
  readonly id: number;
  readonly puzzle: Puzzle;
  /** Worker 안에서 생성에 걸린 시간(ms) */
  readonly elapsedMs: number;
  /** 성공까지 만든 루프 수 */
  readonly attempts: number;
}

export interface GenerateFailure {
  readonly type: "error";
  readonly id: number;
  readonly message: string;
}

export type GenerateResponse = GenerateSuccess | GenerateFailure;

function isRequest(value: unknown): value is GenerateRequest {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    v.type === "generate" &&
    typeof v.id === "number" &&
    typeof v.size === "number" &&
    isDifficulty(v.difficulty) &&
    typeof v.seed === "number"
  );
}

/**
 * Worker가 받은 메시지 하나를 처리해 응답을 만든다. DOM·Worker 전역에 의존하지 않아 테스트에서 바로 부른다.
 * 응답으로 돌려주는 퍼즐은 generatePuzzle의 최종 검증(해 개수 == 1 등)을 통과한 것뿐이다(§5.1).
 */
export function handleMessage(data: unknown, now: () => number = Date.now): GenerateResponse {
  if (!isRequest(data)) {
    const id =
      typeof data === "object" && data !== null && typeof (data as { id?: unknown }).id === "number"
        ? (data as { id: number }).id
        : -1;
    return { type: "error", id, message: "잘못된 요청" };
  }
  const started = now();
  try {
    const { puzzle, stats } = generatePuzzleDetailed(data.size, data.difficulty, data.seed);
    return {
      type: "result",
      id: data.id,
      puzzle,
      elapsedMs: now() - started,
      attempts: stats.attempts,
    };
  } catch (err) {
    return {
      type: "error",
      id: data.id,
      message: err instanceof Error ? err.message : String(err),
    };
  }
}
