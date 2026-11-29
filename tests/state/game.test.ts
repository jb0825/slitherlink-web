import { describe, expect, it } from "vitest";
import { EdgeState } from "@/core/types";
import {
  DEFAULT_SETTINGS,
  createGame,
  elapsedAt,
  hasMarks,
  nextEdgeState,
  parsePuzzle,
  parseSavedGame,
  parseSettings,
  pauseTimer,
  replayGame,
  resetGame,
  resumeTimer,
  revealSolution,
  serializeGame,
  shouldConfirmLeave,
  tapEdge,
  type GameState,
} from "@/state/game";
import { makePuzzle, nonSolutionEdge, solutionEdges } from "./fixtures";

const T0 = 1_000_000;

function solve(state: GameState, now = T0): GameState {
  let s = state;
  for (const e of solutionEdges(state.puzzle)) s = tapEdge(s, e, "line", now);
  return s;
}

describe("설정", () => {
  it("기본값: 5×5, 쉬움, 선 모드", () => {
    expect(DEFAULT_SETTINGS).toEqual({ size: 5, difficulty: "easy", mode: "line" });
  });
  it("정상 값 왕복", () => {
    const s = { size: 10, difficulty: "hard", mode: "cross" };
    expect(parseSettings(s)).toEqual(s);
  });
  it("항목별로 잘못된 값만 기본값 (목록에 없는 크기 포함)", () => {
    expect(parseSettings({ size: 20, difficulty: "x", mode: "line" })).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ size: 7 })).toEqual({ ...DEFAULT_SETTINGS, size: 7 });
  });
  it.each([null, 1, "a", [1]])("객체가 아니면 손상(null): %s", (v) => {
    expect(parseSettings(v)).toBeNull();
  });
});

describe("입력 (§3.1)", () => {
  it("빈 변은 모드 표시, 표시된 변은 지움 (선↔X 직접 전환 없음)", () => {
    expect(nextEdgeState(EdgeState.Empty, "line")).toBe(EdgeState.Line);
    expect(nextEdgeState(EdgeState.Empty, "cross")).toBe(EdgeState.Cross);
    for (const mode of ["line", "cross"] as const) {
      expect(nextEdgeState(EdgeState.Line, mode)).toBe(EdgeState.Empty);
      expect(nextEdgeState(EdgeState.Cross, mode)).toBe(EdgeState.Empty);
    }
  });

  it("tapEdge는 새 상태를 만들고 원래 상태를 바꾸지 않는다", () => {
    const g = createGame(makePuzzle(), T0);
    const e = nonSolutionEdge(g.puzzle);
    const g1 = tapEdge(g, e, "cross", T0);
    expect(g1).not.toBe(g);
    expect(g.edges[e]).toBe(EdgeState.Empty);
    expect(g1.edges[e]).toBe(EdgeState.Cross);
    expect(hasMarks(g)).toBe(false);
    expect(hasMarks(g1)).toBe(true);
    expect(tapEdge(g1, e, "line", T0).edges[e]).toBe(EdgeState.Empty);
  });

  it("범위 밖 변은 무시", () => {
    const g = createGame(makePuzzle(), T0);
    expect(tapEdge(g, -1, "line", T0)).toBe(g);
    expect(tapEdge(g, g.edges.length, "line", T0)).toBe(g);
    expect(tapEdge(g, 1.5, "line", T0)).toBe(g);
  });

  it("정답 선을 모두 그으면 즉시 cleared, 타이머 정지, 이후 입력 잠금", () => {
    const g = solve(createGame(makePuzzle(), T0), T0 + 5000);
    expect(g.status).toBe("cleared");
    expect(g.timerStartedAt).toBeNull();
    expect(elapsedAt(g, T0 + 99_999)).toBe(5000);
    expect(tapEdge(g, 0, "line", T0 + 6000)).toBe(g);
  });

  it("X는 판정에 영향 없음: 정답 + X도 클리어", () => {
    let g = createGame(makePuzzle(), T0);
    g = tapEdge(g, nonSolutionEdge(g.puzzle), "cross", T0);
    expect(solve(g).status).toBe("cleared");
  });
});

describe("타이머", () => {
  it("일시정지·재개 시 경과 시간 누적", () => {
    let g = createGame(makePuzzle(), T0);
    expect(elapsedAt(g, T0 + 1000)).toBe(1000);
    g = pauseTimer(g, T0 + 1000);
    expect(pauseTimer(g, T0 + 2000)).toBe(g);
    expect(elapsedAt(g, T0 + 9000)).toBe(1000);
    g = resumeTimer(g, T0 + 9000);
    expect(resumeTimer(g, T0 + 9500)).toBe(g);
    expect(elapsedAt(g, T0 + 10_000)).toBe(2000);
  });
  it("시계가 뒤로 가도 음수가 되지 않는다", () => {
    expect(elapsedAt(createGame(makePuzzle(), T0), T0 - 500)).toBe(0);
  });
  it("종료된 퍼즐은 재개되지 않는다", () => {
    const g = revealSolution(createGame(makePuzzle(), T0), T0 + 10);
    expect(resumeTimer(g, T0 + 20)).toBe(g);
  });
});

describe("정답 확인 (§3.5)", () => {
  it("플레이어 표시를 지우고 정답 선만, revealed, 타이머 정지, 입력 잠금", () => {
    let g = createGame(makePuzzle(), T0);
    const x = nonSolutionEdge(g.puzzle);
    g = tapEdge(g, x, "cross", T0);
    g = revealSolution(g, T0 + 3000);
    expect(g.status).toBe("revealed");
    expect(g.edges[x]).toBe(EdgeState.Empty);
    for (const e of solutionEdges(g.puzzle)) expect(g.edges[e]).toBe(EdgeState.Line);
    expect(elapsedAt(g, T0 + 9000)).toBe(3000);
    expect(tapEdge(g, x, "line", T0)).toBe(g);
    expect(revealSolution(g, T0)).toBe(g);
    expect(resetGame(g, T0)).toBe(g);
  });
  it("cleared 퍼즐은 정답 확인 불가", () => {
    const g = solve(createGame(makePuzzle(), T0));
    expect(revealSolution(g, T0)).toBe(g);
  });
});

describe("초기화 (§3.6)", () => {
  it("선·X를 지우고 타이머 0부터, 플래그 유지", () => {
    let g = createGame(makePuzzle(), T0);
    g = tapEdge(g, 0, "line", T0);
    g = { ...g, playCounted: true };
    g = resetGame(g, T0 + 5000);
    expect(hasMarks(g)).toBe(false);
    expect(g.status).toBe("playing");
    expect(elapsedAt(g, T0 + 6000)).toBe(1000);
    expect(g.playCounted).toBe(true);
  });
  it("일시정지 중 초기화하면 멈춘 채 0", () => {
    const g = resetGame(pauseTimer(createGame(makePuzzle(), T0), T0 + 100), T0 + 200);
    expect(g.timerStartedAt).toBeNull();
    expect(elapsedAt(g, T0 + 9999)).toBe(0);
  });
  it("cleared 퍼즐은 초기화 불가", () => {
    const g = solve(createGame(makePuzzle(), T0));
    expect(resetGame(g, T0)).toBe(g);
  });
});

describe("다시 풀기 (§3.11)", () => {
  it("playing에서는 변화 없음", () => {
    const g = tapEdge(createGame(makePuzzle(), T0), 0, "line", T0);
    expect(replayGame(g, T0 + 10)).toBe(g);
  });
  it("cleared → 빈 보드, 경과 0부터 진행, playing, 통계 플래그 false", () => {
    const cleared = {
      ...solve(createGame(makePuzzle(), T0), T0 + 4000),
      playCounted: true,
      clearCounted: true,
    };
    expect(cleared.status).toBe("cleared");
    const g = replayGame(cleared, T0 + 9000);
    expect(g.puzzle).toBe(cleared.puzzle);
    expect(g.status).toBe("playing");
    expect(hasMarks(g)).toBe(false);
    expect(g.timerStartedAt).toBe(T0 + 9000);
    expect(elapsedAt(g, T0 + 10000)).toBe(1000);
    expect(g.playCounted).toBe(false);
    expect(g.clearCounted).toBe(false);
    // 다시 입력·클리어 가능
    expect(solve(g, T0 + 11000).status).toBe("cleared");
  });
  it("revealed → 정답 선을 지우고 다시 풀 수 있음, 원래 상태는 그대로", () => {
    const revealed = {
      ...revealSolution(createGame(makePuzzle(), T0), T0 + 100),
      playCounted: true,
    };
    const g = replayGame(revealed, T0 + 200);
    expect(g.status).toBe("playing");
    expect(hasMarks(g)).toBe(false);
    expect(g.playCounted).toBe(false);
    expect(revealed.status).toBe("revealed");
    expect(hasMarks(revealed)).toBe(true);
    expect(revealSolution(g, T0 + 300).status).toBe("revealed");
  });
});

describe("진행 중 새 게임 확인 (§3.7)", () => {
  it("입력이 없는 playing 퍼즐은 확인 없이 바꾼다", () => {
    expect(shouldConfirmLeave(null)).toBe(false);
    expect(shouldConfirmLeave(createGame(makePuzzle(), T0))).toBe(false);
  });
  it("선이나 X가 하나라도 있으면 확인한다", () => {
    const g = createGame(makePuzzle(), T0);
    expect(shouldConfirmLeave(tapEdge(g, 0, "line", T0))).toBe(true);
    expect(shouldConfirmLeave(tapEdge(g, 0, "cross", T0))).toBe(true);
  });
  it("모두 지우거나 초기화하면 다시 확인 없이 바꾼다", () => {
    const g = tapEdge(createGame(makePuzzle(), T0), 0, "line", T0);
    expect(shouldConfirmLeave(tapEdge(g, 0, "line", T0))).toBe(false);
    expect(shouldConfirmLeave(resetGame(g, T0))).toBe(false);
  });
  it("종료된 퍼즐(cleared·revealed)은 확인하지 않는다", () => {
    const g = createGame(makePuzzle(), T0);
    expect(shouldConfirmLeave(solve(g))).toBe(false);
    expect(shouldConfirmLeave(revealSolution(g, T0))).toBe(false);
  });
});

describe("직렬화 왕복 (§11.2)", () => {
  const roundTrip = (g: GameState, now: number) =>
    parseSavedGame(JSON.parse(JSON.stringify(serializeGame(g, now))));

  it("playing: 보드·경과 시간·플래그 복원, 타이머는 멈춘 채", () => {
    let g = createGame(makePuzzle(), T0);
    g = tapEdge(g, 0, "line", T0);
    g = tapEdge(g, nonSolutionEdge(g.puzzle) + 1, "cross", T0);
    g = { ...g, playCounted: true };
    const saved = serializeGame(g, T0 + 4321);
    expect(saved.elapsedMs).toBe(4321);
    expect(saved.edges).toMatch(/^[012]+$/);
    const r = roundTrip(g, T0 + 4321)!;
    expect(r).not.toBeNull();
    expect(r.puzzle).toEqual(g.puzzle);
    expect([...r.edges]).toEqual([...g.edges]);
    expect(r.status).toBe("playing");
    expect(r.elapsedMs).toBe(4321);
    expect(r.timerStartedAt).toBeNull();
    expect(r.playCounted).toBe(true);
    expect(r.clearCounted).toBe(false);
  });

  it("cleared·revealed 그대로 복원", () => {
    const cleared = solve(createGame(makePuzzle(), T0), T0 + 100);
    expect(roundTrip(cleared, T0 + 999)!.status).toBe("cleared");
    const revealed = revealSolution(createGame(makePuzzle(), T0), T0 + 100);
    const r = roundTrip(revealed, T0 + 999)!;
    expect(r.status).toBe("revealed");
    expect(r.elapsedMs).toBe(100);
  });
});

describe("손상 데이터", () => {
  const valid = () =>
    serializeGame(createGame(makePuzzle(), T0), T0) as unknown as Record<string, unknown>;

  it("정상 데이터는 통과", () => {
    expect(parseSavedGame(valid())).not.toBeNull();
  });

  it.each<[string, (d: Record<string, unknown>) => unknown]>([
    ["null", () => null],
    ["배열", () => []],
    ["status 오류", (d) => ({ ...d, status: "won" })],
    ["elapsedMs 음수", (d) => ({ ...d, elapsedMs: -1 })],
    ["elapsedMs 문자열", (d) => ({ ...d, elapsedMs: "1" })],
    ["elapsedMs 무한", (d) => ({ ...d, elapsedMs: Infinity })],
    ["플래그 누락", (d) => ({ ...d, playCounted: undefined })],
    ["edges 누락", (d) => ({ ...d, edges: undefined })],
    ["edges 길이 오류", (d) => ({ ...d, edges: "012" })],
    ["edges 문자 오류", (d) => ({ ...d, edges: (d.edges as string).replace("0", "9") })],
    ["풀리지 않은 cleared", (d) => ({ ...d, status: "cleared" })],
    ["정답과 다른 revealed", (d) => ({ ...d, status: "revealed" })],
    ["퍼즐 누락", (d) => ({ ...d, puzzle: undefined })],
  ])("%s → null", (_, mutate) => {
    expect(parseSavedGame(mutate(valid()))).toBeNull();
  });
});

describe("퍼즐 검증", () => {
  const p = makePuzzle();
  it("정상 퍼즐", () => {
    expect(parsePuzzle(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });
  it.each<[string, unknown]>([
    ["객체 아님", "x"],
    ["id 없음", { ...p, id: "" }],
    ["직사각형", { ...p, cols: 7 }],
    ["지원하지 않는 크기", { ...p, rows: 6, cols: 6 }],
    ["난이도 오류", { ...p, difficulty: "normal" }],
    ["힌트 배열 아님", { ...p, clues: "33" }],
    ["힌트 원소 타입", { ...p, clues: [1, 2, 3, 4, 5] }],
    ["힌트 행 수", { ...p, clues: p.clues.slice(1) }],
    ["힌트 문자", { ...p, clues: ["x....", ...p.clues.slice(1)] }],
    ["정답 타입", { ...p, solution: 1 }],
    ["정답 문자 2", { ...p, solution: p.solution.replace("0", "2") }],
    ["정답이 힌트를 만족하지 않음", { ...p, solution: "0".repeat(p.solution.length) }],
    ["seed", { ...p, seed: "1" }],
    ["generatorVersion", { ...p, generatorVersion: 1.5 }],
  ])("%s → null", (_, v) => {
    expect(parsePuzzle(v)).toBeNull();
  });
});
