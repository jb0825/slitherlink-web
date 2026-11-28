import { describe, expect, it } from "vitest";
import { createGeneratorClient, isAbortError, type WorkerLike } from "@/worker/client";
import type { GenerateRequest, GenerateResponse } from "@/worker/protocol";
import type { Puzzle } from "@/core/types";

/** 요청을 받아 두기만 하고, 테스트가 respond()로 응답을 보내는 가짜 Worker */
class FakeWorker implements WorkerLike {
  onmessage: WorkerLike["onmessage"] = null;
  onerror: WorkerLike["onerror"] = null;
  received: GenerateRequest[] = [];
  terminated = false;
  postMessage(message: GenerateRequest) {
    this.received.push(message);
  }
  terminate() {
    this.terminated = true;
  }
  respond(data: GenerateResponse) {
    this.onmessage?.({ data } as MessageEvent<GenerateResponse>);
  }
  fail(message: string) {
    this.onerror?.({ message } as ErrorEvent);
  }
  last(): GenerateRequest {
    return this.received[this.received.length - 1];
  }
}

const fakePuzzle = (id: string): Puzzle => ({
  id,
  rows: 5,
  cols: 5,
  difficulty: "easy",
  clues: [],
  solution: "",
  seed: 0,
  generatorVersion: 1,
});

function setup() {
  const workers: FakeWorker[] = [];
  const client = createGeneratorClient(() => {
    const w = new FakeWorker();
    workers.push(w);
    return w;
  });
  return { client, workers };
}

const ok = (id: number, pid = `p${id}`): GenerateResponse => ({
  type: "result",
  id,
  puzzle: fakePuzzle(pid),
  elapsedMs: 1,
  attempts: 1,
});

describe("생성 Worker 래퍼 (t4-1)", () => {
  it("첫 요청 때 Worker를 만들고 응답으로 resolve", async () => {
    const { client, workers } = setup();
    expect(workers).toHaveLength(0);
    const p = client.generate(5, "easy", 9);
    expect(workers).toHaveLength(1);
    const req = workers[0].last();
    expect(req).toMatchObject({ type: "generate", size: 5, difficulty: "easy", seed: 9 });
    workers[0].respond(ok(req.id));
    await expect(p).resolves.toMatchObject({ puzzle: { id: `p${req.id}` } });
  });

  it("요청은 하나씩 보낸다 — 앞 요청이 끝나야 다음을 보냄", async () => {
    const { client, workers } = setup();
    const a = client.generate(5, "easy", 1);
    const b = client.generate(7, "hard", 2);
    const w = workers[0];
    expect(w.received).toHaveLength(1);
    w.respond(ok(w.received[0].id));
    await a;
    expect(w.received).toHaveLength(2);
    expect(w.received[1]).toMatchObject({ size: 7, difficulty: "hard", seed: 2 });
    w.respond(ok(w.received[1].id));
    await expect(b).resolves.toBeDefined();
  });

  it("Worker의 error 응답 → reject", async () => {
    const { client, workers } = setup();
    const p = client.generate(5, "easy", 1);
    workers[0].respond({ type: "error", id: workers[0].last().id, message: "실패" });
    await expect(p).rejects.toThrow("실패");
  });

  it("실행 중 요청 취소 → AbortError, Worker terminate, 다음 요청은 새 Worker로", async () => {
    const { client, workers } = setup();
    const ctrl = new AbortController();
    const a = client.generate(10, "hard", 1, { signal: ctrl.signal });
    const b = client.generate(5, "easy", 2);
    ctrl.abort();
    await expect(a).rejects.toSatisfy(isAbortError);
    expect(workers[0].terminated).toBe(true);
    expect(workers).toHaveLength(2);
    const req = workers[1].last();
    expect(req).toMatchObject({ seed: 2 });
    // 죽은 Worker의 늦은 응답은 무시된다
    workers[0].respond(ok(workers[0].received[0].id, "stale"));
    workers[1].respond(ok(req.id));
    await expect(b).resolves.toMatchObject({ puzzle: { id: `p${req.id}` } });
  });

  it("대기 중 요청 취소 → 대기열에서만 빠지고 Worker는 그대로", async () => {
    const { client, workers } = setup();
    const ctrl = new AbortController();
    const a = client.generate(5, "easy", 1);
    const b = client.generate(5, "easy", 2, { signal: ctrl.signal });
    ctrl.abort();
    await expect(b).rejects.toSatisfy(isAbortError);
    expect(workers[0].terminated).toBe(false);
    workers[0].respond(ok(workers[0].last().id));
    await a;
    expect(workers[0].received).toHaveLength(1);
  });

  it("이미 취소된 signal → 바로 reject, Worker를 만들지 않음", async () => {
    const { client, workers } = setup();
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(client.generate(5, "easy", 1, { signal: ctrl.signal })).rejects.toSatisfy(
      isAbortError,
    );
    expect(workers).toHaveLength(0);
  });

  it("끝난 요청의 signal을 나중에 abort해도 영향 없음", async () => {
    const { client, workers } = setup();
    const ctrl = new AbortController();
    const p = client.generate(5, "easy", 1, { signal: ctrl.signal });
    workers[0].respond(ok(workers[0].last().id));
    await p;
    ctrl.abort();
    expect(workers[0].terminated).toBe(false);
  });

  it("Worker 오류 이벤트 → 실행 중 요청 reject, 다음 요청은 새 Worker", async () => {
    const { client, workers } = setup();
    const a = client.generate(5, "easy", 1);
    const b = client.generate(5, "easy", 2);
    workers[0].fail("로드 실패");
    await expect(a).rejects.toThrow("로드 실패");
    expect(workers[0].terminated).toBe(true);
    expect(workers).toHaveLength(2);
    workers[1].respond(ok(workers[1].last().id));
    await expect(b).resolves.toBeDefined();
  });

  it("Worker 생성 실패 → reject", async () => {
    const client = createGeneratorClient(() => {
      throw new Error("Worker 없음");
    });
    await expect(client.generate(5, "easy", 1)).rejects.toThrow("Worker 없음");
  });

  it("dispose → 남은 요청 모두 AbortError, 이후 요청은 reject", async () => {
    const { client, workers } = setup();
    const a = client.generate(5, "easy", 1);
    const b = client.generate(5, "easy", 2);
    client.dispose();
    client.dispose();
    await expect(a).rejects.toSatisfy(isAbortError);
    await expect(b).rejects.toSatisfy(isAbortError);
    expect(workers[0].terminated).toBe(true);
    await expect(client.generate(5, "easy", 3)).rejects.toThrow("닫힌");
  });

  it("isAbortError는 AbortError만 참", () => {
    expect(isAbortError(new DOMException("x", "AbortError"))).toBe(true);
    expect(isAbortError(new Error("x"))).toBe(false);
  });
});
