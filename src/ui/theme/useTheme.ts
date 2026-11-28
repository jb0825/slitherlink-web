"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { ThemePreference } from "./theme";
import {
  getServerThemePreference,
  getThemePreference,
  setThemePreference,
  subscribeTheme,
} from "./themeStore";

/** 테마 설정값과 변경 함수. 서버 렌더·하이드레이션 중에는 기본값("system")을 돌려준다. */
export function useThemePreference(): [ThemePreference, (pref: ThemePreference) => void] {
  const pref = useSyncExternalStore(subscribeTheme, getThemePreference, getServerThemePreference);
  const set = useCallback((next: ThemePreference) => setThemePreference(next), []);
  return [pref, set];
}
