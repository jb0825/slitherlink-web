"use client";

import { useLayoutEffect } from "react";
import { applyTheme, subscribeTheme } from "./themeStore";

/**
 * 루트 레이아웃에 한 번 둔다. 화면에는 아무것도 그리지 않는다.
 * - OS 테마 변경(system 설정일 때)·다른 탭의 변경을 항상 반영하도록 구독을 유지한다.
 * - 개발 모드 Strict Mode 재마운트 때 React가 <html>의 data-theme을 지우므로 페인트 전에 다시 적용한다.
 *   (프로덕션에서는 인라인 스크립트가 이미 지정한 값과 같아 변화 없음)
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    applyTheme();
    return subscribeTheme(() => {});
  }, []);
  return null;
}
