// 보드 렌더러 인터페이스 (AGENTS.md §7.1).
// 렌더러는 그리기만 맡고 입력·상태는 Board가 맡는다. 30×30에서 SVG 성능 문제가 측정되면
// 같은 props를 받는 Canvas 렌더러를 추가해 Board의 renderer prop으로 바꿔 끼운다.

import type { ComponentType } from "react";
import type { Grid } from "@/core/grid";
import type { Clue, ClueStatus, EdgeStates, PuzzleStatus } from "@/core/types";
import type { Viewport } from "./viewport";

export interface BoardRenderProps {
  readonly grid: Grid;
  readonly clues: readonly Clue[];
  /** 칸별 힌트 상태 (힌트 없는 칸은 null) */
  readonly clueStatuses: readonly (ClueStatus | null)[];
  readonly edges: EdgeStates;
  readonly status: PuzzleStatus;
  /** 포인터 기기 hover 미리보기 대상 변 (없으면 NONE) */
  readonly hoverEdge: number;
  /** hover 미리보기로 보여줄 표시 종류 */
  readonly hoverKind: "line" | "cross";
  /** 확대·이동 뷰포트 (§8). 없으면 맞춤(보드 전체) */
  readonly view?: Viewport;
}

export type BoardRenderer = ComponentType<BoardRenderProps>;
