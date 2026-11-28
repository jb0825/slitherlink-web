// 격자 인덱스와 칸↔변↔점 관계 (AGENTS.md §4.1).
//
// 인덱스 규칙
// - 칸 (r, c):  r * cols + c                       (0 ≤ r < rows, 0 ≤ c < cols)
// - 점 (r, c):  r * (cols + 1) + c                 (0 ≤ r ≤ rows, 0 ≤ c ≤ cols)
// - 가로 변 h[r][c] = 점 (r, c)–(r, c+1):  r * cols + c               (0 ≤ r ≤ rows, 0 ≤ c < cols)
// - 세로 변 v[r][c] = 점 (r, c)–(r+1, c):  hCount + r * (cols + 1) + c  (0 ≤ r < rows, 0 ≤ c ≤ cols)
//
// 관계 표는 생성 시 한 번 계산해 typed array에 담는다. 크기는 변 개수에 비례한다(30×30도 수 KB).

/** 관계 표에서 "없음"을 나타내는 값 */
export const NONE = -1;

export interface Grid {
  readonly rows: number;
  readonly cols: number;
  readonly cellCount: number;
  readonly dotCount: number;
  /** 가로 변 개수 (rows + 1) * cols. 세로 변 인덱스의 시작값이기도 하다 */
  readonly hCount: number;
  /** 세로 변 개수 rows * (cols + 1) */
  readonly vCount: number;
  readonly edgeCount: number;
  /** 칸 → 네 변 [위, 아래, 왼쪽, 오른쪽]. 길이 cellCount * 4 */
  readonly cellEdges: Int32Array;
  /** 점 → 연결된 변 [위, 아래, 왼쪽, 오른쪽], 없으면 NONE. 길이 dotCount * 4 */
  readonly dotEdges: Int32Array;
  /** 변 → 양 끝 점 [작은 쪽, 큰 쪽]. 길이 edgeCount * 2 */
  readonly edgeDots: Int32Array;
  /** 변 → 인접 칸. 가로 변 [위, 아래], 세로 변 [왼쪽, 오른쪽], 없으면 NONE. 길이 edgeCount * 2 */
  readonly edgeCells: Int32Array;
}

export function createGrid(rows: number, cols: number = rows): Grid {
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1) {
    throw new RangeError(`잘못된 격자 크기: ${rows}×${cols}`);
  }
  const cellCount = rows * cols;
  const dotCount = (rows + 1) * (cols + 1);
  const hCount = (rows + 1) * cols;
  const vCount = rows * (cols + 1);
  const edgeCount = hCount + vCount;

  const h = (r: number, c: number) => r * cols + c;
  const v = (r: number, c: number) => hCount + r * (cols + 1) + c;
  const dot = (r: number, c: number) => r * (cols + 1) + c;
  const cell = (r: number, c: number) =>
    r >= 0 && r < rows && c >= 0 && c < cols ? r * cols + c : NONE;

  const cellEdges = new Int32Array(cellCount * 4);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const o = (r * cols + c) * 4;
      cellEdges[o] = h(r, c);
      cellEdges[o + 1] = h(r + 1, c);
      cellEdges[o + 2] = v(r, c);
      cellEdges[o + 3] = v(r, c + 1);
    }
  }

  const dotEdges = new Int32Array(dotCount * 4).fill(NONE);
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const o = dot(r, c) * 4;
      if (r > 0) dotEdges[o] = v(r - 1, c);
      if (r < rows) dotEdges[o + 1] = v(r, c);
      if (c > 0) dotEdges[o + 2] = h(r, c - 1);
      if (c < cols) dotEdges[o + 3] = h(r, c);
    }
  }

  const edgeDots = new Int32Array(edgeCount * 2);
  const edgeCells = new Int32Array(edgeCount * 2);
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      const e = h(r, c);
      edgeDots[e * 2] = dot(r, c);
      edgeDots[e * 2 + 1] = dot(r, c + 1);
      edgeCells[e * 2] = cell(r - 1, c);
      edgeCells[e * 2 + 1] = cell(r, c);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const e = v(r, c);
      edgeDots[e * 2] = dot(r, c);
      edgeDots[e * 2 + 1] = dot(r + 1, c);
      edgeCells[e * 2] = cell(r, c - 1);
      edgeCells[e * 2 + 1] = cell(r, c);
    }
  }

  return {
    rows,
    cols,
    cellCount,
    dotCount,
    hCount,
    vCount,
    edgeCount,
    cellEdges,
    dotEdges,
    edgeDots,
    edgeCells,
  };
}

// ── 좌표 → 인덱스 ──────────────────────────────────────────────

/** 가로 변 h[r][c]의 인덱스 */
export function hEdge(g: Grid, r: number, c: number): number {
  if (r < 0 || r > g.rows || c < 0 || c >= g.cols) throw new RangeError(`h[${r}][${c}] 범위 밖`);
  return r * g.cols + c;
}

/** 세로 변 v[r][c]의 인덱스 */
export function vEdge(g: Grid, r: number, c: number): number {
  if (r < 0 || r >= g.rows || c < 0 || c > g.cols) throw new RangeError(`v[${r}][${c}] 범위 밖`);
  return g.hCount + r * (g.cols + 1) + c;
}

export function cellIndex(g: Grid, r: number, c: number): number {
  if (r < 0 || r >= g.rows || c < 0 || c >= g.cols) throw new RangeError(`칸 (${r}, ${c}) 범위 밖`);
  return r * g.cols + c;
}

export function dotIndex(g: Grid, r: number, c: number): number {
  if (r < 0 || r > g.rows || c < 0 || c > g.cols) throw new RangeError(`점 (${r}, ${c}) 범위 밖`);
  return r * (g.cols + 1) + c;
}

// ── 인덱스 → 좌표 ──────────────────────────────────────────────

export interface EdgeCoord {
  /** "h" = 가로 변, "v" = 세로 변 */
  readonly dir: "h" | "v";
  readonly r: number;
  readonly c: number;
}

export function edgeCoord(g: Grid, e: number): EdgeCoord {
  if (e < 0 || e >= g.edgeCount) throw new RangeError(`변 ${e} 범위 밖`);
  if (e < g.hCount) return { dir: "h", r: Math.floor(e / g.cols), c: e % g.cols };
  const i = e - g.hCount;
  return { dir: "v", r: Math.floor(i / (g.cols + 1)), c: i % (g.cols + 1) };
}

export function isHorizontal(g: Grid, e: number): boolean {
  return e < g.hCount;
}

export function cellCoord(g: Grid, cell: number): { r: number; c: number } {
  return { r: Math.floor(cell / g.cols), c: cell % g.cols };
}

export function dotCoord(g: Grid, dot: number): { r: number; c: number } {
  return { r: Math.floor(dot / (g.cols + 1)), c: dot % (g.cols + 1) };
}

// ── 관계 조회 (배열 반환, UI·테스트용. 성능이 필요한 곳은 관계 표를 직접 읽는다) ──

/** 칸의 네 변 [위, 아래, 왼쪽, 오른쪽] */
export function cellEdgesOf(g: Grid, cell: number): number[] {
  const o = cell * 4;
  return [g.cellEdges[o], g.cellEdges[o + 1], g.cellEdges[o + 2], g.cellEdges[o + 3]];
}

/** 점에 연결된 변 (2~4개) */
export function dotEdgesOf(g: Grid, dot: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < 4; k++) {
    const e = g.dotEdges[dot * 4 + k];
    if (e !== NONE) out.push(e);
  }
  return out;
}

/** 변의 양 끝 점 */
export function edgeDotsOf(g: Grid, e: number): [number, number] {
  return [g.edgeDots[e * 2], g.edgeDots[e * 2 + 1]];
}

/** 변에 인접한 칸 (1~2개) */
export function edgeCellsOf(g: Grid, e: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < 2; k++) {
    const cell = g.edgeCells[e * 2 + k];
    if (cell !== NONE) out.push(cell);
  }
  return out;
}
