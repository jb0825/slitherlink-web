// 풀이용 보드 상태와 제약 전파 (AGENTS.md §6.1).
//
// - 변 상태: Unknown(=EdgeState.Empty) / Line / Cross. 풀이 중 "빈 변"은 "아직 모름"을 뜻한다.
// - 칸·점마다 선/X 개수를 유지해 제약 검사를 O(1)로 한다.
// - 선분 연결은 점 단위 Union-Find(크기 기준 합치기, 경로 압축 없음)로 관리한다.
//   경로 압축을 하지 않으므로 trail로 정확히 되돌릴 수 있다(백트래킹·체인 추론용).
// - 전체가 아닌 닫힌 고리(작은 루프)가 생기면 즉시 모순으로 처리한다.
// 메모리는 변·점·칸 개수에 비례한다(30×30도 수십 KB).

import { NONE, createGrid, type Grid } from "../grid";
import { parseClues } from "../serialize";
import { EdgeState, type Clue, type EdgeStates, type Puzzle } from "../types";

export const UNKNOWN = EdgeState.Empty;
export const LINE = EdgeState.Line;
export const CROSS = EdgeState.Cross;

/** 솔버 입력: 격자 + 칸 인덱스 순서의 힌트 */
export interface Problem {
  readonly grid: Grid;
  readonly clues: readonly Clue[];
}

export type SolverInput = Puzzle | Problem;

export function toProblem(input: SolverInput): Problem {
  if ("grid" in input) return input;
  const grid = createGrid(input.rows, input.cols);
  return { grid, clues: parseClues(input.clues, grid) };
}

// trail 보조값: 선을 그을 때 Union-Find에 무엇을 했는지
const AUX_NONE = -1; // X 표시 (UF 변화 없음)
const AUX_SAME = -2; // 같은 연결 요소를 잇는 선 중 루프를 닫지 못한 선 (작은 루프 등 모순)
const AUX_LOOP = -3; // 루프를 닫은 선

export class SolverState {
  readonly grid: Grid;
  /** 칸 힌트, 없으면 -1 */
  readonly clue: Int8Array;
  readonly edge: Uint8Array;
  readonly cellLine: Uint8Array;
  readonly cellCross: Uint8Array;
  readonly dotLine: Uint8Array;
  readonly dotCross: Uint8Array;
  /** 점에 실제로 존재하는 변 수 (2~4) */
  readonly dotEdgeCount: Uint8Array;

  // Union-Find (점 단위)
  private readonly parent: Int32Array;
  private readonly size: Int32Array;
  /** 루트 기준 연결 요소의 선 개수 */
  private readonly compLines: Int32Array;

  lineCount = 0;
  unknownCount: number;
  /** 루프가 닫혔는가. 닫힌 뒤에는 새 선을 그을 수 없다 */
  closed = false;

  private trailEdge: Int32Array;
  private trailAux: Int32Array;
  private trailLen = 0;

  private queue: number[] = [];
  private queueHead = 0;

  constructor(problem: Problem) {
    const { grid, clues } = problem;
    if (clues.length !== grid.cellCount) {
      throw new Error(`힌트 개수 ${clues.length} ≠ ${grid.cellCount}`);
    }
    this.grid = grid;
    this.clue = new Int8Array(grid.cellCount);
    for (let c = 0; c < grid.cellCount; c++) this.clue[c] = clues[c] ?? -1;
    this.edge = new Uint8Array(grid.edgeCount);
    this.cellLine = new Uint8Array(grid.cellCount);
    this.cellCross = new Uint8Array(grid.cellCount);
    this.dotLine = new Uint8Array(grid.dotCount);
    this.dotCross = new Uint8Array(grid.dotCount);
    this.dotEdgeCount = new Uint8Array(grid.dotCount);
    for (let d = 0; d < grid.dotCount; d++) {
      let n = 0;
      for (let k = 0; k < 4; k++) if (grid.dotEdges[d * 4 + k] !== NONE) n++;
      this.dotEdgeCount[d] = n;
    }
    this.parent = new Int32Array(grid.dotCount);
    for (let d = 0; d < grid.dotCount; d++) this.parent[d] = d;
    this.size = new Int32Array(grid.dotCount).fill(1);
    this.compLines = new Int32Array(grid.dotCount);
    this.unknownCount = grid.edgeCount;
    this.trailEdge = new Int32Array(grid.edgeCount);
    this.trailAux = new Int32Array(grid.edgeCount);
  }

  // ── Union-Find ─────────────────────────────────────────────

  find(dot: number): number {
    let x = dot;
    while (this.parent[x] !== x) x = this.parent[x];
    return x;
  }

  /** 두 점이 선으로 연결되어 있는가 */
  connected(a: number, b: number): boolean {
    return this.find(a) === this.find(b);
  }

  /** 점이 속한 연결 요소의 선 개수 */
  componentLines(dot: number): number {
    return this.compLines[this.find(dot)];
  }

  // ── 상태 변경 / 되돌리기 ───────────────────────────────────

  /** 되돌리기 지점. undo(mark())로 이 시점까지 되돌린다 */
  mark(): number {
    return this.trailLen;
  }

  /**
   * 변을 선 또는 X로 정한다. 이미 같은 값이면 true.
   * 이미 다른 값이거나, 작은 루프를 만들거나, 닫힌 루프 뒤에 선을 그으면 false(모순).
   * 실패해도 변경은 trail에 남으므로 호출한 쪽이 undo로 되돌려야 한다.
   */
  set(e: number, value: typeof LINE | typeof CROSS): boolean {
    const cur = this.edge[e];
    if (cur === value) return true;
    if (cur !== UNKNOWN) return false;

    const g = this.grid;
    this.edge[e] = value;
    this.unknownCount--;
    const c0 = g.edgeCells[e * 2];
    const c1 = g.edgeCells[e * 2 + 1];
    const d0 = g.edgeDots[e * 2];
    const d1 = g.edgeDots[e * 2 + 1];
    this.queue.push(e);

    if (value === CROSS) {
      if (c0 !== NONE) this.cellCross[c0]++;
      if (c1 !== NONE) this.cellCross[c1]++;
      this.dotCross[d0]++;
      this.dotCross[d1]++;
      this.push(e, AUX_NONE);
      return true;
    }

    if (c0 !== NONE) this.cellLine[c0]++;
    if (c1 !== NONE) this.cellLine[c1]++;
    this.dotLine[d0]++;
    this.dotLine[d1]++;
    const wasClosed = this.closed;
    this.lineCount++;
    const a = this.find(d0);
    const b = this.find(d1);
    if (a === b) {
      this.compLines[a]++;
      // 닫힌 고리가 모든 선을 포함해야만 정답 후보 (아니면 작은 루프)
      if (wasClosed || this.compLines[a] !== this.lineCount) {
        this.push(e, AUX_SAME);
        return false;
      }
      this.push(e, AUX_LOOP);
      this.closed = true;
      return true;
    }
    const [root, child] = this.size[a] >= this.size[b] ? [a, b] : [b, a];
    this.parent[child] = root;
    this.size[root] += this.size[child];
    this.compLines[root] += this.compLines[child] + 1;
    this.push(e, child);
    return !wasClosed;
  }

  private push(e: number, aux: number): void {
    this.trailEdge[this.trailLen] = e;
    this.trailAux[this.trailLen] = aux;
    this.trailLen++;
  }

  /** mark() 시점까지 되돌린다. 전파 대기열도 비운다 */
  undo(mark: number): void {
    const g = this.grid;
    while (this.trailLen > mark) {
      this.trailLen--;
      const e = this.trailEdge[this.trailLen];
      const aux = this.trailAux[this.trailLen];
      const value = this.edge[e];
      this.edge[e] = UNKNOWN;
      this.unknownCount++;
      const c0 = g.edgeCells[e * 2];
      const c1 = g.edgeCells[e * 2 + 1];
      const d0 = g.edgeDots[e * 2];
      const d1 = g.edgeDots[e * 2 + 1];
      if (value === CROSS) {
        if (c0 !== NONE) this.cellCross[c0]--;
        if (c1 !== NONE) this.cellCross[c1]--;
        this.dotCross[d0]--;
        this.dotCross[d1]--;
        continue;
      }
      if (c0 !== NONE) this.cellLine[c0]--;
      if (c1 !== NONE) this.cellLine[c1]--;
      this.dotLine[d0]--;
      this.dotLine[d1]--;
      this.lineCount--;
      if (aux === AUX_SAME || aux === AUX_LOOP) {
        if (aux === AUX_LOOP) this.closed = false;
        this.compLines[this.find(d0)]--;
      } else {
        const child = aux;
        const root = this.parent[child];
        this.size[root] -= this.size[child];
        this.compLines[root] -= this.compLines[child] + 1;
        this.parent[child] = child;
      }
    }
    this.clearQueue();
  }

  clearQueue(): void {
    this.queue.length = 0;
    this.queueHead = 0;
  }

  // ── 제약 전파 ──────────────────────────────────────────────

  /** 칸 제약: 선 수 ≤ 숫자 ≤ 선 + 미정. 확정되면 나머지 변을 채운다 */
  checkCell(cell: number): boolean {
    const k = this.clue[cell];
    if (k < 0) return true;
    const line = this.cellLine[cell];
    const unknown = 4 - line - this.cellCross[cell];
    if (line > k || line + unknown < k) return false;
    if (unknown === 0) return true;
    if (line === k) return this.fillCell(cell, CROSS);
    if (line + unknown === k) return this.fillCell(cell, LINE);
    return true;
  }

  /** 점 제약: 차수 ≤ 2, 차수 1이면 연장 가능해야 함 */
  checkDot(dot: number): boolean {
    const line = this.dotLine[dot];
    const unknown = this.dotEdgeCount[dot] - line - this.dotCross[dot];
    if (line > 2) return false;
    if (unknown === 0) return line !== 1;
    if (line === 2) return this.fillDot(dot, CROSS);
    if (line === 1 && unknown === 1) return this.fillDot(dot, LINE);
    if (line === 0 && unknown === 1) return this.fillDot(dot, CROSS);
    return true;
  }

  /** 칸의 미정 변을 모두 value로 */
  fillCell(cell: number, value: typeof LINE | typeof CROSS): boolean {
    const o = cell * 4;
    for (let k = 0; k < 4; k++) {
      const e = this.grid.cellEdges[o + k];
      if (this.edge[e] === UNKNOWN && !this.set(e, value)) return false;
    }
    return true;
  }

  /** 점의 미정 변을 모두 value로 */
  fillDot(dot: number, value: typeof LINE | typeof CROSS): boolean {
    const o = dot * 4;
    for (let k = 0; k < 4; k++) {
      const e = this.grid.dotEdges[o + k];
      if (e !== NONE && this.edge[e] === UNKNOWN && !this.set(e, value)) return false;
    }
    return true;
  }

  /** 루프가 닫혔으면 남은 미정 변은 모두 X */
  private fillAfterClose(): boolean {
    for (let e = 0; e < this.edge.length; e++) {
      if (this.edge[e] === UNKNOWN && !this.set(e, CROSS)) return false;
    }
    return true;
  }

  /**
   * 대기열의 변 주변 칸·점 제약을 더 이상 변화가 없을 때까지 적용한다.
   * budget: 전파 중 처리할 변 수 상한(체인 추론의 깊이 제한). 초과하면 모순 없이 멈춘다.
   * 모순이면 false.
   */
  propagate(budget = Infinity): boolean {
    const g = this.grid;
    let processed = 0;
    while (this.queueHead < this.queue.length) {
      if (processed++ >= budget) return true;
      const e = this.queue[this.queueHead++];
      if (this.closed && this.unknownCount > 0 && !this.fillAfterClose()) return false;
      const c0 = g.edgeCells[e * 2];
      const c1 = g.edgeCells[e * 2 + 1];
      if (c0 !== NONE && !this.checkCell(c0)) return false;
      if (c1 !== NONE && !this.checkCell(c1)) return false;
      if (!this.checkDot(g.edgeDots[e * 2])) return false;
      if (!this.checkDot(g.edgeDots[e * 2 + 1])) return false;
    }
    this.clearQueue();
    return true;
  }

  /** 모든 칸·점 제약을 한 번씩 검사한 뒤 전파 (초기 상태용) */
  propagateAll(): boolean {
    for (let c = 0; c < this.grid.cellCount; c++) if (!this.checkCell(c)) return false;
    for (let d = 0; d < this.grid.dotCount; d++) if (!this.checkDot(d)) return false;
    return this.propagate();
  }

  /** 모든 변이 정해졌고 단일 루프가 닫혔는가 (칸 제약은 전파 중 검사됨) */
  isSolved(): boolean {
    return this.unknownCount === 0 && this.closed;
  }

  /** 현재 변 상태 복사본. Unknown은 Empty로 나온다 */
  snapshot(): EdgeStates {
    return this.edge.slice();
  }
}
