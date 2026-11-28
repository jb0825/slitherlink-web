"use client";

import { memo } from "react";
import { NONE, type Grid } from "@/core/grid";
import { EdgeState, type EdgeStates } from "@/core/types";
import {
  CLUE_FONT_SIZE,
  CROSS_HALF,
  CROSS_WIDTH,
  DOT_RADIUS,
  LINE_WIDTH,
  edgeSegment,
  viewBox,
} from "./geometry";
import type { BoardRenderProps } from "./types";
import styles from "./Board.module.css";

/**
 * SVG 보드 렌더러 (§7.1). 좌표는 보드 좌표(칸 = 1)를 viewBox로 그대로 쓰므로
 * 선 두께·숫자 크기가 셀 크기에 비례한다(§10.2, §10.3). 색은 모두 CSS 변수(Board.module.css).
 */
export const SvgBoard = memo(function SvgBoard({
  grid,
  clues,
  clueStatuses,
  edges,
  status,
  hoverEdge,
  hoverKind,
}: BoardRenderProps) {
  return (
    <svg
      className={styles.svg}
      viewBox={viewBox(grid)}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <Clues grid={grid} clues={clues} statuses={clueStatuses} />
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

function Clues({
  grid,
  clues,
  statuses,
}: {
  grid: Grid;
  clues: BoardRenderProps["clues"];
  statuses: BoardRenderProps["clueStatuses"];
}) {
  const out = [];
  for (let cell = 0; cell < grid.cellCount; cell++) {
    const clue = clues[cell];
    const status = statuses[cell];
    if (clue === null || status === null) continue;
    const r = Math.floor(cell / grid.cols);
    const c = cell % grid.cols;
    out.push(
      <g key={cell} data-clue-status={status}>
        {/* 초과: 색 외 형태 차이로 테두리 원을 함께 그린다 (§3.3 색각 이상 대응) */}
        {status === "error" && (
          <circle
            className={styles.errorRing}
            cx={c + 0.5}
            cy={r + 0.5}
            r={0.4}
            strokeWidth={0.05}
          />
        )}
        <text
          className={STATUS_CLASS[status]}
          x={c + 0.5}
          y={r + 0.5}
          fontSize={CLUE_FONT_SIZE}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {clue}
        </text>
      </g>,
    );
  }
  return <g data-layer="clues">{out}</g>;
}
