// 논리 풀이 기법 (AGENTS.md §5.3, §6.2).
//
// 각 기법은 SolverState를 받아 확정할 수 있는 변을 정하고,
// 정한 변 수(≥ 0) 또는 모순(FAIL)을 반환한다. 기법끼리는 서로 의존하지 않는다.
// - basicTechniques: 사람이 바로 보는 국소 규칙 (쉬움)
// - advancedTechniques: 연결·짝·색칠·짧은 가정 등 한 단계 더 생각해야 하는 규칙 (어려움)

import { NONE, type Grid } from "../grid";
import { CROSS, LINE, UNKNOWN, type SolverState } from "./state";

/** 모순 */
export const FAIL = -1;

export interface Technique {
  readonly name: string;
  /** 정한 변 수, 모순이면 FAIL */
  apply(s: SolverState): number;
}

type Value = typeof LINE | typeof CROSS;

/** 변 하나를 정한다. 1 = 새로 정함, 0 = 이미 같은 값, FAIL = 충돌. NONE(격자 밖)은 X로 본다 */
function put(s: SolverState, e: number, value: Value): number {
  if (e === NONE) return value === CROSS ? 0 : FAIL;
  const cur = s.edge[e];
  if (cur === value) return 0;
  if (cur !== UNKNOWN) return FAIL;
  return s.set(e, value) ? 1 : FAIL;
}

/** 여러 변을 정하고 합계. 하나라도 충돌하면 FAIL */
function putAll(s: SolverState, edges: readonly number[], value: Value): number {
  let n = 0;
  for (const e of edges) {
    const r = put(s, e, value);
    if (r === FAIL) return FAIL;
    n += r;
  }
  return n;
}

/** 변 값: NONE(격자 밖)은 X */
function valueOf(s: SolverState, e: number): number {
  return e === NONE ? CROSS : s.edge[e];
}

// 격자 좌표 → 변 인덱스 (범위 밖이면 NONE)
function h(g: Grid, r: number, c: number): number {
  return r >= 0 && r <= g.rows && c >= 0 && c < g.cols ? r * g.cols + c : NONE;
}
function v(g: Grid, r: number, c: number): number {
  return r >= 0 && r < g.rows && c >= 0 && c <= g.cols ? g.hCount + r * (g.cols + 1) + c : NONE;
}
function clueAt(s: SolverState, r: number, c: number): number {
  const g = s.grid;
  return r >= 0 && r < g.rows && c >= 0 && c < g.cols ? s.clue[r * g.cols + c] : -1;
}

/** 실패를 전파하며 합계를 누적 */
function sum(a: number, b: number): number {
  return a === FAIL || b === FAIL ? FAIL : a + b;
}

// ════════════════════════════════════════════════════════════════
// 기본 기법
// ════════════════════════════════════════════════════════════════

/** 0 주변 변은 모두 X */
export const zeroClue: Technique = {
  name: "zeroClue",
  apply(s) {
    let n = 0;
    for (let c = 0; c < s.grid.cellCount; c++) {
      if (s.clue[c] !== 0) continue;
      n = sum(n, putAll(s, Array.from(s.grid.cellEdges.subarray(c * 4, c * 4 + 4)), CROSS));
      if (n === FAIL) return FAIL;
    }
    return n;
  },
};

/** 숫자 칸: 선 == 숫자면 나머지 X, 선 + 미정 == 숫자면 미정 모두 선 */
export const cellRule: Technique = {
  name: "cellRule",
  apply(s) {
    const g = s.grid;
    let n = 0;
    for (let c = 0; c < g.cellCount; c++) {
      const k = s.clue[c];
      if (k < 0) continue;
      const line = s.cellLine[c];
      const unknown = 4 - line - s.cellCross[c];
      if (line > k || line + unknown < k) return FAIL;
      if (unknown === 0) continue;
      const value = line === k ? CROSS : line + unknown === k ? LINE : UNKNOWN;
      if (value === UNKNOWN) continue;
      n = sum(n, putAll(s, unknownCellEdges(s, c), value));
      if (n === FAIL) return FAIL;
    }
    return n;
  },
};

/** 점 차수: 선 2개면 나머지 X, 선 1 + 미정 1이면 선, 선 0 + 미정 1이면 X */
export const dotRule: Technique = {
  name: "dotRule",
  apply(s) {
    const g = s.grid;
    let n = 0;
    for (let d = 0; d < g.dotCount; d++) {
      const line = s.dotLine[d];
      const unknown = s.dotEdgeCount[d] - line - s.dotCross[d];
      if (line > 2 || (line === 1 && unknown === 0)) return FAIL;
      if (unknown === 0) continue;
      let value: number = UNKNOWN;
      if (line === 2) value = CROSS;
      else if (line === 1 && unknown === 1) value = LINE;
      else if (line === 0 && unknown === 1) value = CROSS;
      if (value === UNKNOWN) continue;
      n = sum(n, putAll(s, unknownDotEdges(s, d), value as Value));
      if (n === FAIL) return FAIL;
    }
    return n;
  },
};

/**
 * 격자 모서리 칸 패턴.
 * - 모서리 1: 바깥쪽 두 변 X (그 모서리 점은 변이 2개뿐이라 둘 다 선이거나 둘 다 X인데 1이므로 X)
 * - 모서리 3: 바깥쪽 두 변 선 (같은 이유로 둘 다 선)
 * - 모서리 2: 모서리 점을 지나지 않으면 반대쪽 두 변이 선이 되어 그 이웃 점들이 이어져야 하므로,
 *   모서리 바로 옆 두 바깥 변(이웃 칸 쪽)은 선
 */
export const cornerPatterns: Technique = {
  name: "cornerPatterns",
  apply(s) {
    const g = s.grid;
    const R = g.rows - 1;
    const C = g.cols - 1;
    // [칸 r, c, 바깥 가로 변, 바깥 세로 변, 2일 때 선이 되는 두 변]
    const corners: [number, number, number, number, number, number][] = [
      [0, 0, h(g, 0, 0), v(g, 0, 0), h(g, 0, 1), v(g, 1, 0)],
      [0, C, h(g, 0, C), v(g, 0, C + 1), h(g, 0, C - 1), v(g, 1, C + 1)],
      [R, 0, h(g, R + 1, 0), v(g, R, 0), h(g, R + 1, 1), v(g, R - 1, 0)],
      [R, C, h(g, R + 1, C), v(g, R, C + 1), h(g, R + 1, C - 1), v(g, R - 1, C + 1)],
    ];
    let n = 0;
    const seen = new Set<number>();
    for (const [r, c, eh, ev, a2, b2] of corners) {
      const cell = r * g.cols + c;
      if (seen.has(cell)) continue; // 1×N 격자
      seen.add(cell);
      const k = s.clue[cell];
      if (k === 1) n = sum(n, putAll(s, [eh, ev], CROSS));
      else if (k === 3) n = sum(n, putAll(s, [eh, ev], LINE));
      else if (k === 2 && g.rows > 1 && g.cols > 1) {
        n = sum(
          n,
          putAll(
            s,
            [a2, b2].filter((e) => e !== NONE),
            LINE,
          ),
        );
      }
      if (n === FAIL) return FAIL;
    }
    return n;
  },
};

/**
 * 이웃 숫자 패턴.
 * - 인접 0-3: 3의 나머지 세 변은 선, 그리고 공유 변 양 끝에서 0 쪽으로 꺾이지 못하므로
 *   3 쪽 끝 변의 연장선(0 칸 바깥 방향 수직 변)이 선
 * - 인접 3-3: 공유 변과 양쪽 바깥 평행 변은 선, 공유 변의 연장선 두 개는 X
 * - 대각선 3-3: 서로 먼 쪽 모서리의 두 변씩 선
 */
export const neighborPatterns: Technique = {
  name: "neighborPatterns",
  apply(s) {
    const g = s.grid;
    let n = 0;
    for (let r = 0; r < g.rows; r++) {
      for (let c = 0; c < g.cols; c++) {
        const k = clueAt(s, r, c);
        if (k !== 3) continue;
        // 가로 이웃 (r, c+1)
        const right = clueAt(s, r, c + 1);
        if (right === 3 && !dominoIsSolution(s, r, c, 1, 2)) {
          n = sum(n, putAll(s, [v(g, r, c), v(g, r, c + 1), v(g, r, c + 2)], LINE));
          n = sum(n, putAll(s, [v(g, r - 1, c + 1), v(g, r + 1, c + 1)], CROSS));
        }
        // 세로 이웃 (r+1, c)
        const down = clueAt(s, r + 1, c);
        if (down === 3 && !dominoIsSolution(s, r, c, 2, 1)) {
          n = sum(n, putAll(s, [h(g, r, c), h(g, r + 1, c), h(g, r + 2, c)], LINE));
          n = sum(n, putAll(s, [h(g, r + 1, c - 1), h(g, r + 1, c + 1)], CROSS));
        }
        // 대각선 ↘ (r+1, c+1)
        if (clueAt(s, r + 1, c + 1) === 3) {
          n = sum(
            n,
            putAll(s, [h(g, r, c), v(g, r, c), h(g, r + 2, c + 1), v(g, r + 1, c + 2)], LINE),
          );
        }
        // 대각선 ↙ (r+1, c-1)
        if (clueAt(s, r + 1, c - 1) === 3) {
          n = sum(
            n,
            putAll(s, [h(g, r, c), v(g, r, c + 1), h(g, r + 2, c - 1), v(g, r + 1, c - 1)], LINE),
          );
        }
        // 0-3: 네 방향 이웃 0
        // [이웃 dr, dc, 공유 변, 공유 변 양 끝에서 3 쪽으로 뻗은 연장 변 두 개]
        const zeroSides: [number, number, number, number, number][] = [
          [-1, 0, h(g, r, c), h(g, r, c - 1), h(g, r, c + 1)],
          [1, 0, h(g, r + 1, c), h(g, r + 1, c - 1), h(g, r + 1, c + 1)],
          [0, -1, v(g, r, c), v(g, r - 1, c), v(g, r + 1, c)],
          [0, 1, v(g, r, c + 1), v(g, r - 1, c + 1), v(g, r + 1, c + 1)],
        ];
        for (const [dr, dc, shared, ext1, ext2] of zeroSides) {
          if (clueAt(s, r + dr, c + dc) !== 0) continue;
          const cellEdges = [h(g, r, c), h(g, r + 1, c), v(g, r, c), v(g, r, c + 1)];
          n = sum(n, put(s, shared, CROSS));
          n = sum(
            n,
            putAll(
              s,
              cellEdges.filter((e) => e !== shared),
              LINE,
            ),
          );
          // 공유 변 양 끝 점: 0 쪽 변은 X, 공유 변 X, 3의 변 하나는 선 → 남은 연장 변이 선
          n = sum(
            n,
            putAll(
              s,
              [ext1, ext2].filter((e) => e !== NONE),
              LINE,
            ),
          );
        }
        if (n === FAIL) return FAIL;
      }
    }
    return n;
  },
};

/**
 * 인접 3-3 규칙의 유일한 예외: 두 칸을 감싸는 작은 루프 자체가 전체 정답인 경우
 * (공유 변 없이 두 3이 모두 충족된다). 칸 (r, c)부터 h×w 직사각형의 경계가 모든 힌트를 만족하는지 본다.
 */
function dominoIsSolution(
  s: SolverState,
  r0: number,
  c0: number,
  hgt: number,
  wid: number,
): boolean {
  const g = s.grid;
  const inside = (r: number, c: number) => r >= r0 && r < r0 + hgt && c >= c0 && c < c0 + wid;
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      const k = s.clue[r * g.cols + c];
      if (k < 0) continue;
      const me = inside(r, c);
      let lines = 0;
      if (inside(r - 1, c) !== me) lines++;
      if (inside(r + 1, c) !== me) lines++;
      if (inside(r, c - 1) !== me) lines++;
      if (inside(r, c + 1) !== me) lines++;
      if (lines !== k) return false;
    }
  }
  return true;
}

function unknownCellEdges(s: SolverState, cell: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < 4; k++) {
    const e = s.grid.cellEdges[cell * 4 + k];
    if (s.edge[e] === UNKNOWN) out.push(e);
  }
  return out;
}

function unknownDotEdges(s: SolverState, dot: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < 4; k++) {
    const e = s.grid.dotEdges[dot * 4 + k];
    if (e !== NONE && s.edge[e] === UNKNOWN) out.push(e);
  }
  return out;
}

export const basicTechniques: readonly Technique[] = [
  zeroClue,
  cellRule,
  dotRule,
  cornerPatterns,
  neighborPatterns,
];

// ════════════════════════════════════════════════════════════════
// 고급 기법
// ════════════════════════════════════════════════════════════════

/**
 * 작은 루프 방지: 이미 선으로 이어진 두 점 사이의 미정 변에 선을 그으면 닫힌 고리가 생긴다.
 * 그 고리가 모든 선을 포함하고 나머지를 X로 했을 때 모든 힌트가 맞는 경우가 아니면 X.
 */
export const smallLoop: Technique = {
  name: "smallLoop",
  apply(s) {
    const g = s.grid;
    let n = 0;
    for (let e = 0; e < g.edgeCount; e++) {
      if (s.edge[e] !== UNKNOWN) continue;
      const d0 = g.edgeDots[e * 2];
      const d1 = g.edgeDots[e * 2 + 1];
      if (s.dotLine[d0] === 0 || s.dotLine[d1] === 0 || !s.connected(d0, d1)) continue;
      if (closingIsSolution(s, e)) continue;
      const r = put(s, e, CROSS);
      if (r === FAIL) return FAIL;
      n += r;
    }
    return n;
  },
};

/** e에 선을 그어 루프를 닫으면(나머지 X) 정답이 되는가 */
function closingIsSolution(s: SolverState, e: number): boolean {
  const g = s.grid;
  if (s.componentLines(g.edgeDots[e * 2]) !== s.lineCount) return false;
  const c0 = g.edgeCells[e * 2];
  const c1 = g.edgeCells[e * 2 + 1];
  for (let c = 0; c < g.cellCount; c++) {
    const k = s.clue[c];
    if (k < 0) continue;
    const lines = s.cellLine[c] + (c === c0 || c === c1 ? 1 : 0);
    if (lines !== k) return false;
  }
  return true;
}

// ── 꼭짓점 짝 추론 ─────────────────────────────────────────────
//
// 점 d의 네 변 [위, 아래, 왼쪽, 오른쪽]을 두 쌍으로 나누는 방법은 두 가지다.
//   주대각(o=0): (위, 왼쪽) | (아래, 오른쪽)  — 왼쪽 위 칸과 오른쪽 아래 칸의 모서리
//   부대각(o=1): (위, 오른쪽) | (아래, 왼쪽)  — 오른쪽 위 칸과 왼쪽 아래 칸의 모서리
// 점 차수가 0 또는 2이므로 한 쌍의 선 개수가 1이면 반대쪽 쌍도 1(ONE), 0·2면 반대쪽도 0·2(SAME).
// 칸 힌트는 마주 보는 두 모서리 쌍의 관계를 잇는다: 2면 같은 관계, 1·3이면 뒤집힌 관계.
// 이렇게 대각선 방향으로 관계를 전파해 변을 확정한다.

const REL_UNKNOWN = 0;
const REL_SAME = 1; // 쌍의 두 변이 둘 다 선이거나 둘 다 X
const REL_ONE = 2; // 쌍의 두 변 중 정확히 하나만 선

// 점 변 순서 [위=0, 아래=1, 왼쪽=2, 오른쪽=3]
const PAIRS: readonly [readonly [number, number], readonly [number, number]][] = [
  [
    [0, 2],
    [1, 3],
  ],
  [
    [0, 3],
    [1, 2],
  ],
];

export const vertexParity: Technique = {
  name: "vertexParity",
  apply(s) {
    const g = s.grid;
    const rel = new Uint8Array(g.dotCount * 2);
    const pairEdge = (d: number, o: number, p: number, i: number) =>
      g.dotEdges[d * 4 + PAIRS[o][p][i]];

    const setRel = (idx: number, value: number): number => {
      if (rel[idx] === value) return 0;
      if (rel[idx] !== REL_UNKNOWN) return FAIL;
      rel[idx] = value;
      return 1;
    };

    // 1) 변 상태에서 관계 읽기
    for (let d = 0; d < g.dotCount; d++) {
      for (let o = 0; o < 2; o++) {
        for (let p = 0; p < 2; p++) {
          const a = valueOf(s, pairEdge(d, o, p, 0));
          const b = valueOf(s, pairEdge(d, o, p, 1));
          if (a === UNKNOWN || b === UNKNOWN) continue;
          if (setRel(d * 2 + o, a === b ? REL_SAME : REL_ONE) === FAIL) return FAIL;
        }
        // 차수 1인 점에서 한 쌍이 둘 다 X면 다른 쌍의 미정 변이 이어짐 — dotRule 몫이라 생략
      }
    }

    // 2) 칸 힌트로 마주 보는 모서리 관계 전파 (고정점까지)
    // 칸 (r, c) 모서리: 왼쪽 위 = 점(r,c) o=0, 오른쪽 아래 = 점(r+1,c+1) o=0,
    //                  오른쪽 위 = 점(r,c+1) o=1, 왼쪽 아래 = 점(r+1,c) o=1
    const dot = (r: number, c: number) => r * (g.cols + 1) + c;
    for (let changed = true; changed;) {
      changed = false;
      for (let r = 0; r < g.rows; r++) {
        for (let c = 0; c < g.cols; c++) {
          const k = s.clue[r * g.cols + c];
          if (k !== 1 && k !== 2 && k !== 3) continue;
          const links: [number, number][] = [
            [dot(r, c) * 2, dot(r + 1, c + 1) * 2],
            [dot(r, c + 1) * 2 + 1, dot(r + 1, c) * 2 + 1],
          ];
          for (const [x, y] of links) {
            for (const [from, to] of [
              [x, y],
              [y, x],
            ]) {
              if (rel[from] === REL_UNKNOWN) continue;
              const want = k === 2 ? rel[from] : rel[from] === REL_SAME ? REL_ONE : REL_SAME;
              const res = setRel(to, want);
              if (res === FAIL) return FAIL;
              if (res > 0) changed = true;
            }
          }
        }
      }
    }

    // 3) 관계로 변 확정
    let n = 0;
    for (let d = 0; d < g.dotCount; d++) {
      for (let o = 0; o < 2; o++) {
        const rv = rel[d * 2 + o];
        if (rv === REL_UNKNOWN) continue;
        for (let p = 0; p < 2; p++) {
          const ea = pairEdge(d, o, p, 0);
          const eb = pairEdge(d, o, p, 1);
          const a = valueOf(s, ea);
          const b = valueOf(s, eb);
          if (a !== UNKNOWN && b !== UNKNOWN) {
            if ((a === b) !== (rv === REL_SAME)) return FAIL;
            continue;
          }
          if (a === UNKNOWN && b === UNKNOWN) continue;
          const [known, target] = a === UNKNOWN ? [b, ea] : [a, eb];
          const value = rv === REL_SAME ? known : known === LINE ? CROSS : LINE;
          n = sum(n, put(s, target, value as Value));
          if (n === FAIL) return FAIL;
        }
      }
    }
    // 1·3 칸 모서리가 SAME이면: 1은 둘 다 X, 3은 둘 다 선
    for (let r = 0; r < g.rows; r++) {
      for (let c = 0; c < g.cols; c++) {
        const k = s.clue[r * g.cols + c];
        if (k !== 1 && k !== 3) continue;
        const corners: [number, number, number][] = [
          [dot(r, c), 0, 1], // 왼쪽 위: 점의 (아래, 오른쪽) 쌍
          [dot(r + 1, c + 1), 0, 0], // 오른쪽 아래: 점의 (위, 왼쪽) 쌍
          [dot(r, c + 1), 1, 1], // 오른쪽 위: 점의 (아래, 왼쪽) 쌍
          [dot(r + 1, c), 1, 0], // 왼쪽 아래: 점의 (위, 오른쪽) 쌍
        ];
        for (const [d, o, p] of corners) {
          if (rel[d * 2 + o] !== REL_SAME) continue;
          const edges = [pairEdge(d, o, p, 0), pairEdge(d, o, p, 1)];
          n = sum(n, putAll(s, edges, k === 1 ? CROSS : LINE));
          if (n === FAIL) return FAIL;
        }
      }
    }
    return n;
  },
};

// ── 안쪽/바깥쪽 색칠 ──────────────────────────────────────────
//
// 칸(과 격자 바깥 하나)을 노드로 두고, X 변을 사이에 둔 칸은 같은 색, 선을 사이에 둔 칸은 다른 색.
// 짝(parity) Union-Find로 관계를 모은 뒤
// - 관계가 알려진 두 칸 사이 미정 변: 같은 색이면 X, 다른 색이면 선
// - 힌트 칸: 이웃 네 칸(바깥 포함) 중 다른 색인 칸 수 == 숫자. 이웃 묶음별로 가능한 경우를 모두 따져
//   모든 경우에서 같은 결론이 나는 변을 확정한다.

export const coloring: Technique = {
  name: "coloring",
  apply(s) {
    const g = s.grid;
    const OUT = g.cellCount;
    const parent = new Int32Array(g.cellCount + 1);
    const parity = new Uint8Array(g.cellCount + 1); // 부모와 색이 다르면 1
    for (let i = 0; i <= OUT; i++) parent[i] = i;
    const find = (x: number): number => {
      let root = x;
      let p = 0;
      while (parent[root] !== root) {
        p ^= parity[root];
        root = parent[root];
      }
      // 경로 압축
      let cur = x;
      let cp = p;
      while (parent[cur] !== root && cur !== root) {
        const next = parent[cur];
        const np = cp ^ parity[cur];
        parent[cur] = root;
        parity[cur] = cp;
        cur = next;
        cp = np;
      }
      return root;
    };
    /** x의 루트 기준 색 (find 후 호출) */
    const colorOf = (x: number): number => {
      let p = 0;
      while (parent[x] !== x) {
        p ^= parity[x];
        x = parent[x];
      }
      return p;
    };
    const side = (e: number, k: number) => {
      const c = g.edgeCells[e * 2 + k];
      return c === NONE ? OUT : c;
    };
    const union = (a: number, b: number, diff: number): boolean => {
      const ra = find(a);
      const rb = find(b);
      const pa = colorOf(a);
      const pb = colorOf(b);
      if (ra === rb) return (pa ^ pb) === diff;
      parent[ra] = rb;
      parity[ra] = pa ^ pb ^ diff;
      return true;
    };

    for (let e = 0; e < g.edgeCount; e++) {
      const st = s.edge[e];
      if (st === UNKNOWN) continue;
      if (!union(side(e, 0), side(e, 1), st === LINE ? 1 : 0)) return FAIL;
    }

    let n = 0;
    // 관계가 알려진 칸 사이의 미정 변
    for (let e = 0; e < g.edgeCount; e++) {
      if (s.edge[e] !== UNKNOWN) continue;
      const a = side(e, 0);
      const b = side(e, 1);
      if (find(a) !== find(b)) continue;
      const r = put(s, e, colorOf(a) === colorOf(b) ? CROSS : LINE);
      if (r === FAIL) return FAIL;
      n += r;
      if (!union(a, b, s.edge[e] === LINE ? 1 : 0)) return FAIL;
    }

    // 힌트 칸의 이웃 묶음 경우 따지기
    for (let c = 0; c < g.cellCount; c++) {
      const k = s.clue[c];
      if (k < 0) continue;
      const edges: number[] = [];
      for (let i = 0; i < 4; i++) {
        const e = g.cellEdges[c * 4 + i];
        if (s.edge[e] === UNKNOWN) edges.push(e);
      }
      if (edges.length === 0) continue;
      const rc = find(c);
      const pc = colorOf(c);
      let fixedDiff = s.cellLine[c];
      // 미정 변 너머 이웃: 칸과 관계가 알려져 있으면 고정, 아니면 루트별 변수
      const roots: number[] = [];
      const nb: { e: number; root: number; p: number }[] = [];
      for (const e of edges) {
        const other = side(e, 0) === c ? side(e, 1) : side(e, 0);
        const ro = find(other);
        const po = colorOf(other);
        if (ro === rc) {
          // 위 단계에서 이미 확정됐어야 하지만 같은 칸 처리 중 바뀐 경우 대비
          fixedDiff += po !== pc ? 1 : 0;
          continue;
        }
        if (!roots.includes(ro)) roots.push(ro);
        nb.push({ e, root: ro, p: po });
      }
      if (nb.length === 0) continue;
      // 변수: 각 루트의 색이 칸의 색과 같은지(0) 다른지(1) — 루트 기준 색 p를 더해 이웃 색 결정
      let mustLine = (1 << nb.length) - 1; // 모든 유효 경우에서 선인 이웃
      let mustCross = (1 << nb.length) - 1;
      let valid = 0;
      for (let mask = 0; mask < 1 << roots.length; mask++) {
        let diff = fixedDiff;
        let lineBits = 0;
        nb.forEach((x, i) => {
          const rootDiff = (mask >> roots.indexOf(x.root)) & 1;
          // 이웃과 칸의 색 차이 = (루트와 칸의 색 차이) ^ (이웃의 루트 기준 색)
          const d = rootDiff ^ x.p;
          if (d) {
            diff++;
            lineBits |= 1 << i;
          }
        });
        if (diff !== k) continue;
        valid++;
        mustLine &= lineBits;
        mustCross &= ~lineBits;
      }
      if (valid === 0) return FAIL;
      for (let i = 0; i < nb.length; i++) {
        if (mustLine & (1 << i)) n = sum(n, put(s, nb[i].e, LINE));
        else if (mustCross & (1 << i)) n = sum(n, put(s, nb[i].e, CROSS));
        if (n === FAIL) return FAIL;
      }
    }
    return n;
  },
};

/**
 * 깊이 제한 체인 추론: 미정 변 하나를 선(또는 X)으로 가정하고 칸·점 규칙을 최대 depth번 전파해
 * 모순이 나면 반대 값으로 확정한다. 짧은 가정만 허용한다(§5.3 "체인 추론").
 */
export function createChain(depth: number): Technique {
  return {
    name: "chain",
    apply(s) {
      let n = 0;
      for (let e = 0; e < s.grid.edgeCount; e++) {
        if (s.edge[e] !== UNKNOWN) continue;
        for (const value of [LINE, CROSS] as const) {
          const mark = s.mark();
          s.clearQueue();
          const ok = s.set(e, value) && s.propagate(depth);
          s.undo(mark);
          if (ok) continue;
          const opposite = value === LINE ? CROSS : LINE;
          const m2 = s.mark();
          s.clearQueue();
          if (!s.set(e, opposite) || !s.propagate(depth)) {
            // 둘 다 모순이면 퍼즐 자체가 모순. 되돌리지 않고 실패를 알린다
            s.undo(m2);
            return FAIL;
          }
          // 반대 값과 그 전파 결과는 확정된 사실이므로 유지
          n++;
          break;
        }
      }
      return n;
    },
  };
}

export const CHAIN_DEPTH = 24;
export const chain = createChain(CHAIN_DEPTH);

export const advancedTechniques: readonly Technique[] = [smallLoop, vertexParity, coloring, chain];
