"use client";

import { useCallback, useState } from "react";
import {
  FIT_VIEW,
  ZOOM_STEP,
  clampView,
  isZoomable,
  maxScaleFor,
  zoomAt,
  type Viewport,
} from "./viewport";

/** Board와 확대 버튼(ZoomControls)이 함께 쓰는 확대·이동 상태 */
export interface BoardViewport {
  /** 지금 뷰포트 (확대할 수 없으면 항상 맞춤) */
  readonly view: Viewport;
  /** 확대 기능이 켜졌는가 (맞춤 배율의 셀 < 44px) */
  readonly zoomable: boolean;
  readonly maxScale: number;
  /** 맞춤 배율의 셀 크기 (CSS px). 아직 재지 않았으면 0 */
  readonly fitCellPx: number;
  readonly setView: (v: Viewport) => void;
  /** Board가 프레임 크기를 잴 때마다 알려준다 */
  readonly setFitCellPx: (px: number) => void;
  readonly zoomIn: () => void;
  readonly zoomOut: () => void;
  readonly fit: () => void;
}

const CENTER = { x: 0.5, y: 0.5 };

/**
 * 확대·이동 상태 (§8). 저장하지 않고, 퍼즐이 바뀌면(resetKey) 맞춤으로 돌아간다.
 * 화면이 커져 확대할 수 없게 되면 맞춤으로 보이고, 배율은 늘 maxScale 안으로 제한한다.
 */
export function useBoardViewport(resetKey: string | undefined): BoardViewport {
  const [fitCellPx, setFitCellPx] = useState(0);
  const [stored, setStored] = useState<{ key: string | undefined; view: Viewport }>({
    key: resetKey,
    view: FIT_VIEW,
  });

  const zoomable = isZoomable(fitCellPx);
  const maxScale = maxScaleFor(fitCellPx);
  const raw = stored.key === resetKey ? stored.view : FIT_VIEW;
  const view = zoomable ? clampView(raw, maxScale) : FIT_VIEW;

  const setView = useCallback((v: Viewport) => setStored({ key: resetKey, view: v }), [resetKey]);
  const zoomBy = (factor: number) => setView(zoomAt(view, factor, CENTER, maxScale));

  return {
    view,
    zoomable,
    maxScale,
    fitCellPx,
    setView,
    setFitCellPx,
    zoomIn: () => zoomBy(ZOOM_STEP),
    zoomOut: () => zoomBy(1 / ZOOM_STEP),
    fit: () => setView(FIT_VIEW),
  };
}
