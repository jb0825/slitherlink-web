import { describe, expect, it } from "vitest";
import { createGrid, hEdge, vEdge, type Grid } from "@/core/grid";
import { createRng } from "@/core/rng";
import { parseClues, parseSolution } from "@/core/serialize";
import { runLogic } from "@/core/solver/logic";
import { CROSS, LINE, SolverState, UNKNOWN } from "@/core/solver/state";
import {
  FAIL,
  advancedTechniques,
  basicTechniques,
  chain,
  coloring,
  cellRule,
  cornerPatterns,
  createChain,
  dotRule,
  neighborPatterns,
  smallLoop,
  vertexParity,
  zeroClue,
  type Technique,
} from "@/core/solver/techniques";
import type { Clue, EdgeStates } from "@/core/types";
import { FIXTURES } from "./fixtures";
import { enumerateLoops, fullClues, randomLoop, render } from "./helpers";

type Mark = ["h" | "v", number, number, typeof LINE | typeof CROSS];

function stateOf(rows: string[], marks: Mark[] = []): { s: SolverState; g: Grid } {
  const g = createGrid(rows.length, rows[0].length);
  const s = new SolverState({ grid: g, clues: parseClues(rows, g) });
  for (const [dir, r, c, value] of marks) {
    expect(s.set(dir === "h" ? hEdge(g, r, c) : vEdge(g, r, c), value)).toBe(true);
  }
  return { s, g };
}

const at = (s: SolverState, g: Grid, dir: "h" | "v", r: number, c: number) =>
  s.edge[dir === "h" ? hEdge(g, r, c) : vEdge(g, r, c)];

/** 기법이 정한 변이 모두 정답과 같은지 */
function expectConsistent(t: Technique, s: SolverState, truth: EdgeStates, info: () => string) {
  for (let e = 0; e < truth.length; e++) {
    if (s.edge[e] === UNKNOWN) continue;
    const want = truth[e] === LINE ? LINE : CROSS;
    if (s.edge[e] !== want) throw new Error(`${t.name}: 변 ${e} 오답\n${info()}`);
  }
}

describe("기본 기법 (§5.3)", () => {
  it("zeroClue: 0 주변 네 변 X", () => {
    const { s, g } = stateOf(["...", ".0.", "..."]);
    expect(zeroClue.apply(s)).toBe(4);
    for (const [d, r, c] of [
      ["h", 1, 1],
      ["h", 2, 1],
      ["v", 1, 1],
      ["v", 1, 2],
    ] as const) {
      expect(at(s, g, d, r, c)).toBe(CROSS);
    }
    expect(zeroClue.apply(s)).toBe(0);
  });

  it("cellRule: 선 == 숫자면 나머지 X, 선 + 미정 == 숫자면 모두 선, 위반은 모순", () => {
    const a = stateOf(
      ["...", ".2.", "..."],
      [
        ["h", 1, 1, LINE],
        ["v", 1, 1, LINE],
      ],
    );
    expect(cellRule.apply(a.s)).toBe(2);
    expect(at(a.s, a.g, "h", 2, 1)).toBe(CROSS);
    expect(at(a.s, a.g, "v", 1, 2)).toBe(CROSS);

    const b = stateOf(["...", ".3.", "..."], [["h", 1, 1, CROSS]]);
    expect(cellRule.apply(b.s)).toBe(3);
    expect(at(b.s, b.g, "h", 2, 1)).toBe(LINE);

    const c = stateOf(
      ["...", ".1.", "..."],
      [
        ["h", 1, 1, LINE],
        ["h", 2, 1, LINE],
      ],
    );
    expect(cellRule.apply(c.s)).toBe(FAIL);
  });

  it("dotRule: 선 2개면 나머지 X, 선 1 + 미정 1이면 선, 선 0 + 미정 1이면 X", () => {
    const a = stateOf(
      ["...", "...", "..."],
      [
        ["h", 1, 0, LINE],
        ["h", 1, 1, LINE],
      ],
    );
    expect(dotRule.apply(a.s)).toBeGreaterThan(0);
    expect(at(a.s, a.g, "v", 0, 1)).toBe(CROSS);
    expect(at(a.s, a.g, "v", 1, 1)).toBe(CROSS);
    const b = stateOf(["...", "...", "..."], [["v", 0, 0, CROSS]]);
    expect(dotRule.apply(b.s)).toBeGreaterThan(0);
    expect(at(b.s, b.g, "h", 0, 0)).toBe(CROSS); // 모서리 점: 미정 1개뿐, 선 0
    const c = stateOf(
      ["..", ".."],
      [
        ["v", 0, 0, CROSS],
        ["h", 0, 0, LINE],
      ],
    );
    expect(dotRule.apply(c.s)).toBe(FAIL);
  });

  it("cornerPatterns: 모서리 1은 바깥 X, 모서리 3은 바깥 선, 모서리 2는 이웃 바깥 변 선", () => {
    const { s, g } = stateOf(["1..2", "....", "....", "3..."]);
    expect(cornerPatterns.apply(s)).toBe(6);
    expect(at(s, g, "h", 0, 0)).toBe(CROSS);
    expect(at(s, g, "v", 0, 0)).toBe(CROSS);
    expect(at(s, g, "h", 4, 0)).toBe(LINE);
    expect(at(s, g, "v", 3, 0)).toBe(LINE);
    expect(at(s, g, "h", 0, 2)).toBe(LINE); // 오른쪽 위 2: 왼쪽 이웃의 위 변
    expect(at(s, g, "v", 1, 4)).toBe(LINE); // 아래 이웃의 오른쪽 변
    // 1×1 격자에서도 한 번만 처리
    const one = stateOf(["3"]);
    expect(cornerPatterns.apply(one.s)).toBe(2);
  });

  it("neighborPatterns: 인접 3-3 (가로·세로)", () => {
    // 구석의 1은 "두 3만 감싸는 작은 루프가 전체 정답"인 예외를 없애기 위한 힌트
    const a = stateOf([".....", ".33..", ".....", "....1"]);
    expect(neighborPatterns.apply(a.s)).toBe(5);
    for (const c of [1, 2, 3]) expect(at(a.s, a.g, "v", 1, c)).toBe(LINE);
    expect(at(a.s, a.g, "v", 0, 2)).toBe(CROSS);
    expect(at(a.s, a.g, "v", 2, 2)).toBe(CROSS);

    const b = stateOf(["....", ".3..", ".3..", "...1"]);
    expect(neighborPatterns.apply(b.s)).toBe(5);
    for (const r of [1, 2, 3]) expect(at(b.s, b.g, "h", r, 1)).toBe(LINE);
    expect(at(b.s, b.g, "h", 2, 0)).toBe(CROSS);
  });

  it("neighborPatterns: 두 3을 감싸는 작은 루프가 전체 정답이면 3-3 규칙을 쓰지 않는다", () => {
    const { s } = stateOf(["33"]);
    expect(neighborPatterns.apply(s)).toBe(0);
  });

  it("neighborPatterns: 대각선 3-3 (↘, ↙)", () => {
    const a = stateOf(["....", ".3..", "..3.", "...."]);
    expect(neighborPatterns.apply(a.s)).toBe(4);
    expect(at(a.s, a.g, "h", 1, 1)).toBe(LINE);
    expect(at(a.s, a.g, "v", 1, 1)).toBe(LINE);
    expect(at(a.s, a.g, "h", 3, 2)).toBe(LINE);
    expect(at(a.s, a.g, "v", 2, 3)).toBe(LINE);

    const b = stateOf(["....", "..3.", ".3..", "...."]);
    expect(neighborPatterns.apply(b.s)).toBe(4);
    expect(at(b.s, b.g, "h", 1, 2)).toBe(LINE);
    expect(at(b.s, b.g, "v", 1, 3)).toBe(LINE);
    expect(at(b.s, b.g, "h", 3, 1)).toBe(LINE);
    expect(at(b.s, b.g, "v", 2, 1)).toBe(LINE);
  });

  it("neighborPatterns: 인접 0-3 (네 방향)", () => {
    const cases: [string[], Mark[]][] = [
      [
        ["....", ".0..", ".3..", "...."],
        [
          ["h", 2, 1, CROSS],
          ["h", 3, 1, LINE],
          ["h", 2, 0, LINE],
          ["h", 2, 2, LINE],
        ],
      ],
      [
        ["....", ".3..", ".0..", "...."],
        [
          ["h", 2, 1, CROSS],
          ["h", 1, 1, LINE],
          ["h", 2, 0, LINE],
          ["h", 2, 2, LINE],
        ],
      ],
      [
        ["....", ".03.", "....", "...."],
        [
          ["v", 1, 2, CROSS],
          ["v", 1, 3, LINE],
          ["v", 0, 2, LINE],
          ["v", 2, 2, LINE],
        ],
      ],
      [
        ["....", ".30.", "....", "...."],
        [
          ["v", 1, 2, CROSS],
          ["v", 1, 1, LINE],
          ["v", 0, 2, LINE],
          ["v", 2, 2, LINE],
        ],
      ],
    ];
    for (const [rows, expected] of cases) {
      const { s, g } = stateOf(rows);
      expect(neighborPatterns.apply(s)).toBeGreaterThan(0);
      for (const [d, r, c, v] of expected) expect(at(s, g, d, r, c), rows.join("/")).toBe(v);
    }
  });

  it("패턴이 이미 정해진 변과 충돌하면 모순", () => {
    const a = stateOf(["3..", "...", "..."], [["h", 0, 0, CROSS]]);
    expect(cornerPatterns.apply(a.s)).toBe(FAIL);
    const b = stateOf(["....", ".33.", "....", "...1"], [["v", 1, 2, CROSS]]);
    expect(neighborPatterns.apply(b.s)).toBe(FAIL);
  });
});

describe("고급 기법 (§5.3)", () => {
  it("smallLoop: 닫으면 작은 루프가 되는 변은 X, 닫아서 정답이 되면 그대로 둔다", () => {
    // 왼쪽 위 칸 둘레 세 변 + 떨어진 선 → 남은 한 변은 X
    const a = stateOf(
      ["....", "....", "....", "...."],
      [
        ["h", 0, 0, LINE],
        ["v", 0, 1, LINE],
        ["h", 1, 0, LINE],
        ["h", 4, 3, LINE],
      ],
    );
    expect(smallLoop.apply(a.s)).toBe(1);
    expect(at(a.s, a.g, "v", 0, 0)).toBe(CROSS);
    // 같은 세 변이지만 다른 선이 없고 닫았을 때 힌트도 맞으면(1 칸에 선 1개) 정답일 수 있다
    const b = stateOf(
      [".1..", "....", "....", "...."],
      [
        ["h", 0, 0, LINE],
        ["v", 0, 1, LINE],
        ["h", 1, 0, LINE],
      ],
    );
    expect(smallLoop.apply(b.s)).toBe(0);
    // 다른 선은 없지만 닫으면 멀리 있는 3이 충족되지 않음 → X
    const c = stateOf(
      ["....", "....", "....", "...3"],
      [
        ["h", 0, 0, LINE],
        ["v", 0, 1, LINE],
        ["h", 1, 0, LINE],
      ],
    );
    expect(smallLoop.apply(c.s)).toBe(1);
    expect(at(c.s, c.g, "v", 0, 0)).toBe(CROSS);
    // 닫는 변이 이미 선으로 정해져 있어 X로 바꿀 수 없으면 모순 — 여기서는 미정 변만 대상이므로 0
    expect(smallLoop.apply(c.s)).toBe(0);
  });

  it("vertexParity: 바깥 두 변이 X인 점에서 3은 그 모서리 두 변이 선", () => {
    const { s, g } = stateOf(
      ["....", ".3..", "....", "...."],
      [
        ["v", 0, 1, CROSS],
        ["h", 1, 0, CROSS],
      ],
    );
    expect(vertexParity.apply(s)).toBeGreaterThan(0);
    expect(at(s, g, "h", 1, 1)).toBe(LINE);
    expect(at(s, g, "v", 1, 1)).toBe(LINE);
  });

  it("vertexParity: 모서리 1 → 대각선 2 → 3으로 관계가 전파된다", () => {
    // 1의 바깥 모서리가 "둘 다 X" → 반대 모서리는 "하나만" → 2를 지나 그대로 → 3의 먼 모서리는 둘 다 선
    const { s, g } = stateOf(["1....", ".2...", "..3..", ".....", "....."]);
    expect(vertexParity.apply(s)).toBeGreaterThan(0);
    expect(at(s, g, "h", 3, 2)).toBe(LINE);
    expect(at(s, g, "v", 2, 3)).toBe(LINE);
  });

  it("vertexParity: 관계가 충돌하면 모순", () => {
    // 점 (1,1)의 (위, 왼쪽) 쌍은 X·X(SAME), (아래, 오른쪽) 쌍은 선·X(ONE)
    const { s } = stateOf(
      ["...", "...", "..."],
      [
        ["v", 0, 1, CROSS],
        ["h", 1, 0, CROSS],
        ["v", 1, 1, LINE],
        ["h", 1, 1, CROSS],
      ],
    );
    expect(vertexParity.apply(s)).toBe(FAIL);
  });

  it("coloring: 같은 색으로 묶인 두 이웃은 3 칸과 모두 다른 색 → 두 변 선", () => {
    // (0,1)과 (1,0)은 (0,0)을 거쳐 X로 이어져 같은 색
    const { s, g } = stateOf(
      ["...", ".3.", "..."],
      [
        ["v", 0, 1, CROSS],
        ["h", 1, 0, CROSS],
      ],
    );
    expect(coloring.apply(s)).toBeGreaterThan(0);
    expect(at(s, g, "h", 1, 1)).toBe(LINE);
    expect(at(s, g, "v", 1, 1)).toBe(LINE);
  });

  it("coloring: 관계가 알려진 두 칸 사이의 변을 확정하고, 색 모순을 찾는다", () => {
    // 1×3: 가운데 칸 양옆이 선이면 바깥-왼칸-…: 왼쪽 칸과 오른쪽 칸은 같은 색
    const a = stateOf(
      ["..."],
      [
        ["v", 0, 1, LINE],
        ["v", 0, 2, LINE],
        ["h", 0, 0, CROSS],
      ],
    );
    expect(coloring.apply(a.s)).toBeGreaterThan(0);
    // 왼쪽 칸 = 바깥 색 → 왼쪽 칸의 나머지 바깥 변은 X, 가운데 칸은 바깥과 다른 색 → 위아래 선
    expect(at(a.s, a.g, "v", 0, 0)).toBe(CROSS);
    expect(at(a.s, a.g, "h", 0, 1)).toBe(LINE);
    // 바깥 → 칸 (0,0) X, (0,0)–(0,1) X, (0,1) → 바깥 선: 바깥이 자기 자신과 다른 색 → 모순
    const b = stateOf(
      [".."],
      [
        ["h", 0, 0, CROSS],
        ["v", 0, 1, CROSS],
        ["h", 0, 1, LINE],
      ],
    );
    expect(coloring.apply(b.s)).toBe(FAIL);
  });

  it("coloring: 힌트를 만족하는 색 배치가 없으면 모순", () => {
    // 3 칸의 이웃 넷이 모두 한 묶음(같은 색): 다른 색 이웃 수는 0 또는 4 → 3 불가
    const { s } = stateOf(
      ["...", ".3.", "..."],
      [
        ["v", 0, 1, CROSS],
        ["h", 1, 0, CROSS],
        ["v", 0, 2, CROSS],
        ["h", 1, 2, CROSS],
        ["h", 2, 0, CROSS],
        ["v", 2, 1, CROSS],
      ],
    );
    expect(coloring.apply(s)).toBe(FAIL);
  });

  it("chain: 가정이 짧은 전파로 모순을 만들면 반대 값으로 확정", () => {
    // 2×2, 왼쪽 위 1: 왼쪽 위 모서리 점의 두 변을 선으로 가정하면 1 칸에 선 2개 → 모순
    const { s, g } = stateOf(["1.", ".."]);
    expect(chain.apply(s)).toBeGreaterThan(0);
    expect(at(s, g, "h", 0, 0)).toBe(CROSS);
    // 깊이 0이면 아무것도 알아내지 못한다 (가정만 놓고 전파 없음)
    const t = stateOf(["1.", ".."]);
    expect(createChain(0).apply(t.s)).toBe(0);
  });

  it("chain: 양쪽 가정이 모두 모순이면 퍼즐 모순", () => {
    // 1×1 격자의 3: 어떤 변을 어떻게 가정해도 모순
    const { s } = stateOf(["3"]);
    expect(chain.apply(s)).toBe(FAIL);
  });
});

describe("기법 건전성 — 모든 기법은 정답과 다른 값을 정하지 않는다", () => {
  const all = [...basicTechniques, ...advancedTechniques];

  it("4×4 무작위 퍼즐: 모든 해와 일치 (완전 탐색 기준)", () => {
    const cat = enumerateLoops(4, 4);
    const rng = createRng(7);
    for (let t = 0; t < 400; t++) {
      const li = rng.int(0, cat.counts.length - 1);
      const keep = rng.next();
      const clues: Clue[] = Array.from(cat.counts[li], (v) =>
        rng.next() < keep ? (v as Clue) : null,
      );
      const truth = cat.loops[li];
      for (const tech of all) {
        const s = new SolverState({ grid: cat.grid, clues });
        // 정답 일부를 미리 정해 다양한 중간 상태를 만든다
        for (let e = 0; e < truth.length; e++)
          if (rng.next() < 0.3) s.set(e, truth[e] === LINE ? LINE : CROSS);
        expect(tech.apply(s), tech.name).not.toBe(FAIL);
        expectConsistent(tech, s, truth, () => render(cat.grid, clues, s.edge));
      }
    }
  });

  it("7×7·10×10 무작위 루프에서 만든 퍼즐: 정해진 변은 모두 생성 루프와 일치", () => {
    const rng = createRng(99);
    for (const n of [7, 10]) {
      const grid = createGrid(n);
      for (let t = 0; t < 30; t++) {
        const truth = randomLoop(grid, rng);
        const full = fullClues(grid, truth);
        const keep = 0.25 + rng.next() * 0.5;
        const clues = full.map((k) => (rng.next() < keep ? k : null));
        for (const tech of all) {
          const s = new SolverState({ grid, clues });
          for (let e = 0; e < truth.length; e++)
            if (rng.next() < 0.2) s.set(e, truth[e] === LINE ? LINE : CROSS);
          expect(tech.apply(s), tech.name).not.toBe(FAIL);
          expectConsistent(tech, s, truth, () => render(grid, clues, s.edge));
        }
      }
    }
  });

  it("고급 샘플: 기본 기법이 막힌 뒤 각 고급 기법의 결론이 정답과 일치", () => {
    for (const f of FIXTURES.filter((x) => x.level !== "basic")) {
      const grid = createGrid(f.n);
      const clues = parseClues(f.clues, grid);
      const truth = parseSolution(f.solution, grid);
      const base = new SolverState({ grid, clues });
      runLogic(base, "basic");
      for (const tech of advancedTechniques) {
        const s = new SolverState({ grid, clues });
        for (let e = 0; e < base.edge.length; e++)
          if (base.edge[e] !== UNKNOWN) s.set(e, base.edge[e] as 1 | 2);
        expect(tech.apply(s), `${f.name} ${tech.name}`).not.toBe(FAIL);
        expectConsistent(tech, s, truth, () => render(grid, clues, s.edge));
      }
    }
  });
});
