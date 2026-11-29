"use client";

import { memo } from "react";
import { NONE, type Grid } from "@/core/grid";
import { EdgeState, type EdgeStates } from "@/core/types";
import {
  CLUE_FONT_SIZE,
  CLUE_TEXT_SCALE,
  CROSS_HALF,
  CROSS_WIDTH,
  DOT_RADIUS,
  LINE_WIDTH,
  edgeSegment,
} from "./geometry";
import type { BoardRenderProps } from "./types";
import { FIT_VIEW, viewBoxFor } from "./viewport";
import styles from "./Board.module.css";

/**
 * SVG 보드 렌더러 (§7.1). 좌표는 보드 좌표(칸 = 1)를 viewBox로 그대로 쓰므로
 * 선 두께·숫자 크기가 셀 크기에 비례한다(§10.2, §10.3). 색은 모두 CSS 변수(Board.module.css).
 * 확대·이동(§8)은 viewBox를 보이는 영역으로 바꿔 그린다(CSS transform과 달리 확대해도 선명하다).
 */
export const SvgBoard = memo(function SvgBoard({
  grid,
  clues,
  clueStatuses,
  edges,
  status,
  hoverEdge,
  hoverKind,
  view = FIT_VIEW,
}: BoardRenderProps) {
  return (
    <svg
      className={styles.svg}
      viewBox={viewBoxFor(grid, view)}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <Clues grid={grid} clues={clues} statuses={clueStatuses} cleared={status === "cleared"} />
      {hoverEdge !== NONE && edges[hoverEdge] === EdgeState.Empty && (
        <EdgeMark grid={grid} edge={hoverEdge} kind={hoverKind} className={styles.hover} />
      )}
      {/* 점을 먼저 그려 선이 점 위로 끊김 없이 이어지게 한다 */}
      <Dots grid={grid} />
      <Edges grid={grid} edges={edges} revealed={status === "revealed"} />
    </svg>
  );
});

function EdgeMark({
  grid,
  edge,
  kind,
  className,
}: {
  grid: Grid;
  edge: number;
  kind: "line" | "cross";
  className: string;
}) {
  const { x1, y1, x2, y2 } = edgeSegment(grid, edge);
  if (kind === "line") {
    return <line className={className} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={LINE_WIDTH} />;
  }
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const s = CROSS_HALF;
  return (
    <path
      className={className}
      d={`M${mx - s} ${my - s}L${mx + s} ${my + s}M${mx + s} ${my - s}L${mx - s} ${my + s}`}
      strokeWidth={CROSS_WIDTH}
    />
  );
}

const Edges = memo(function Edges({
  grid,
  edges,
  revealed,
}: {
  grid: Grid;
  edges: EdgeStates;
  revealed: boolean;
}) {
  const marks = [];
  for (let e = 0; e < grid.edgeCount; e++) {
    const s = edges[e];
    if (s === EdgeState.Line) {
      marks.push(
        <EdgeMark
          key={e}
          grid={grid}
          edge={e}
          kind="line"
          className={revealed ? styles.solution : styles.line}
        />,
      );
    } else if (s === EdgeState.Cross) {
      marks.push(<EdgeMark key={e} grid={grid} edge={e} kind="cross" className={styles.cross} />);
    }
  }
  return <g data-layer="edges">{marks}</g>;
});

const Dots = memo(function Dots({ grid }: { grid: Grid }) {
  const dots = [];
  for (let r = 0; r <= grid.rows; r++) {
    for (let c = 0; c <= grid.cols; c++) {
      dots.push(<circle key={`${r}-${c}`} className={styles.dot} cx={c} cy={r} r={DOT_RADIUS} />);
    }
  }
  return <g data-layer="dots">{dots}</g>;
});

const STATUS_CLASS = {
  default: styles.clue,
  satisfied: `${styles.clue} ${styles.satisfied}`,
  error: `${styles.clue} ${styles.error}`,
} as const;

/** 클리어한 퍼즐은 모든 숫자를 클리어 색(초록)으로 표시한다 */
const CLEARED_CLASS = `${styles.clue} ${styles.cleared}`;

/** hover·확대·이동 때는 숫자가 바뀌지 않으므로 memo로 건너뛴다(30×30은 숫자 약 300개, t15-3) */
const Clues = memo(function Clues({
  grid,
  clues,
  statuses,
  cleared,
}: {
  grid: Grid;
  clues: BoardRenderProps["clues"];
  statuses: BoardRenderProps["clueStatuses"];
  cleared: boolean;
}) {
  const out = [];
  for (let cell = 0; cell < grid.cellCount; cell++) {
    const clue = clues[cell];
    const status = statuses[cell];
    if (clue === null || status === null) continue;
    const r = Math.floor(cell / grid.cols);
    const c = cell % grid.cols;
    out.push(
      <g key={cell} data-clue-status={cleared ? "cleared" : status}>
        <text
          className={cleared ? CLEARED_CLASS : STATUS_CLASS[status]}
          // 칸 가운데로 옮긴 뒤 줄인다. 글자는 CLUE_TEXT_SCALE배 크게 그린다 (Safari 기준선, geometry.ts)
          transform={`translate(${c + 0.5} ${r + 0.5}) scale(${1 / CLUE_TEXT_SCALE})`}
          fontSize={CLUE_FONT_SIZE * CLUE_TEXT_SCALE}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {clue}
        </text>
      </g>,
    );
  }
  return <g data-layer="clues">{out}</g>;
});
