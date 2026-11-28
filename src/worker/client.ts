// 생성 Worker 메인 스레드 래퍼 (AGENTS.md §5.4, §7.1.1).
//
// - Promise 기반: generate(size, difficulty, seed, { signal }) → GenerateSuccess
// - 취소: AbortSignal. 실행 중인 요청을 취소하면 Worker를 terminate()하고 다음 요청 때 새로 만든다
//   (생성은 Worker 안에서 동기로 돌아 취소 메시지를 받을 수 없다 — protocol.ts 참고).
//   아직 보내지 않은 요청을 취소하면 대기열에서 빼기만 한다.
// - 요청은 한 번에 하나씩 Worker로 보낸다. 생성은 CPU를 다 쓰므로 동시에 보내도 빨라지지 않고,
//   하나씩 보내야 취소 시 다른 요청을 잃지 않는다.
// - Worker는 첫 요청 때 만든다. 서버 렌더(정적 export 빌드) 중에는 generate를 부르지 않아야 한다.

import type { Difficulty } from "@/core/types";
import type { GenerateRequest, GenerateResponse, GenerateSuccess } from "./protocol";

/** client가 쓰는 Worker 기능만 모은 것 (테스트에서 가짜로 바꿔 끼운다) */
export interface WorkerLike {
  onmessage: ((event: MessageEvent<GenerateResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(message: GenerateRequest): void;
  terminate(): void;
}

export type WorkerFactory = () => WorkerLike;

/** 실제 Worker. 번들러가 Worker 파일을 따로 묶을 수 있게 new URL(..., import.meta.url) 형태를 지킨다 */
export const createBrowserWorker: WorkerFactory = () => {
  if (typeof Worker === "undefined") {
    throw new Error("이 환경에서는 Web Worker를 사용할 수 없습니다");
  }
  return new Worker(new URL("./generator.worker.ts", import.meta.url), {
    type: "module",
  }) as unknown as WorkerLike;
};

export interface GenerateCallOptions {
  readonly signal?: AbortSignal;
}

export interface GeneratorClient {
  generate(
    size: number,
    difficulty: Difficulty,
    seed: number,
    options?: GenerateCallOptions,
  ): Promise<GenerateSuccess>;
  /** Worker를 닫고 남은 요청을 모두 취소한다 */
  dispose(): void;
}

interface Job {
  readonly request: GenerateRequest;
  readonly resolve: (value: GenerateSuccess) => void;
  readonly reject: (reason: unknown) => void;
  readonly signal?: AbortSignal;
  readonly onAbort: () => void;
}

function abortReason(signal?: AbortSignal): unknown {
  return signal?.reason ?? new DOMException("생성이 취소되었습니다", "AbortError");
}

/** 취소로 끝난 요청인지 */
export function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

export function createGeneratorClient(
  factory: WorkerFactory = createBrowserWorker,
): GeneratorClient {
  let worker: WorkerLike | null = null;
  let running: Job | null = null;
  const queue: Job[] = [];
  let nextId = 1;
  let disposed = false;

  const finish = (job: Job) => {
    job.signal?.removeEventListener("abort", job.onAbort);
    if (running === job) running = null;
  };

  const killWorker = () => {
    worker?.terminate();
    worker = null;
  };

  const getWorker = (): WorkerLike => {
    if (worker) return worker;
    const w = factory();
    w.onmessage = (event) => {
      const job = running;
      if (!job || event.data.id !== job.request.id) return; // 취소된 요청의 늦은 응답
      finish(job);
      if (event.data.type === "result") job.resolve(event.data);
      else job.reject(new Error(event.data.message));
      pump();
    };
    w.onerror = (event) => {
      const job = running;
      killWorker();
      if (job) {
        finish(job);
        job.reject(new Error(event.message || "생성 Worker 오류"));
      }
      pump();
    };
    worker = w;
    return w;
  };

  const pump = () => {
    if (running || disposed) return;
    const job = queue.shift();
    if (!job) return;
    running = job;
    try {
      getWorker().postMessage(job.request);
    } catch (err) {
      finish(job);
      job.reject(err);
      pump();
    }
  };

  const cancel = (job: Job, reason: unknown) => {
    if (running === job) {
      killWorker();
      finish(job);
    } else {
      const i = queue.indexOf(job);
      if (i < 0) return; // 이미 끝남
      queue.splice(i, 1);
      finish(job);
    }
    job.reject(reason);
    pump();
  };

  return {
    generate(size, difficulty, seed, options = {}) {
      const { signal } = options;
      if (disposed) return Promise.reject(new Error("이미 닫힌 생성기입니다"));
      if (signal?.aborted) return Promise.reject(abortReason(signal));
      return new Promise<GenerateSuccess>((resolve, reject) => {
        const job: Job = {
          request: { type: "generate", id: nextId++, size, difficulty, seed },
          resolve,
          reject,
          signal,
          onAbort: () => cancel(job, abortReason(signal)),
        };
        signal?.addEventListener("abort", job.onAbort, { once: true });
        queue.push(job);
        pump();
      });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      const reason = new DOMException("생성기가 닫혔습니다", "AbortError");
      const jobs = running ? [running, ...queue] : [...queue];
      queue.length = 0;
      killWorker();
      for (const job of jobs) {
        finish(job);
        job.reject(reason);
      }
    },
  };
}
